import { players, teamById } from "./house.js?v=15";
import { finds } from "./finds.js?v=1";
import { cleanGallery } from "./store.js?v=20";
import { savePhoto, loadPhoto } from "./cloud.js?v=2";

const SHOOTER = "ce-shooter";
const EFFECTS = [
  ["clear", "Clear"],
  ["snow", "Snow"],
  ["lights", "Lights"],
  ["santa", "Santa"],
  ["antlers", "Antlers"],
  ["postcard", "Postcard"],
  ["dusk", "Dusk"],
  ["stars", "Stars"]
];

const photos = new Map();
let io = null;
let wallStatus = "";
let pumpOn = false;
const watched = new Set();

function remember(id) {
  try { localStorage.setItem(SHOOTER, id); } catch { /* private mode */ }
}

function remembered() {
  try { return localStorage.getItem(SHOOTER) || ""; } catch { return ""; }
}

function findById(id) {
  return finds.find((find) => find.id === id);
}

function claimedIds(state) {
  return new Set((state.gallery || []).map((shot) => shot.find).filter(Boolean));
}

export function wallSpice(state) {
  const totals = {};
  const people = new Set();
  const shots = [...(state.gallery || [])].sort((a, b) => a.at - b.at);
  for (const shot of shots) {
    if (!shot.teamId) continue;
    if (shot.playerId && !people.has(shot.playerId)) {
      people.add(shot.playerId);
      totals[shot.teamId] = (totals[shot.teamId] || 0) + 1;
    }
    if (shot.find) totals[shot.teamId] = (totals[shot.teamId] || 0) + 1;
  }
  return totals;
}

function urlFor(path) {
  if (!photos.has(path)) {
    photos.set(path, loadPhoto(path).then((base64) => {
      const bytes = base64ToBytes(base64);
      return URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
    }).catch((error) => {
      photos.delete(path);
      throw error;
    }));
  }
  return photos.get(path);
}

export function wallHtml(state, esc) {
  const shots = state.gallery || [];
  const taken = new Map();
  for (const shot of shots) if (shot.find) taken.set(shot.find, shot);
  const left = finds.length - taken.size;
  const summary = left === 0 ? "All ten found." : left === finds.length ? "10 still out there." : `${left} still out there.`;
  const list = finds.map((find) => {
    const shot = taken.get(find.id);
    return shot
      ? `<li><b>${esc(find.name)}</b> <span>${esc(shot.name)}</span></li>`
      : `<li><b>${esc(find.name)}</b> <span>${esc(find.line)}</span></li>`;
  }).join("");
  const grid = shots.length
    ? `<div class="wall-grid">${shots.map((shot, index) => {
        const find = findById(shot.find);
        const lazy = index >= 6 ? " loading=\"lazy\"" : "";
        return `<button type="button" class="wall-shot" data-shot="${esc(shot.id)}">
          <img alt="" width="3" height="4" data-path="${esc(shot.path)}" decoding="async"${lazy}>
          <span>${esc(shot.name)}</span>
          ${find ? `<i>${esc(find.name)}</i>` : ""}
        </button>`;
      }).join("")}</div>`
    : `<p class="wall-empty">The wall is empty. Take the first one.</p>`;
  return `
    <section class="wall" aria-labelledby="wall-title">
      <header class="wall-top">
        <h2 id="wall-title">The wall</h2>
        <div class="wall-actions">
          <button type="button" class="gold" id="wall-open">Camera</button>
          <button type="button" class="ghost" id="wall-zip" ${shots.length ? "" : "disabled"}>Download all</button>
        </div>
      </header>
      ${wallStatus ? `<p class="wall-note" role="status">${esc(wallStatus)}</p>` : ""}
      <details class="finds">
        <summary>${summary}</summary>
        <p>The first photo from each person is a point for their team. A find is one more, and only the first photo keeps it.</p>
        <ul>${list}</ul>
      </details>
      ${grid}
    </section>`;
}

export function bindWall(root, state, hooks) {
  const open = () => hooks.openCamera();
  root.querySelector("#wall-open")?.addEventListener("click", open);
  root.querySelector("#wall-zip")?.addEventListener("click", () => downloadAll(state, root.querySelector("#wall-zip")));
  root.querySelectorAll("[data-shot]").forEach((button) => {
    button.addEventListener("click", () => openShot(state, button.dataset.shot));
  });
  const images = [...root.querySelectorAll(".wall-shot img")];
  if (!io) {
    io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        reveal(entry.target);
      }
    }, { rootMargin: "600px" });
  }
  if (!pumpOn) {
    pumpOn = true;
    addEventListener("scroll", pump, { passive: true, capture: true });
    addEventListener("resize", pump);
  }
  for (const img of images) {
    watched.add(img);
    io.observe(img);
  }
  pump();
}

function reveal(img) {
  const path = img.dataset?.path;
  if (!path || img.getAttribute("src") || img.dataset.busy) return;
  img.dataset.busy = "1";
  watched.delete(img);
  urlFor(path).then((url) => {
    img.src = url;
  }).catch(() => {
    img.alt = "Did not load.";
  });
}

function pump() {
  const height = window.innerHeight || 800;
  for (const img of watched) {
    if (!img.isConnected) {
      watched.delete(img);
      continue;
    }
    const rect = img.getBoundingClientRect();
    if (rect.bottom > -600 && rect.top < height + 600) reveal(img);
  }
}

function openShot(state, id) {
  const shot = (state.gallery || []).find((item) => item.id === id);
  const dialog = document.querySelector("#wall-look");
  const img = document.querySelector("#wall-look-img");
  const title = document.querySelector("#wall-look-title");
  if (!shot || !dialog || !img || !title) return;
  const find = findById(shot.find);
  title.textContent = find ? `${shot.name} found ${find.name}` : shot.name;
  img.alt = title.textContent;
  img.removeAttribute("src");
  urlFor(shot.path).then((url) => { img.src = url; }).catch(() => { img.alt = "This photo did not load."; });
  dialog.showModal();
  dialog.returnValue = "";
}

async function downloadAll(state, button) {
  const shots = state.gallery || [];
  if (!shots.length || !button) return;
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    const files = [];
    for (const shot of shots) {
      const bytes = base64ToBytes(await loadPhoto(shot.path));
      const find = shot.find ? `-${shot.find}` : "";
      files.push({ name: `${shot.name}${find}-${shot.id.slice(0, 8)}.jpg`, bytes });
    }
    saveBlob(zipStore(files), "caribbean-estates-wall.zip");
  } catch {
    button.textContent = "Try download again";
    button.disabled = false;
    return;
  }
  button.textContent = label;
  button.disabled = false;
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function installWall(getState, hooks) {
  const dialog = document.querySelector("#wall-cam");
  const video = document.querySelector("#wall-video");
  const stage = document.querySelector("#wall-stage");
  const note = document.querySelector("#wall-cam-note");
  const review = document.querySelector("#wall-review");
  const stillImg = document.querySelector("#wall-still");
  const who = document.querySelector("#wall-who");
  const findSelect = document.querySelector("#wall-find");
  const post = document.querySelector("#wall-post");
  const fileInput = document.querySelector("#wall-file-input");
  if (!dialog || !video || !stage || !who) return;
  const ctx = stage.getContext("2d");
  let stream = null;
  let facing = "user";
  let effect = "snow";
  let frame = 0;
  let loop = 0;
  let boxes = [];
  let detecting = false;
  let still = null;
  let flakes = [];
  let camPaused = document.hidden;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  who.innerHTML = `<option value="">Who</option>${players().map((player) => {
    const team = teamById(player.teamId);
    return `<option value="${player.id}">${player.name} · ${team?.name || ""}</option>`;
  }).join("")}`;

  const say = (text) => { if (note) note.textContent = text || ""; };

  function stopStream() {
    cancelAnimationFrame(loop);
    loop = 0;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
  }

  function onCamVis() {
    camPaused = document.hidden;
    if (camPaused) {
      cancelAnimationFrame(loop);
      loop = 0;
    } else if (stream && dialog?.open && (!review || review.hidden)) {
      lastCamNow = 0;
      loop = requestAnimationFrame(tick);
    }
  }

  document.addEventListener("visibilitychange", onCamVis);

  function fit() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(2, Math.round(rect.width * dpr));
    const height = Math.max(2, Math.round(rect.height * dpr));
    if (stage.width !== width || stage.height !== height) {
      stage.width = width;
      stage.height = height;
    }
  }

  function drawSource(source, mirror) {
    const sw = source.videoWidth || source.naturalWidth || source.width;
    const sh = source.videoHeight || source.naturalHeight || source.height;
    if (!sw || !sh) return false;
    const scale = Math.max(stage.width / sw, stage.height / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = (stage.width - dw) / 2;
    const dy = (stage.height - dh) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, stage.width, stage.height);
    ctx.save();
    if (mirror) {
      ctx.translate(stage.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, dx, dy, dw, dh);
    ctx.restore();
    return true;
  }

  function faceBoxes(source, mirror) {
    const sw = source.videoWidth || source.naturalWidth || source.width;
    const sh = source.videoHeight || source.naturalHeight || source.height;
    if (!boxes.length) {
      return [{
        x: stage.width * 0.28,
        y: stage.height * 0.2,
        w: stage.width * 0.44,
        h: stage.height * 0.3
      }];
    }
    const scale = Math.max(stage.width / sw, stage.height / sh);
    const dx = (stage.width - sw * scale) / 2;
    const dy = (stage.height - sh * scale) / 2;
    return boxes.map((box) => {
      let x = dx + box.x * scale;
      const y = dy + box.y * scale;
      const w = box.width * scale;
      const h = box.height * scale;
      if (mirror) x = stage.width - (x + w);
      return { x, y, w, h };
    });
  }

  function paintEffect(source, mirror, dt = 0.016) {
    const width = stage.width;
    const height = stage.height;
    if (effect === "dusk") {
      ctx.fillStyle = "rgba(176, 72, 28, 0.2)";
      ctx.fillRect(0, 0, width, height);
    }
    if (effect === "snow" || effect === "stars") {
      if (!flakes.length) {
        flakes = Array.from({ length: 48 }, () => ({
          x: Math.random(),
          y: Math.random(),
          r: 1 + Math.random() * 2.4,
          s: 0.15 + Math.random() * 0.45
        }));
      }
      if (!reduce) {
        const step = dt * 0.24;
        for (const flake of flakes) {
          flake.y += flake.s * step;
          if (flake.y > 1) flake.y = 0;
        }
      }
      ctx.fillStyle = effect === "stars" ? "rgba(247, 241, 223, 0.85)" : "rgba(255,255,255,0.9)";
      for (const flake of flakes) {
        ctx.beginPath();
        ctx.arc(flake.x * width, flake.y * height, flake.r * (width / 390), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (effect === "lights") {
      const bulbs = ["#d4534c", "#e2b43a", "#1f9a90", "#f7f1df"];
      for (let i = 0; i < 10; i += 1) {
        ctx.fillStyle = bulbs[i % bulbs.length];
        ctx.beginPath();
        ctx.arc(width * (0.08 + i * 0.09), height * 0.06, width * 0.018, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (effect === "santa" || effect === "antlers") {
      for (const box of faceBoxes(source, mirror)) {
        if (effect === "santa") drawHat(ctx, box);
        else drawAntlers(ctx, box);
      }
    }
    if (effect === "postcard") {
      ctx.strokeStyle = "#f4ead2";
      ctx.lineWidth = Math.max(12, width * 0.03);
      ctx.strokeRect(width * 0.04, height * 0.04, width * 0.92, height * 0.92);
      ctx.fillStyle = "#f4ead2";
      ctx.font = `${Math.round(width * 0.045)}px Fraunces, Georgia, serif`;
      ctx.textAlign = "center";
      ctx.fillText("Port Edward", width / 2, height * 0.9);
    }
  }

  async function detect(source) {
    if (detecting || !("FaceDetector" in window)) return;
    if (effect !== "santa" && effect !== "antlers") return;
    detecting = true;
    try {
      const detector = detect.detector || (detect.detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 4 }));
      boxes = await detector.detect(source);
    } catch {
      boxes = [];
    }
    detecting = false;
  }

  let lastCamNow = 0;
  function tick(now) {
    if (camPaused || document.hidden) return;
    loop = requestAnimationFrame(tick);
    const dt = lastCamNow ? Math.min(0.05, Math.max(0.001, (now - lastCamNow) * 0.001)) : 0.016;
    lastCamNow = now;
    if (review && !review.hidden) return;
    fit();
    const mirror = facing === "user";
    if (!drawSource(video, mirror)) return;
    paintEffect(video, mirror, dt);
    frame += 1;
    if (frame % 8 === 0) detect(video);
  }

  async function start() {
    stopStream();
    say("");
    if (!navigator.mediaDevices?.getUserMedia) {
      say("This phone has no camera here. Use Album.");
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1600 } }
      });
    } catch {
      say("The camera stayed shut. Use Album.");
      return;
    }
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    try { await video.play(); } catch { /* the canvas waits for a frame */ }
    lastCamNow = 0;
    loop = requestAnimationFrame(tick);
  }

  function showReview() {
    if (review) review.hidden = false;
    const saved = remembered();
    if ([...who.options].some((option) => option.value === saved)) who.value = saved;
    const taken = claimedIds(getState());
    findSelect.innerHTML = `<option value="">Just a photo</option>${finds.filter((find) => !taken.has(find.id)).map((find) => `<option value="${find.id}">${find.name}</option>`).join("")}`;
    if (who.value) findSelect?.focus();
    else who.focus();
  }

  function freezeFromStage() {
    still = document.createElement("canvas");
    still.width = stage.width;
    still.height = stage.height;
    still.getContext("2d").drawImage(stage, 0, 0);
    if (stillImg) stillImg.src = still.toDataURL("image/jpeg", 0.86);
    showReview();
  }

  dialog.querySelectorAll("[data-effect]").forEach((button) => {
    button.addEventListener("click", () => {
      effect = button.dataset.effect;
      flakes = [];
      boxes = [];
      dialog.querySelectorAll("[data-effect]").forEach((other) => {
        other.setAttribute("aria-pressed", other === button ? "true" : "false");
      });
    });
  });

  document.querySelector("#wall-shutter")?.addEventListener("click", () => freezeFromStage());
  document.querySelector("#wall-flip")?.addEventListener("click", () => {
    facing = facing === "user" ? "environment" : "user";
    if (dialog.open) start();
  });
  document.querySelector("#wall-album")?.addEventListener("click", () => fileInput?.click());
  document.querySelector("#wall-retake")?.addEventListener("click", () => {
    still = null;
    if (review) review.hidden = true;
    if (stillImg) stillImg.removeAttribute("src");
  });
  fileInput?.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = async () => {
      fit();
      drawSource(img, false);
      boxes = [];
      await detect(img);
      drawSource(img, false);
      paintEffect(img, false);
      freezeFromStage();
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });

  post?.addEventListener("click", async () => {
    if (!still) return;
    const person = players().find((player) => player.id === who.value);
    if (!person) {
      say("Pick who took it.");
      who.focus();
      return;
    }
    post.disabled = true;
    post.textContent = "Posting…";
    try {
      const blob = await compress(still);
      const base64 = await blobToBase64(blob);
      const path = await savePhoto(base64);
      const shot = {
        id: `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        playerId: person.id,
        name: person.name,
        teamId: person.teamId,
        at: Date.now(),
        path,
        find: findSelect?.value || ""
      };
      const state = getState();
      const before = shot.find;
      state.gallery = cleanGallery([...(state.gallery || []), shot]);
      const kept = state.gallery.find((item) => item.id === shot.id);
      remember(person.id);
      hooks.save();
      const saved = await hooks.publish();
      if (review) review.hidden = true;
      still = null;
      if (!saved) wallStatus = "Saved on this phone. The wall did not share it.";
      else if (before && kept && !kept.find) wallStatus = `${findById(before)?.name || "That find"} was already found. The photo is up.`;
      else wallStatus = "";
      dialog.close();
      hooks.render();
    } catch {
      say("The wall did not take that one. Try again.");
    }
    post.disabled = false;
    post.textContent = "Post";
  });

  dialog.addEventListener("close", () => {
    stopStream();
    still = null;
    if (review) review.hidden = true;
    if (stillImg) stillImg.removeAttribute("src");
  });

  document.querySelector("#wall-save")?.addEventListener("click", async () => {
    const title = document.querySelector("#wall-look-title")?.textContent || "photo";
    const img = document.querySelector("#wall-look-img");
    if (!img?.src) return;
    const response = await fetch(img.src);
    saveBlob(await response.blob(), `${title.replace(/[^\w]+/g, "-")}.jpg`);
  });

  hooks.openCamera = () => {
    if (review) review.hidden = true;
    if (!dialog.open) dialog.showModal();
    start();
  };
}

function drawHat(ctx, box) {
  const cx = box.x + box.w / 2;
  const brim = box.y + box.h * 0.08;
  ctx.fillStyle = "#c53636";
  ctx.beginPath();
  ctx.moveTo(cx - box.w * 0.42, brim);
  ctx.lineTo(cx + box.w * 0.28, brim);
  ctx.quadraticCurveTo(cx + box.w * 0.05, brim - box.h * 0.72, cx - box.w * 0.02, brim);
  ctx.fill();
  ctx.fillStyle = "#f7f1df";
  ctx.fillRect(cx - box.w * 0.5, brim - box.h * 0.04, box.w * 0.9, box.h * 0.1);
  ctx.beginPath();
  ctx.arc(cx + box.w * 0.22, brim - box.h * 0.62, box.w * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawAntlers(ctx, box) {
  const cx = box.x + box.w / 2;
  const top = box.y + box.h * 0.05;
  ctx.strokeStyle = "#6b3a22";
  ctx.lineWidth = Math.max(3, box.w * 0.035);
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * box.w * 0.12, top + box.h * 0.08);
    ctx.quadraticCurveTo(cx + side * box.w * 0.55, top - box.h * 0.05, cx + side * box.w * 0.48, top - box.h * 0.42);
    ctx.moveTo(cx + side * box.w * 0.28, top - box.h * 0.12);
    ctx.lineTo(cx + side * box.w * 0.46, top - box.h * 0.28);
    ctx.stroke();
  }
  ctx.fillStyle = "#c53636";
  ctx.beginPath();
  ctx.arc(cx, box.y + box.h * 0.62, box.w * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function canvasBlob(source, width, quality) {
  const scale = Math.min(1, width / source.width);
  const paint = document.createElement("canvas");
  paint.width = Math.max(1, Math.round(source.width * scale));
  paint.height = Math.max(1, Math.round(source.height * scale));
  paint.getContext("2d").drawImage(source, 0, 0, paint.width, paint.height);
  return new Promise((resolve) => paint.toBlob((blob) => resolve(blob), "image/jpeg", quality));
}

async function compress(source) {
  let width = 1280;
  let quality = 0.72;
  let blob = null;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    blob = await canvasBlob(source, width, quality);
    if (blob && blob.size < 39000) break;
    width = Math.round(width * 0.8);
    quality = Math.max(0.46, quality - 0.08);
  }
  if (!blob || blob.size >= 39000) throw new Error("photo");
  return blob;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zipStore(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const file of files) {
    const name = new TextEncoder().encode(file.name);
    const crc = crc32(file.bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, file.bytes.length, true);
    local.setUint32(22, file.bytes.length, true);
    local.setUint16(26, name.length, true);
    const head = new Uint8Array(local.buffer);
    localParts.push(head, name, file.bytes);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, file.bytes.length, true);
    central.setUint32(24, file.bytes.length, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);
    centralParts.push(new Uint8Array(central.buffer), name);
    offset += head.length + name.length + file.bytes.length;
  }
  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...localParts, ...centralParts, new Uint8Array(end.buffer)], { type: "application/zip" });
}
