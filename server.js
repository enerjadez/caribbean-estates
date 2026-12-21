import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)));
const PATH = "Caribbean-Estates-11-11";
const PORT = Number(process.env.PORT) || 8765;
const BOARD_LIMIT = 900_000;
const PHOTO_LIMIT = 1_800_000;

const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

function encode(board) {
  const bytes = new TextEncoder().encode(JSON.stringify(board));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function send(res, status, body, type = "application/json; charset=utf-8") {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    "content-type": type,
    "cache-control": "no-store"
  });
  res.end(payload);
}

function readBody(req, limit) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error("too-large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function token() {
  const value = process.env.TELEGRAPH_ACCESS_TOKEN;
  return typeof value === "string" && value.length > 20 ? value : "";
}

async function telegraph(method, fields) {
  const access = token();
  if (!access) {
    const error = new Error("shared-board-unconfigured");
    error.status = 503;
    throw error;
  }
  const body = new URLSearchParams({ access_token: access, ...fields });
  const response = await fetch(`https://api.telegra.ph/${method}`, { method: "POST", body });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok) {
    const error = new Error("board");
    error.status = 502;
    throw error;
  }
  return payload;
}

async function handleBoard(req, res) {
  const raw = await readBody(req, BOARD_LIMIT);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    send(res, 400, { ok: false, error: "board" });
    return;
  }
  const board = parsed?.board;
  if (!board || typeof board !== "object" || Array.isArray(board)) {
    send(res, 400, { ok: false, error: "board" });
    return;
  }
  await telegraph("editPage", {
    path: PATH,
    title: "Caribbean Estates",
    author_name: "Port Edward",
    content: JSON.stringify([{ tag: "pre", children: [encode(board)] }])
  });
  send(res, 200, { ok: true });
}

async function handlePhoto(req, res) {
  const raw = await readBody(req, PHOTO_LIMIT);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    send(res, 400, { ok: false, error: "photo" });
    return;
  }
  const photo = String(parsed?.photo || "").replace(/\s/g, "");
  if (photo.length < 32 || !/^[A-Za-z0-9+/=]+$/.test(photo)) {
    send(res, 400, { ok: false, error: "photo" });
    return;
  }
  const payload = await telegraph("createPage", {
    title: "Wall",
    author_name: "Port Edward",
    content: JSON.stringify([{ tag: "pre", children: [photo] }])
  });
  const path = payload.result?.path;
  if (!path) {
    send(res, 502, { ok: false, error: "photo" });
    return;
  }
  send(res, 200, { ok: true, path });
}

function safeFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const target = resolve(ROOT, normalize(relative));
  if (target !== ROOT && !target.startsWith(ROOT + sep)) return null;
  if (relative === "server.js" || relative === "package.json") return null;
  return target;
}

async function serveStatic(req, res) {
  const target = safeFile(req.url || "/");
  if (!target) {
    send(res, 404, "Not found", "text/plain; charset=utf-8");
    return;
  }
  try {
    const info = await stat(target);
    const file = info.isDirectory() ? join(target, "index.html") : target;
    const data = await readFile(file);
    send(res, 200, data, TYPES[extname(file)] || "application/octet-stream");
  } catch {
    send(res, 404, "Not found", "text/plain; charset=utf-8");
  }
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/board") {
      await handleBoard(req, res);
      return;
    }
    if (req.method === "POST" && req.url === "/api/photo") {
      await handlePhoto(req, res);
      return;
    }
    if (req.method === "GET" || req.method === "HEAD") {
      await serveStatic(req, res);
      return;
    }
    send(res, 405, { ok: false, error: "method" });
  } catch (error) {
    const status = error?.status || 500;
    send(res, status, { ok: false, error: status === 503 ? "shared-board-unconfigured" : "board" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`caribbean-estates listening on ${PORT}`);
});
