import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { getIdentity } from "./cursor/identity.js";
import { sql } from "./db.js";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)));
const PORT = Number(process.env.PORT) || 8765;
const BOARD_LIMIT = 900_000;
const PHOTO_LIMIT = 1_800_000;
const CAPTAIN_COOKIE = "ce_captain";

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

const EMPTY_BOARD = {
  games: {},
  spirit: {},
  word: { overrides: {}, winners: {} },
  guesses: [],
  pose: {},
  bounties: {},
  votes: {},
  questNotes: {},
  letters: [],
  gallery: [],
  league: { bettors: {} },
  award: null,
  customGames: [],
  finished: null,
  revision: 0,
  updatedAt: null
};

function send(res, status, body, type = "application/json; charset=utf-8", extra = {}) {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    "content-type": type,
    "cache-control": "private, no-store",
    ...extra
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

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || "").split(";")) {
    const index = part.indexOf("=");
    if (index < 1) continue;
    out[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

function boardKey(identity) {
  return identity.stage === "preview" ? "preview" : "live";
}

async function signingKey() {
  const rows = await sql("select value from app_keys where name = $1", ["captain"]);
  if (rows[0]?.value) return rows[0].value;
  const value = randomBytes(32).toString("hex");
  await sql(
    "insert into app_keys (name, value) values ($1, $2) on conflict (name) do nothing",
    ["captain", value]
  );
  const again = await sql("select value from app_keys where name = $1", ["captain"]);
  return again[0].value;
}

async function captainToken(identity) {
  const key = await signingKey();
  return createHmac("sha256", key).update(`captain:${identity.sub}`).digest("hex");
}

async function isCaptain(req, identity) {
  const got = cookies(req)[CAPTAIN_COOKIE] || "";
  const want = await captainToken(identity);
  const left = Buffer.from(got);
  const right = Buffer.from(want);
  return left.length === right.length && timingSafeEqual(left, right);
}

function captainCookie(value, clear = false) {
  const secure = process.env.CURSOR_APP_ID ? "; Secure" : "";
  if (clear) return `${CAPTAIN_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
  return `${CAPTAIN_COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200${secure}`;
}

function same(a, b) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function confirmedMap(bounties) {
  const out = {};
  for (const [id, row] of Object.entries(bounties || {})) {
    for (const [teamId, cell] of Object.entries(row || {})) {
      if (cell?.confirmed) out[`${id}:${teamId}`] = true;
    }
  }
  return out;
}

function captainChanged(before, after) {
  return !same(before.games, after.games)
    || !same(before.spirit, after.spirit)
    || !same(before.pose, after.pose)
    || !same(before.word?.overrides, after.word?.overrides)
    || !same(before.award, after.award)
    || !same(before.finished, after.finished)
    || !same(confirmedMap(before.bounties), confirmedMap(after.bounties));
}

async function readBoard(id) {
  const rows = await sql("select body from boards where id = $1", [id]);
  const body = rows[0]?.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) return structuredClone(EMPTY_BOARD);
  return body;
}

async function requireViewer(req, res) {
  const identity = await getIdentity(req);
  if (!identity.verified) {
    send(res, 401, { ok: false, error: "unauthorized" });
    return null;
  }
  return identity;
}

async function handleBoardGet(req, res) {
  const identity = await requireViewer(req, res);
  if (!identity) return;
  send(res, 200, { ok: true, board: await readBoard(boardKey(identity)) });
}

async function handleBoardPost(req, res) {
  const identity = await requireViewer(req, res);
  if (!identity) return;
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
  const id = boardKey(identity);
  const current = await readBoard(id);
  if (captainChanged(current, board) && !(await isCaptain(req, identity))) {
    send(res, 403, { ok: false, error: "captain" });
    return;
  }
  const next = {
    ...board,
    revision: (Number(current.revision) || 0) + 1,
    updatedAt: new Date().toISOString()
  };
  await sql(
    `insert into boards (id, body, updated_at) values ($1, $2::jsonb, now())
     on conflict (id) do update set body = excluded.body, updated_at = now()`,
    [id, JSON.stringify(next)]
  );
  send(res, 200, { ok: true, board: next });
}

async function handlePhotoPost(req, res) {
  const identity = await requireViewer(req, res);
  if (!identity) return;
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
  const id = `p${randomBytes(8).toString("hex")}`;
  await sql("insert into photos (id, body) values ($1, $2)", [id, photo]);
  send(res, 200, { ok: true, path: id });
}

async function handlePhotoGet(req, res, id) {
  const identity = await requireViewer(req, res);
  if (!identity) return;
  if (!/^[\w-]{4,80}$/.test(id)) {
    send(res, 400, { ok: false, error: "photo" });
    return;
  }
  const rows = await sql("select body from photos where id = $1", [id]);
  if (!rows[0]?.body) {
    send(res, 404, { ok: false, error: "photo" });
    return;
  }
  send(res, 200, { ok: true, photo: rows[0].body });
}

async function handleCaptain(req, res) {
  const identity = await requireViewer(req, res);
  if (!identity) return;
  if (req.method === "DELETE") {
    send(res, 200, { ok: true }, "application/json; charset=utf-8", { "set-cookie": captainCookie("", true) });
    return;
  }
  const expected = process.env.CAPTAIN_PIN || "";
  if (!expected) {
    send(res, 503, { ok: false, error: "captain-unconfigured" });
    return;
  }
  const raw = await readBody(req, 2000);
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    send(res, 400, { ok: false, error: "captain" });
    return;
  }
  const code = String(parsed?.code || "");
  const left = Buffer.from(code);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    send(res, 403, { ok: false, error: "captain" });
    return;
  }
  send(res, 200, { ok: true }, "application/json; charset=utf-8", {
    "set-cookie": captainCookie(await captainToken(identity))
  });
}

function safeFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const blocked = ["server.js", "db.js", "package.json", "package-lock.json", "cursor-app.json"];
  if (blocked.includes(relative) || relative.startsWith("node_modules/") || relative.startsWith(".pglite/") || relative.startsWith("migrations/") || relative.startsWith("scripts/") || relative.startsWith(".git/")) {
    return null;
  }
  const target = resolve(ROOT, normalize(relative));
  if (target !== ROOT && !target.startsWith(ROOT + sep)) return null;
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
    const url = new URL(req.url || "/", "http://127.0.0.1");
    if (url.pathname === "/api/board" && req.method === "GET") {
      await handleBoardGet(req, res);
      return;
    }
    if (url.pathname === "/api/board" && req.method === "POST") {
      await handleBoardPost(req, res);
      return;
    }
    if (url.pathname === "/api/photo" && req.method === "POST") {
      await handlePhotoPost(req, res);
      return;
    }
    if (url.pathname.startsWith("/api/photo/") && req.method === "GET") {
      await handlePhotoGet(req, res, url.pathname.slice("/api/photo/".length));
      return;
    }
    if (url.pathname === "/api/captain" && (req.method === "POST" || req.method === "DELETE")) {
      await handleCaptain(req, res);
      return;
    }
    if (req.method === "GET" || req.method === "HEAD") {
      await serveStatic(req, res);
      return;
    }
    send(res, 405, { ok: false, error: "method" });
  } catch (error) {
    const status = error?.status || 500;
    send(res, status, { ok: false, error: "board" });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`caribbean-estates listening on ${PORT}`);
});
