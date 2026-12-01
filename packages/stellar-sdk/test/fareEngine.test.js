import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_ROUTES,
  SAMPLE_COMMUTER_PUBLIC_KEY,
  buildTransitMemo,
  calculateFareSplit,
  createPaymentUri,
  isValidStellarPublicKey,
  parsePaymentUri,
  stroopsToXlm,
  xlmToStroops,
} from "../src/index.js";

test("xlmToStroops and stroopsToXlm round-trip accurately", () => {
  assert.equal(xlmToStroops("0.65"), 6_500_000);
  assert.equal(xlmToStroops(1.25), 12_500_000);
  assert.equal(stroopsToXlm(6_500_000), "0.6500000");
  assert.throws(() => xlmToStroops(0), RangeError);
});

test("calculateFareSplit enforces 95% operator / 5% treasury split", () => {
  const split = calculateFareSplit(10_000_000);
  assert.equal(split.fareStroops, 10_000_000);
  assert.equal(split.operatorStroops, 9_500_000);
  assert.equal(split.treasuryStroops, 500_000);
  assert.equal(split.loyaltyPoints, 10);
});

test("buildTransitMemo produces valid <=28-byte Stellar text memo", () => {
  const memo = buildTransitMemo("CORREDOR-301", "BUS-1042");
  assert.equal(memo, "MR:CORREDOR-301:BUS-1042");
  assert.ok(new TextEncoder().encode(memo).length <= 28);

  const longMemo = buildTransitMemo("SUPERLONGROUTECODE99", "BUS123456789");
  assert.ok(new TextEncoder().encode(longMemo).length <= 28);
});

test("createPaymentUri and parsePaymentUri round-trip SEP-0007 payload", () => {
  const route = DEFAULT_ROUTES[0];
  const uri = createPaymentUri({
    destination: route.operatorPublicKey,
    amountXlm: route.fareXlm,
    routeCode: route.code,
    busId: "BUS-104",
    network: "testnet",
  });

  const parsed = parsePaymentUri(uri);
  assert.equal(parsed.destination, route.operatorPublicKey);
  assert.equal(parsed.fareStroops, route.fareStroops);
  assert.equal(parsed.memo, "MR:CORREDOR-301:BUS-104");
  assert.equal(parsed.memoType, "MEMO_TEXT");
});

test("isValidStellarPublicKey validates Stellar G-addresses", () => {
  assert.equal(isValidStellarPublicKey(SAMPLE_COMMUTER_PUBLIC_KEY), true);
  assert.equal(isValidStellarPublicKey("G_INVALID"), false);
  assert.equal(isValidStellarPublicKey(""), false);
});
