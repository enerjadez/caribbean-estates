function withStars(board) {
  if (!board || typeof board !== "object" || Array.isArray(board)) return board;
  const starredGames = Array.isArray(board.starredGames)
    ? [...new Set(board.starredGames.map((id) => String(id || "").trim()).filter(Boolean))].slice(0, 120)
    : [];
  return { ...board, starredGames, starredAt: Number(board.starredAt) || 0 };
}

export async function pullBoard() {
  const response = await fetch("/api/board", { cache: "no-store", credentials: "same-origin" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok || !payload.board || typeof payload.board !== "object") throw new Error("board");
  return withStars(payload.board);
}

export async function pushBoard(board) {
  const response = await fetch("/api/board", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ board: withStars(board) })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok) throw new Error(payload.error || "board");
}

export async function savePhoto(base64) {
  const response = await fetch("/api/photo", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ photo: base64 })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok || !payload.path) throw new Error(payload.error || "photo");
  return payload.path;
}

export async function loadPhoto(path) {
  if (!/^[\w-]{4,80}$/.test(path)) throw new Error("photo");
  const response = await fetch(`/api/photo/${path}`, { cache: "force-cache", credentials: "same-origin" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok || typeof payload.photo !== "string" || payload.photo.length < 32) {
    throw new Error("photo");
  }
  return payload.photo;
}

export async function unlockCaptain(code) {
  const response = await fetch("/api/captain", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code })
  });
  const payload = await response.json().catch(() => ({}));
  return Boolean(response.ok && payload.ok);
}

export async function lockCaptain() {
  await fetch("/api/captain", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
}
