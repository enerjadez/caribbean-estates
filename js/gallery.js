import { players, teamById } from "./house.js?v=16";
import { finds } from "./finds.js?v=1";
import { cleanGallery } from "./store.js?v=26";
import { savePhoto, loadPhoto } from "./cloud.js?v=4";
import {
  FILTERS,
  createArEngine,
  cameraVideoConstraints,
  widestZoom,
  zoomChoices,
  applyTrackZoom,
  frameSizeForVideo,
  isPortraitViewport
} from "./ar-filters.js?v=3";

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
          <button type="button" class="gold" id="wall-native">Native Camera</button>
          <button type="button" class="ghost" id="wall-upload">Upload</button>
          <button type="button" class="ghost" id="wall-open">AR Camera</button>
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
  root.querySelector("#wall-native")?.addEventListener("click", () => hooks.openNativeCamera?.());
  root.querySelector("#wall-upload")?.addEventListener("click", () => hooks.openUpload?.());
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

function injectCameraTweaks() {
  if (document.querySelector("#ar-camera-tweaks")) return;
  const style = document.createElement("style");
  style.id = "ar-camera-tweaks";
  style.textContent = `
    .wall-actions { flex-wrap: wrap; justify-content: flex-end; max-width: min(100%, 34rem); }
    @media (max-width: 720px) {
      .wall-top { flex-direction: column; align-items: stretch; }
      .wall-actions { max-width: none; justify-content: flex-start; }
    }
    #wall-video {
      position: absolute !important;
      left: 50% !important;
      top: 50% !important;
      width: var(--wall-frame-w, 100%) !important;
      height: var(--wall-frame-h, 100%) !important;
      transform: translate(-50%, -50%);
      opacity: 0 !important;
      object-fit: fill !important;
      pointer-events: none;
    }
    #wall-stage, #wall-ar {
      inset: auto !important;
      left: 50% !important;
      top: 50% !important;
      right: auto !important;
      bottom: auto !important;
      width: var(--wall-frame-w, 100%) !important;
      height: var(--wall-frame-h, 100%) !important;
      transform: translate(-50%, -50%);
    }
    .wall-bar { grid-template-columns: 1fr auto 1fr auto !important; }
    #wall-native-cam, #wall-album { justify-self: end; }
    .wall-zoom {
      position: absolute;
      z-index: 3;
      left: 50%;
      bottom: 188px;
      transform: translateX(-50%);
      display: flex;
      gap: 6px;
      padding: 4px;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.5);
    }
    .wall-zoom[hidden] { display: none !important; }
    .wall-zoom button {
      min-height: 32px;
      min-width: 44px;
      padding: 0 10px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: #f4ead2;
      font-weight: 700;
      cursor: pointer;
    }
    .wall-zoom button[aria-pressed="true"] {
      background: #e2b43a;
      color: #1a1404;
    }
  `;
  document.head.appendChild(style);
}

function makeFileInput(id, capture) {
  let input = document.querySelector(`#${id}`);
  if (input) return input;
  input = document.createElement("input");
  input.id = id;
  input.type = "file";
  input.accept = "image/*";
  input.hidden = true;
  if (capture) input.setAttribute("capture", capture);
  document.querySelector("#wall-cam")?.appendChild(input);
  return input;
}

async function canvasFromFile(file) {
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    try { bitmap = await createImageBitmap(file); } catch { bitmap = null; }
  }
  if (bitmap) {
    const max = 1600;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return canvas;
  }
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("photo"));
    };
    image.src = url;
  });
  const max = 1600;
  const scale = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  canvas.height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function openCameraStream(facing) {
  const attempts = [
    { audio: false, video: { ...cameraVideoConstraints(facing), resizeMode: "none" } },
    { audio: false, video: cameraVideoConstraints(facing) },
    { audio: false, video: { facingMode: facing } },
    { audio: false, video: true }
  ];
  let lastError = null;
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("camera");
}

function formatZoom(value) {
  const rounded = Number(value.toFixed(1));
  return `${rounded}×`;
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
  injectCameraTweaks();
  const nativeInput = makeFileInput("wall-native-input", "environment");
  const uploadInput = fileInput || makeFileInput("wall-file-input");
  if (uploadInput) {
    uploadInput.accept = "image/*";
    uploadInput.removeAttribute("capture");
  }
  const albumBtn = document.querySelector("#wall-album");
  if (albumBtn) albumBtn.textContent = "Upload";
  const bar = dialog.querySelector(".wall-bar");
  if (bar && !dialog.querySelector("#wall-native-cam")) {
    const nativeCam = document.createElement("button");
    nativeCam.type = "button";
    nativeCam.className = "ghost";
    nativeCam.id = "wall-native-cam";
    nativeCam.textContent = "Native";
    bar.appendChild(nativeCam);
  }
  let zoomPill = dialog.querySelector("#wall-zoom");
  if (!zoomPill) {
    zoomPill = document.createElement("div");
    zoomPill.id = "wall-zoom";
    zoomPill.className = "wall-zoom";
    zoomPill.hidden = true;
    zoomPill.setAttribute("role", "group");
    zoomPill.setAttribute("aria-label", "Camera zoom");
    dialog.appendChild(zoomPill);
  }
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
  let lastCamNow = 0;
  let captureMode = "ar";
  let portraitCam = isPortraitViewport();
  let currentZoom = 1;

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
    if (zoomPill) zoomPill.hidden = true;
  }

  function videoTrack() {
    return stream?.getVideoTracks?.()[0] || null;
  }

  function paintZoom(value) {
    currentZoom = value;
    zoomPill?.querySelectorAll("[data-zoom]").forEach((button) => {
      const on = Math.abs(Number(button.dataset.zoom) - value) < 0.051;
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function showZoomPill(zoomCap, value) {
    if (!zoomPill) return;
    const choices = zoomChoices(zoomCap);
    if (!choices.length) {
      zoomPill.hidden = true;
      zoomPill.innerHTML = "";
      return;
    }
    zoomPill.innerHTML = choices.map((choice) => `
      <button type="button" data-zoom="${choice}" aria-pressed="${Math.abs(choice - value) < 0.051 ? "true" : "false"}">${formatZoom(choice)}</button>
    `).join("");
    zoomPill.hidden = false;
    zoomPill.querySelectorAll("[data-zoom]").forEach((button) => {
      button.addEventListener("click", () => setZoom(Number(button.dataset.zoom)));
    });
  }

  async function setZoom(value) {
    const track = videoTrack();
    const zoomCap = track?.getCapabilities?.()?.zoom;
    if (!track || !zoomCap) return;
    const next = Math.min(zoomCap.max, Math.max(zoomCap.min, value));
    const ok = await applyTrackZoom(track, next);
    if (ok) paintZoom(next);
  }

  async function resetZoom() {
    const track = videoTrack();
    const zoomCap = track?.getCapabilities?.()?.zoom;
    const startZoom = widestZoom(zoomCap);
    if (startZoom == null) {
      if (zoomPill) zoomPill.hidden = true;
      return;
    }
    await applyTrackZoom(track, startZoom);
    showZoomPill(zoomCap, startZoom);
    paintZoom(startZoom);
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
    const boxW = dialog.clientWidth || window.innerWidth || 2;
    const boxH = dialog.clientHeight || window.innerHeight || 2;
    const frame = frameSizeForVideo(video.videoWidth, video.videoHeight, boxW, boxH);
    dialog.style.setProperty("--wall-frame-w", `${frame.width}px`);
    dialog.style.setProperty("--wall-frame-h", `${frame.height}px`);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(2, Math.round(frame.width * dpr));
    const height = Math.max(2, Math.round(frame.height * dpr));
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
    captureMode = "ar";
    portraitCam = isPortraitViewport();
    say("");
    pickFilter(filterId);
    engine.ensureLoaded().then(() => paintHud());
    paintHud();
    fit();
    if (!navigator.mediaDevices?.getUserMedia) {
      say("This phone has no camera here. Use Native Camera or Upload.");
      return;
    }
    try {
      stream = await openCameraStream(facing);
    } catch {
      say("The camera stayed shut. Use Native Camera or Upload.");
      fit();
      return;
    }
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    if (video.readyState < 1) {
      await new Promise((resolve) => {
        const done = () => resolve();
        video.addEventListener("loadedmetadata", done, { once: true });
        setTimeout(done, 1200);
      });
    }
    await resetZoom();
    try { await video.play(); } catch { /* the canvas waits for a frame */ }
    lastCamNow = 0;
    fit();
    loop = requestAnimationFrame(tick);
  }

  async function showCleanPhoto(file, mode) {
    if (!file) return;
    captureMode = mode;
    stopStream();
    say("");
    if (review) review.hidden = true;
    if (!dialog.open) dialog.showModal();
    try {
      still = await canvasFromFile(file);
      if (stillImg) stillImg.src = still.toDataURL("image/jpeg", 0.9);
      showReview();
    } catch {
      say("That photo did not open. Try another.");
    }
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
  albumBtn?.addEventListener("click", () => uploadInput?.click());
  document.querySelector("#wall-native-cam")?.addEventListener("click", () => nativeInput?.click());
  document.querySelector("#wall-retake")?.addEventListener("click", () => {
    if (captureMode === "native") {
      nativeInput?.click();
      return;
    }
    if (captureMode === "upload") {
      uploadInput?.click();
      return;
    }
    still = null;
    if (review) review.hidden = true;
    if (stillImg) stillImg.removeAttribute("src");
    if (!stream && dialog.open) start();
  });
  document.querySelector("#wall-still-dl")?.addEventListener("click", () => {
    downloadCanvasPng(still, captureMode === "ar" ? "caribbean-estates-ar.png" : "caribbean-estates-wall.png");
  });
  nativeInput?.addEventListener("change", () => {
    const file = nativeInput.files?.[0];
    nativeInput.value = "";
    if (file) showCleanPhoto(file, "native");
  });
  uploadInput?.addEventListener("change", () => {
    const file = uploadInput.files?.[0];
    uploadInput.value = "";
    if (!file) return;
    if (dialog.open && captureMode === "ar" && stream) {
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
      return;
    }
    showCleanPhoto(file, "upload");
  });
  addEventListener("resize", () => {
    if (!dialog.open) return;
    fit();
    if (captureMode === "ar" && stream && isPortraitViewport() !== portraitCam) start();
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
    captureMode = "ar";
    if (review) review.hidden = true;
    if (!dialog.open) dialog.showModal();
    start();
  };
  hooks.openNativeCamera = () => nativeInput?.click();
  hooks.openUpload = () => uploadInput?.click();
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
