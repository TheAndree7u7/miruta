import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { TransitStore } from "./store.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_STATIC_DIR = path.resolve(__dirname, "../../web");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type",
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function tryServeStatic(res, staticDir, pathname) {
  if (!staticDir || !fs.existsSync(staticDir)) {
    return false;
  }

  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const resolved = path.resolve(staticDir, relativePath);
  if (!resolved.startsWith(path.resolve(staticDir))) {
    return false;
  }
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    return false;
  }

  const ext = path.extname(resolved).toLowerCase();
  res.writeHead(200, {
    "content-type": MIME_TYPES[ext] || "application/octet-stream",
  });
  fs.createReadStream(resolved).pipe(res);
  return true;
}

export function createServer({
  network = process.env.STELLAR_NETWORK || "testnet",
  staticDir = DEFAULT_STATIC_DIR,
} = {}) {
  const store = new TransitStore(network);

  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
          "access-control-allow-headers": "content-type",
        });
        res.end();
        return;
      }

      const url = new URL(req.url || "/", "http://localhost");
      const { pathname } = url;

      if (req.method === "GET" && pathname === "/health") {
        sendJson(res, 200, {
          status: "ok",
          service: "miruta-stellar-api",
          network: store.network,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (req.method === "GET" && pathname === "/api/routes") {
        sendJson(res, 200, { routes: store.listRoutes() });
        return;
      }

      if (req.method === "GET" && pathname.startsWith("/api/routes/")) {
        const code = decodeURIComponent(pathname.slice("/api/routes/".length));
        const route = store.getRoute(code);
        if (!route) {
          sendJson(res, 404, { error: "ROUTE_NOT_FOUND" });
          return;
        }
        sendJson(res, 200, { route });
        return;
      }

      if (req.method === "POST" && pathname === "/api/fares/quote") {
        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          sendJson(res, 400, { error: "INVALID_JSON" });
          return;
        }

        const result = store.quoteFare(body);
        if (result.error) {
          sendJson(res, result.status, { error: result.error });
          return;
        }
        sendJson(res, 200, { quote: result.quote });
        return;
      }

      if (req.method === "POST" && pathname === "/api/fares/settle") {
        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          sendJson(res, 400, { error: "INVALID_JSON" });
          return;
        }

        const result = store.settleFare(body);
        if (result.error) {
          sendJson(res, result.status, { error: result.error });
          return;
        }
        sendJson(res, 201, { receipt: result.receipt });
        return;
      }

      if (req.method === "GET" && pathname === "/api/receipts") {
        const limit = url.searchParams.get("limit");
        sendJson(res, 200, { receipts: store.listReceipts(limit) });
        return;
      }

      if (req.method === "GET" && pathname === "/api/stats") {
        sendJson(res, 200, { stats: store.getStats() });
        return;
      }

      if (req.method === "GET" && tryServeStatic(res, staticDir, pathname)) {
        return;
      }

      sendJson(res, 404, { error: "NOT_FOUND" });
    } catch (error) {
      sendJson(res, 500, {
        error: "INTERNAL_ERROR",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

  return { server, store };
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  const port = Number(process.env.PORT || 3030);
  const { server } = createServer();
  server.listen(port, () => {
    console.log(`MiRuta Stellar API listening on http://localhost:${port}`);
  });
}
