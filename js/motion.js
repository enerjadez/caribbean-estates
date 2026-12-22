const MOTION_URL = "https://cdn.jsdelivr.net/npm/motion@12.43.0/+esm";
const OLA_URL = "https://cdn.jsdelivr.net/npm/ola@1.2.2/+esm";

export const SPRING = { stiffness: 380, damping: 32, mass: 0.9 };

const DIALOG_SKIP = new Set(["gift-dialog", "finale-dialog", "wall-cam"]);
const PRESS_SELECTOR = [
  "button.gold",
  "button.ghost",
  ".spin-btn",
  ".finish-btn",
  ".chip",
  ".vote-card",
  ".pulse-tile",
  ".vault-card",
  ".sheet",
  ".library li",
  ".crest-tilt",
  ".tile",
  ".award-pick"
].join(",");

const shownScores = new Map();
const rollingScores = new Map();
let scoresReady = false;
let motionApi = null;
let olaFactory = null;
let installed = false;
let loadPromise = null;
let moreToken = 0;
const closing = new WeakSet();
const nativeShowModal = HTMLDialogElement.prototype.showModal;
const nativeClose = HTMLDialogElement.prototype.close;

export function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function springTransition() {
  if (motionApi?.spring) {
    return { type: motionApi.spring, ...SPRING };
  }
  return { type: "spring", ...SPRING };
}

function clearMotionStyles(el) {
  if (!el) return;
  el.style.opacity = "";
  el.style.transform = "";
  el.style.translate = "";
  el.style.scale = "";
}

function fallbackAnimate(el, keyframes, duration) {
  if (!el?.animate) {
    const last = keyframes[keyframes.length - 1] || {};
    if (last.opacity != null) el.style.opacity = String(last.opacity);
    if (last.transform != null) el.style.transform = last.transform;
    return Promise.resolve();
  }
  const animation = el.animate(keyframes, {
    duration,
    easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    fill: "forwards"
  });
  return animation.finished.catch(() => {}).then(() => {
    animation.cancel();
  });
}

async function animateEl(el, props, options = {}) {
  if (!el) return;
  if (reducedMotion()) {
    if (props.opacity != null) el.style.opacity = String(Array.isArray(props.opacity) ? props.opacity.at(-1) : props.opacity);
    if (props.scale != null) el.style.scale = String(Array.isArray(props.scale) ? props.scale.at(-1) : props.scale);
    if (props.y != null) el.style.translate = `0 ${Array.isArray(props.y) ? props.y.at(-1) : props.y}px`;
    return;
  }
  if (motionApi?.animate) {
    try {
      const controls = motionApi.animate(el, props, options);
      await controls?.finished;
      return;
    } catch {
      /* fall through to native animation */
    }
  }
  const from = {};
  const to = {};
  if (props.opacity != null) {
    const pair = Array.isArray(props.opacity) ? props.opacity : [getComputedStyle(el).opacity, props.opacity];
    from.opacity = pair[0];
    to.opacity = pair[1];
  }
  const yFrom = Array.isArray(props.y) ? props.y[0] : 0;
  const yTo = Array.isArray(props.y) ? props.y[1] : (props.y ?? 0);
  const sFrom = Array.isArray(props.scale) ? props.scale[0] : 1;
  const sTo = Array.isArray(props.scale) ? props.scale[1] : (props.scale ?? 1);
  from.transform = `translateY(${yFrom}px) scale(${sFrom})`;
  to.transform = `translateY(${yTo}px) scale(${sTo})`;
  await fallbackAnimate(el, [from, to], options.duration ? options.duration * 1000 : 220);
}

function olaFromModule(mod) {
  const candidate = mod?.default ?? mod?.ola ?? mod;
  return typeof candidate === "function" ? candidate : null;
}

function fallbackOla(initial, duration = 520) {
  const state = {
    value: Number(initial) || 0,
    from: Number(initial) || 0,
    to: Number(initial) || 0,
    velocity: 0,
    stamp: performance.now()
  };
  const step = (now) => {
    const dt = Math.min(0.032, Math.max(0.001, (now - state.stamp) / 1000));
    state.stamp = now;
    const force = -SPRING.stiffness * (state.value - state.to) - SPRING.damping * state.velocity;
    state.velocity += (force / SPRING.mass) * dt;
    state.value += state.velocity * dt;
    if (Math.abs(state.to - state.value) < 0.001 && Math.abs(state.velocity) < 0.001) {
      state.value = state.to;
      state.velocity = 0;
    }
  };
  return {
    get value() {
      step(performance.now());
      return state.value;
    },
    set value(next) {
      step(performance.now());
      state.from = state.value;
      state.to = Number(next) || 0;
    },
    duration
  };
}

function makeRoller(initial) {
  if (typeof olaFactory === "function") {
    try {
      const roller = olaFactory(Number(initial) || 0, 520);
      if (roller && typeof roller === "object") return roller;
    } catch {
      /* use the local spring */
    }
  }
  return fallbackOla(initial);
}

function readRoller(roller) {
  if (!roller) return 0;
  if (typeof roller.value === "number") return roller.value;
  if (typeof roller.get === "function") return Number(roller.get("value")) || 0;
  return 0;
}

function writeRoller(roller, next) {
  if (!roller) return;
  if ("value" in roller) roller.value = next;
  else if (typeof roller.set === "function") roller.set({ value: next }, 520);
}

export function formatRoll(value) {
  const rounded = Math.round(Number(value) * 10) / 10;
  if (!Number.isFinite(rounded)) return "0";
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function rollNumber(el, from, to, key = "") {
  if (!el) return;
  if (reducedMotion() || from === to) {
    el.textContent = formatRoll(to);
    if (key) {
      shownScores.set(key, to);
      rollingScores.delete(key);
    }
    return;
  }
  const roller = makeRoller(from);
  writeRoller(roller, to);
  const started = performance.now();
  if (key) rollingScores.set(key, from);
  const tick = (now) => {
    const current = readRoller(roller);
    if (key) rollingScores.set(key, current);
    if (el.isConnected) el.textContent = formatRoll(current);
    if (Math.abs(current - to) > 0.04 && now - started < 1200) {
      requestAnimationFrame(tick);
      return;
    }
    if (el.isConnected) el.textContent = formatRoll(to);
    if (key) {
      shownScores.set(key, to);
      rollingScores.delete(key);
    }
  };
  requestAnimationFrame(tick);
}

export function rememberScores(cup = {}, spice = {}) {
  const keys = [];
  for (const [teamId, value] of Object.entries(cup)) keys.push([`cup-${teamId}`, Number(value) || 0]);
  for (const [teamId, value] of Object.entries(spice)) keys.push([`spice-${teamId}`, Number(value) || 0]);
  if (!scoresReady) {
    for (const [key, value] of keys) shownScores.set(key, value);
    scoresReady = true;
    return;
  }
  for (const [key, value] of keys) {
    if (!shownScores.has(key)) shownScores.set(key, value);
  }
}

export function rollScores(root = document) {
  const nodes = root.querySelectorAll?.("[data-roll]") || [];
  nodes.forEach((node) => {
    const key = node.dataset.roll;
    const next = Number(node.dataset.rollValue);
    if (!key || !Number.isFinite(next)) return;
    const prev = rollingScores.has(key)
      ? rollingScores.get(key)
      : (shownScores.has(key) ? shownScores.get(key) : next);
    if (!scoresReady || Math.abs(prev - next) < 0.001) {
      shownScores.set(key, next);
      rollingScores.delete(key);
      if (node.dataset.rollBlank !== "1") node.textContent = formatRoll(next);
      return;
    }
    node.dataset.rollBlank = "";
    node.textContent = formatRoll(prev);
    rollNumber(node, prev, next, key);
  });
}

function shouldMotionDialog(dialog) {
  if (!(dialog instanceof HTMLDialogElement)) return false;
  if (DIALOG_SKIP.has(dialog.id)) return false;
  return true;
}

function flushClosingDialogs(except) {
  document.querySelectorAll("dialog[data-ce-closing]").forEach((dialog) => {
    if (dialog === except) return;
    delete dialog.dataset.ceClosing;
    closing.delete(dialog);
    if (dialog.open) nativeClose.call(dialog);
    clearMotionStyles(dialog);
  });
}

async function playDialogOpen(dialog) {
  if (!shouldMotionDialog(dialog) || reducedMotion() || !dialog.open) {
    clearMotionStyles(dialog);
    return;
  }
  dialog.style.opacity = "0";
  try {
    await animateEl(dialog, { opacity: [0, 1], y: [12, 0], scale: [0.98, 1] }, springTransition());
  } finally {
    if (dialog.open && !closing.has(dialog)) clearMotionStyles(dialog);
  }
}

async function playDialogClose(dialog, value) {
  closing.add(dialog);
  dialog.dataset.ceClosing = "1";
  try {
    if (!reducedMotion()) {
      await animateEl(dialog, { opacity: [1, 0], y: [0, 10], scale: [1, 0.985] }, springTransition());
    }
  } finally {
    if (dialog.dataset.ceClosing === "1") {
      delete dialog.dataset.ceClosing;
      closing.delete(dialog);
      if (dialog.open) nativeClose.call(dialog, value);
      clearMotionStyles(dialog);
    }
  }
}

function patchDialogs() {
  HTMLDialogElement.prototype.showModal = function showModalMotion(...args) {
    flushClosingDialogs(this);
    const result = nativeShowModal.apply(this, args);
    playDialogOpen(this);
    return result;
  };
  HTMLDialogElement.prototype.close = function closeMotion(value) {
    if (!this.open) return nativeClose.call(this, value);
    if (!shouldMotionDialog(this) || reducedMotion() || this.dataset.ceInstant === "1") {
      delete this.dataset.ceInstant;
      closing.delete(this);
      delete this.dataset.ceClosing;
      const result = nativeClose.call(this, value);
      clearMotionStyles(this);
      return result;
    }
    if (closing.has(this)) return;
    playDialogClose(this, value);
  };
  document.querySelectorAll("dialog").forEach((dialog) => {
    dialog.addEventListener("cancel", (event) => {
      if (!shouldMotionDialog(dialog) || reducedMotion()) return;
      event.preventDefault();
      dialog.close();
    });
  });
}

export function closeDialogInstant(dialog) {
  if (!dialog) return;
  dialog.dataset.ceInstant = "1";
  dialog.close();
}

export async function openMoreSheet(sheet) {
  if (!sheet) return;
  const token = ++moreToken;
  sheet.hidden = false;
  sheet.classList.add("is-motion");
  if (reducedMotion()) {
    clearMotionStyles(sheet);
    return;
  }
  sheet.style.opacity = "0";
  await animateEl(sheet, { opacity: [0, 1], y: [10, 0], scale: [0.97, 1] }, springTransition());
  if (token === moreToken && !sheet.hidden) clearMotionStyles(sheet);
}

export async function closeMoreSheet(sheet) {
  if (!sheet || sheet.hidden) return;
  const token = ++moreToken;
  if (reducedMotion()) {
    sheet.hidden = true;
    clearMotionStyles(sheet);
    return;
  }
  await animateEl(sheet, { opacity: [1, 0], y: [0, 8], scale: [1, 0.98] }, springTransition());
  if (token !== moreToken) return;
  sheet.hidden = true;
  clearMotionStyles(sheet);
}

export async function enterPanel(root) {
  if (!root || reducedMotion()) {
    clearMotionStyles(root);
    return;
  }
  root.style.opacity = "0";
  try {
    await animateEl(root, { opacity: [0, 1], y: [6, 0] }, { duration: 0.18, ease: [0.16, 1, 0.3, 1] });
  } finally {
    clearMotionStyles(root);
  }
}

function bindPress() {
  let current = null;
  const release = () => {
    if (!current) return;
    const el = current;
    current = null;
    if (reducedMotion()) {
      el.style.scale = "";
      return;
    }
    animateEl(el, { scale: 1 }, springTransition()).then(() => {
      if (current !== el) clearMotionStyles(el);
    });
  };
  document.addEventListener("pointerdown", (event) => {
    if (reducedMotion() || event.button) return;
    const target = event.target.closest?.(PRESS_SELECTOR);
    if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") return;
    current = target;
    animateEl(target, { scale: 0.97 }, springTransition());
  }, { passive: true });
  document.addEventListener("pointerup", release, { passive: true });
  document.addEventListener("pointercancel", release, { passive: true });
  document.addEventListener("pointerleave", (event) => {
    if (event.target === current) release();
  }, { passive: true });
}

async function loadLibraries() {
  const motionLoad = import(MOTION_URL).then((mod) => {
    if (typeof mod?.animate === "function") motionApi = { animate: mod.animate, spring: mod.spring };
  }).catch(() => {
    motionApi = null;
  });
  const olaLoad = import(OLA_URL).then((mod) => {
    olaFactory = olaFromModule(mod);
  }).catch(() => {
    olaFactory = null;
  });
  await Promise.all([motionLoad, olaLoad]);
}

export function installMotion() {
  if (installed) return loadPromise;
  installed = true;
  document.documentElement.classList.add("ce-motion");
  patchDialogs();
  bindPress();
  loadPromise = loadLibraries();
  return loadPromise;
}

export function motionReady() {
  return loadPromise || Promise.resolve();
}
