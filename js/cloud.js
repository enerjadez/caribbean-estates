const PATH = "Caribbean-Estates-11-11";

function encode(board) {
  const bytes = new TextEncoder().encode(JSON.stringify(board));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function decode(value) {
  const binary = atob(String(value).replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function textOf(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((node) => (typeof node === "string" ? node : textOf(node?.children || node))).join("");
}

export async function pullBoard() {
  const response = await fetch(`https://api.telegra.ph/getPage/${PATH}?return_content=true`, { cache: "no-store" });
  if (!response.ok) throw new Error("board");
  const payload = await response.json();
  if (!payload.ok) throw new Error(payload.error || "board");
  const board = decode(textOf(payload.result?.content));
  if (!board || typeof board !== "object" || Array.isArray(board)) throw new Error("board");
  return board;
}

export async function pushBoard(board) {
  const response = await fetch("/api/board", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ board })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok) throw new Error(payload.error || "board");
}

export async function savePhoto(base64) {
  const response = await fetch("/api/photo", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ photo: base64 })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok || !payload.path) throw new Error(payload.error || "photo");
  return payload.path;
}

export async function loadPhoto(path) {
  if (!/^[\w-]{4,80}$/.test(path)) throw new Error("photo");
  const response = await fetch(`https://api.telegra.ph/getPage/${path}?return_content=true`, { cache: "force-cache" });
  if (!response.ok) throw new Error("photo");
  const payload = await response.json();
  if (!payload.ok) throw new Error(payload.error || "photo");
  const text = textOf(payload.result?.content).replace(/\s/g, "");
  if (text.length < 32) throw new Error("photo");
  return text;
}
