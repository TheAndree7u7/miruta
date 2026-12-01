import test from "node:test";
import assert from "node:assert/strict";

import { SAMPLE_COMMUTER_PUBLIC_KEY } from "../../../packages/stellar-sdk/src/index.js";
import { createServer } from "../src/server.js";

async function startTestServer() {
  const { server } = createServer({ staticDir: null });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
  };
}

test("GET /health and /api/routes return seeded transit corridors", async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  const healthRes = await fetch(`${baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, "ok");
  assert.equal(health.network, "testnet");

  const routesRes = await fetch(`${baseUrl}/api/routes`);
  assert.equal(routesRes.status, 200);
  const { routes } = await routesRes.json();
  assert.ok(routes.length >= 4);
  assert.equal(routes[0].code, "CORREDOR-301");
});

test("POST /api/fares/quote and /api/fares/settle compute 95/5 split and loyalty", async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  const quoteRes = await fetch(`${baseUrl}/api/fares/quote`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      routeCode: "METRO-EX1",
      busId: "BUS-088",
      commuterPublicKey: SAMPLE_COMMUTER_PUBLIC_KEY,
    }),
  });
  assert.equal(quoteRes.status, 200);
  const { quote } = await quoteRes.json();
  assert.equal(quote.memo, "MR:METRO-EX1:BUS-088");
  assert.equal(quote.split.operatorStroops, 8_550_000);
  assert.equal(quote.split.treasuryStroops, 450_000);
  assert.ok(quote.paymentUri.startsWith("web+stellar:pay?"));

  const settleRes = await fetch(`${baseUrl}/api/fares/settle`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      routeCode: "METRO-EX1",
      busId: "BUS-088",
      commuterPublicKey: SAMPLE_COMMUTER_PUBLIC_KEY,
    }),
  });
  assert.equal(settleRes.status, 201);
  const { receipt } = await settleRes.json();
  assert.equal(receipt.routeCode, "METRO-EX1");
  assert.equal(receipt.commuterLoyaltyPoints, 10);
  assert.match(receipt.txHash, /^[a-f0-9]{64}$/);

  const receiptsRes = await fetch(`${baseUrl}/api/receipts`);
  assert.equal(receiptsRes.status, 200);
  const { receipts } = await receiptsRes.json();
  assert.equal(receipts.length, 1);

  const statsRes = await fetch(`${baseUrl}/api/stats`);
  assert.equal(statsRes.status, 200);
  const { stats } = await statsRes.json();
  assert.equal(stats.totalRides, 1);
  assert.equal(stats.totalCollectedStroops, 9_000_000);
});

test("invalid route or commuter key returns 404/400", async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  const missingRoute = await fetch(`${baseUrl}/api/routes/NO-SUCH-ROUTE`);
  assert.equal(missingRoute.status, 404);

  const badSettle = await fetch(`${baseUrl}/api/fares/settle`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      routeCode: "CORREDOR-301",
      busId: "BUS-1",
      commuterPublicKey: "INVALID_KEY",
    }),
  });
  assert.equal(badSettle.status, 400);
});
