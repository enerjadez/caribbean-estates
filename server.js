import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { INDEX, ROOT, handleRequest } from "./app-api.js";

const PORT = Number(process.env.PORT) || 8765;
const launched = Boolean(process.argv[1]) && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

async function toRequest(req) {
  const host = req.headers.host || "localhost";
  const url = new URL(req.url || "/", `http://${host}`);
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value == null) continue;
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  const method = req.method || "GET";
  if (method === "GET" || method === "HEAD") {
    return new Request(url, { method, headers });
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return new Request(url, { method, headers, body: Buffer.concat(chunks) });
}

async function writeResponse(res, response, head) {
  const headers = {};
  response.headers.forEach((value, name) => {
    headers[name] = value;
  });
  const body = head || response.body == null ? null : Buffer.from(await response.arrayBuffer());
  if (body) headers["content-length"] = String(body.length);
  res.writeHead(response.status, headers);
  res.end(body || undefined);
}

const server = createServer(async (req, res) => {
  try {
    const request = await toRequest(req);
    const response = await handleRequest(request);
    await writeResponse(res, response, req.method === "HEAD");
  } catch {
    res.writeHead(500, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: false, error: "board" }));
  }
});

export default {
  fetch: handleRequest
};

if (launched) {
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`caribbean-estates listening on ${PORT}`);
    console.log(`static root ${ROOT}`);
    console.log(existsSync(INDEX) ? `index.html found at ${INDEX}` : `index.html missing at ${INDEX}`);
  });
}
