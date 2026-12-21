import { players, teamById } from "./house.js?v=16";
import { finds } from "./finds.js?v=1";
import { cleanGallery } from "./store.js?v=21";
import { savePhoto, loadPhoto } from "./cloud.js?v=3";
import { FILTERS, createArEngine } from "./ar-filters.js?v=1";

const SHOOTER = "ce-shooter";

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

function downloadCanvasPng(canvas, name) {
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (blob) saveBlob(blob, name);
  }, "image/png");
}

async function downloadImagePng(img, name) {
  if (!img?.src) return;
  const canvas = document.createElement("canvas");
  const paint = canvas.getContext("2d");
  const ready = img.complete && img.naturalWidth ? img : await new Promise((resolve, reject) => {
    const copy = new Image();
    copy.onload = () => resolve(copy);
    copy.onerror = reject;
    copy.src = img.src;
  });
  canvas.width = ready.naturalWidth || ready.width;
  canvas.height = ready.naturalHeight || ready.height;
  paint.drawImage(ready, 0, 0);
  downloadCanvasPng(canvas, name);
}

export function installWall(getState, hooks) {
  const dialog = document.querySelector("#wall-cam");
  const video = document.querySelector("#wall-video");
  const stage = document.querySelector("#wall-stage");
  const overlay = document.querySelector("#wall-ar");
  const note = document.querySelector("#wall-cam-note");
  const review = document.querySelector("#wall-review");
  const stillImg = document.querySelector("#wall-still");
  const who = document.querySelector("#wall-who");
  const findSelect = document.querySelector("#wall-find");
  const post = document.querySelector("#wall-post");
  const fileInput = document.querySelector("#wall-file-input");
  const carousel = document.querySelector("#wall-fx");
  const filterName = document.querySelector("#wall-filter-name");
  const loadPill = document.querySelector("#wall-ar-load");
  const faceHint = document.querySelector("#wall-face-hint");
  const mirrorInd = document.querySelector("#wall-mirror-ind");
  const faceCount = document.querySelector("#wall-face-count");
  const markBtn = document.querySelector("#wall-mark");
  const flash = document.querySelector("#wall-flash");
  if (!dialog || !video || !stage || !who || !overlay) return;
  const engine = createArEngine({ stage, overlay });
  let stream = null;
  let facing = "user";
  let filterId = "studio";
  let loop = 0;
  let still = null;
  let flakes = [];
  let camPaused = document.hidden;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let watermark = true;
  let nameTimer = 0;

  who.innerHTML = `<option value="">Who</option>${players().map((player) => {
    const team = teamById(player.teamId);
    return `<option value="${player.id}">${player.name} · ${team?.name || ""}</option>`;
  }).join("")}`;

  if (carousel) {
    carousel.innerHTML = FILTERS.map((filter) => `
      <button type="button" class="wall-filter" data-filter="${filter.id}" aria-pressed="${filter.id === filterId ? "true" : "false"}" aria-label="${filter.name}">
        <i style="--a:${filter.swatch[0]};--b:${filter.swatch[1]}"></i>
        <span>${filter.short}</span>
      </button>`).join("");
  }

  const say = (text) => { if (note) note.textContent = text || ""; };

  function paintHud() {
    const status = engine.getStatus();
    if (loadPill) loadPill.hidden = !status.loading;
    if (faceHint) {
      faceHint.hidden = !status.hint;
      faceHint.textContent = status.hint || "";
    }
    if (status.error && note && !note.textContent) say(status.error);
    if (mirrorInd) mirrorInd.textContent = facing === "user" ? "Front · mirrored" : "Rear camera";
    if (faceCount) {
      faceCount.hidden = status.faces < 2;
      faceCount.textContent = `${status.faces} faces`;
    }
    if (markBtn) markBtn.hidden = filterId !== "chiaro";
  }

  function showFilterName(name) {
    if (!filterName) return;
    filterName.textContent = name;
    filterName.classList.add("is-on");
    clearTimeout(nameTimer);
    nameTimer = setTimeout(() => filterName.classList.remove("is-on"), 1400);
  }

  function pickFilter(id) {
    filterId = FILTERS.some((item) => item.id === id) ? id : "studio";
    engine.setFilter(filterId);
    carousel?.querySelectorAll("[data-filter]").forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.filter === filterId ? "true" : "false");
    });
    const filter = FILTERS.find((item) => item.id === filterId);
    showFilterName(filter?.name || "Clean Studio");
    paintHud();
  }

  function stopStream() {
    cancelAnimationFrame(loop);
    loop = 0;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
    engine.reset();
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
    engine.fitOverlay();
  }

  function tick(now) {
    if (camPaused || document.hidden) return;
    loop = requestAnimationFrame(tick);
    if (review && !review.hidden) return;
    fit();
    engine.renderLive({ video, mirror: facing === "user", now });
    paintHud();
  }

  async function start() {
    stopStream();
    say("");
    pickFilter(filterId);
    engine.ensureLoaded().then(() => paintHud());
    paintHud();
    fit();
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
      fit();
      return;
    }
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    try { await video.play(); } catch { /* the canvas waits for a frame */ }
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
    still = engine.capture();
    if (stillImg) stillImg.src = still.toDataURL("image/jpeg", 0.9);
    if (flash) {
      flash.hidden = false;
      flash.classList.remove("is-on");
      void flash.offsetWidth;
      flash.classList.add("is-on");
      setTimeout(() => { flash.hidden = true; flash.classList.remove("is-on"); }, 280);
    }
    showReview();
  }

  carousel?.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => pickFilter(button.dataset.filter));
  });

  markBtn?.addEventListener("click", () => {
    watermark = !watermark;
    engine.setWatermark(watermark);
    markBtn.setAttribute("aria-pressed", watermark ? "true" : "false");
    markBtn.textContent = watermark ? "Mark on" : "Mark off";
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
  document.querySelector("#wall-still-dl")?.addEventListener("click", () => {
    downloadCanvasPng(still, "caribbean-estates-ar.png");
  });
  fileInput?.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = async () => {
      fit();
      await engine.ensureLoaded();
      await engine.renderStill(img);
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

  document.querySelector("#wall-dl-png")?.addEventListener("click", async () => {
    const title = document.querySelector("#wall-look-title")?.textContent || "photo";
    const img = document.querySelector("#wall-look-img");
    try {
      await downloadImagePng(img, `${title.replace(/[^\w]+/g, "-")}.png`);
    } catch {
      /* keep the lightbox open */
    }
  });

  hooks.openCamera = () => {
    if (review) review.hidden = true;
    if (!dialog.open) dialog.showModal();
    start();
  };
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
