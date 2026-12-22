import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { getIdentity } from "./cursor/identity.js";
import { sql } from "./db.js";

function findRoot() {
  const moduleDir = resolve(fileURLToPath(new URL(".", import.meta.url)));
  const candidates = [moduleDir, resolve(process.cwd()), resolve(moduleDir, "..")];
  return candidates.find((dir) => existsSync(join(dir, "index.html"))) || moduleDir;
}

export const ROOT = findRoot();
export const INDEX = join(ROOT, "index.html");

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

function json(status, body, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
      ...extra
    }
  });
}

function text(status, body, head = false) {
  return new Response(head ? null : body, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "private, no-store"
    }
  });
}

function cookies(request) {
  const out = {};
  for (const part of String(request.headers.get("cookie") || "").split(";")) {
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

async function isCaptain(request, identity) {
  const got = cookies(request)[CAPTAIN_COOKIE] || "";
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

async function requireViewer(request) {
  const identity = await getIdentity(request);
  if (!identity.verified) return { error: json(401, { ok: false, error: "unauthorized" }) };
  return { identity };
}

async function readJson(request, limit) {
  const raw = await request.text();
  if (raw.length > limit) {
    const error = new Error("too-large");
    error.status = 413;
    throw error;
  }
  return raw;
}

export async function handleBoardGet(request) {
  const viewer = await requireViewer(request);
  if (viewer.error) return viewer.error;
  return json(200, { ok: true, board: await readBoard(boardKey(viewer.identity)) });
}

export async function handleBoardPost(request) {
  const viewer = await requireViewer(request);
  if (viewer.error) return viewer.error;
  let parsed;
  try {
    parsed = JSON.parse(await readJson(request, BOARD_LIMIT));
  } catch (error) {
    if (error?.status === 413) return json(413, { ok: false, error: "board" });
    return json(400, { ok: false, error: "board" });
  }
  const board = parsed?.board;
  if (!board || typeof board !== "object" || Array.isArray(board)) {
    return json(400, { ok: false, error: "board" });
  }
  const id = boardKey(viewer.identity);
  const current = await readBoard(id);
  if (captainChanged(current, board) && !(await isCaptain(request, viewer.identity))) {
    return json(403, { ok: false, error: "captain" });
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
  return json(200, { ok: true, board: next });
}

export async function handlePhotoPost(request) {
  const viewer = await requireViewer(request);
  if (viewer.error) return viewer.error;
  let parsed;
  try {
    parsed = JSON.parse(await readJson(request, PHOTO_LIMIT));
  } catch (error) {
    if (error?.status === 413) return json(413, { ok: false, error: "photo" });
    return json(400, { ok: false, error: "photo" });
  }
  const photo = String(parsed?.photo || "").replace(/\s/g, "");
  if (photo.length < 32 || !/^[A-Za-z0-9+/=]+$/.test(photo)) {
    return json(400, { ok: false, error: "photo" });
  }
  const id = `p${randomBytes(8).toString("hex")}`;
  await sql("insert into photos (id, body) values ($1, $2)", [id, photo]);
  return json(200, { ok: true, path: id });
}

export async function handlePhotoGet(request, id) {
  const viewer = await requireViewer(request);
  if (viewer.error) return viewer.error;
  if (!/^[\w-]{4,80}$/.test(id)) return json(400, { ok: false, error: "photo" });
  const rows = await sql("select body from photos where id = $1", [id]);
  if (!rows[0]?.body) return json(404, { ok: false, error: "photo" });
  return json(200, { ok: true, photo: rows[0].body });
}

export async function handleCaptain(request) {
  const viewer = await requireViewer(request);
  if (viewer.error) return viewer.error;
  if (request.method === "DELETE") {
    return json(200, { ok: true }, { "set-cookie": captainCookie("", true) });
  }
  const expected = process.env.CAPTAIN_PIN || "";
  if (!expected) return json(503, { ok: false, error: "captain-unconfigured" });
  let parsed;
  try {
    parsed = JSON.parse(await readJson(request, 2000));
  } catch {
    return json(400, { ok: false, error: "captain" });
  }
  const code = String(parsed?.code || "");
  const left = Buffer.from(code);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return json(403, { ok: false, error: "captain" });
  }
  return json(200, { ok: true }, { "set-cookie": captainCookie(await captainToken(viewer.identity)) });
}

export function requestPath(request) {
  try {
    return new URL(request.url, "http://localhost").pathname || "/";
  } catch {
    return "/";
  }
}

function safeFile(urlPath) {
  let decoded = urlPath;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const trimmed = decoded.replace(/\/+$/, "") || "/";
  const relative = trimmed === "/" ? "index.html" : trimmed.replace(/^\/+/, "");
  const blocked = [
    "server.js",
    "app-api.js",
    "db.js",
    "package.json",
    "package-lock.json",
    "cursor-app.json"
  ];
  if (
    blocked.includes(relative)
    || relative.startsWith("node_modules/")
    || relative.startsWith(".pglite/")
    || relative.startsWith("migrations/")
    || relative.startsWith("scripts/")
    || relative.startsWith("api/")
    || relative.startsWith(".git/")
    || relative.startsWith("cursor/")
  ) {
    return null;
  }
  const target = resolve(ROOT, normalize(relative));
  if (target !== ROOT && !target.startsWith(ROOT + sep)) return null;
  return target;
}

function wantsHtml(request) {
  const accept = String(request.headers.get("accept") || "");
  return accept.includes("text/html") || accept.includes("*/*") || accept === "";
}

function isAssetPath(pathname) {
  return /\.(?:js|css|png|jpe?g|gif|webp|svg|mp4|ico|json|map|woff2?|ttf)$/i.test(pathname);
}

async function fileResponse(file, head) {
  const data = await readFile(file);
  return new Response(head ? null : data, {
    status: 200,
    headers: {
      "content-type": TYPES[extname(file)] || "application/octet-stream",
      "content-length": String(data.length),
      "cache-control": "private, no-store"
    }
  });
}

async function existingFile(pathname) {
  const target = safeFile(pathname);
  if (!target) return null;
  try {
    const info = await stat(target);
    const file = info.isDirectory() ? join(target, "index.html") : target;
    const resolved = resolve(file);
    if (resolved !== ROOT && !resolved.startsWith(ROOT + sep)) return null;
    await stat(resolved);
    return resolved;
  } catch {
    return null;
  }
}

export async function serveStatic(request) {
  const head = request.method === "HEAD";
  const pathname = requestPath(request);
  let file = await existingFile(pathname);
  if (!file && !pathname.startsWith("/api/")) {
    const stripped = pathname.replace(/^\/[^/]+(?=\/)/, "") || "/";
    if (stripped !== pathname) file = await existingFile(stripped);
  }
  if (file) return fileResponse(file, head);
  if (!pathname.startsWith("/api/") && !isAssetPath(pathname) && wantsHtml(request) && existsSync(INDEX)) {
    return fileResponse(INDEX, head);
  }
  return text(404, "Not found", head);
}

export async function handleRequest(request) {
  try {
    const pathname = requestPath(request);
    if (pathname === "/api/board" && request.method === "GET") return handleBoardGet(request);
    if (pathname === "/api/board" && request.method === "POST") return handleBoardPost(request);
    if (pathname === "/api/photo" && request.method === "POST") return handlePhotoPost(request);
    if (pathname.startsWith("/api/photo/") && request.method === "GET") {
      return handlePhotoGet(request, pathname.slice("/api/photo/".length));
    }
    if (pathname === "/api/captain" && (request.method === "POST" || request.method === "DELETE")) {
      return handleCaptain(request);
    }
    if (request.method === "GET" || request.method === "HEAD") return serveStatic(request);
    return json(405, { ok: false, error: "method" });
  } catch (error) {
    return json(error?.status || 500, { ok: false, error: "board" });
  }
}
