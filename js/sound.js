const STORAGE_KEY = "ce-sound-muted";

/** @type {AudioContext | null} */
let ctx = null;
/** @type {GainNode | null} */
let master = null;
let muted = false;
let unlocked = false;
const hoverLast = new WeakMap();

function readMuted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeMuted(value) {
  try {
    localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  } catch { /* private mode */ }
}

function ensureCtx() {
  if (muted) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.82;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function out() {
  const c = ensureCtx();
  if (!c || !master) return null;
  return { ctx: c, dest: master };
}

function vibrate(pattern) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      if (navigator.userActivation && !navigator.userActivation.isActive) return;
      navigator.vibrate(pattern);
    }
  } catch { /* iOS / desktop */ }
}

function envGain(attack, decay, peak = 1, sustain = 0) {
  const o = out();
  if (!o) return null;
  const { ctx: c, dest } = o;
  const g = c.createGain();
  g.connect(dest);
  const t = c.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(Math.max(sustain, 0.0001), t + attack + decay);
  return g;
}

function tone(freq, type, duration, attack = 0.004, decay = 0.12, gain = 0.35) {
  const o = out();
  if (!o) return;
  const { ctx: c } = o;
  const g = envGain(attack, decay, gain);
  if (!g) return;
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime);
  osc.connect(g);
  osc.start();
  osc.stop(c.currentTime + attack + decay + 0.05);
}

function noiseBurst(duration, filterFreq = 2400, gain = 0.22) {
  const o = out();
  if (!o) return;
  const { ctx: c, dest } = o;
  const len = Math.max(1, Math.floor(c.sampleRate * duration));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const filt = c.createBiquadFilter();
  filt.type = "bandpass";
  filt.frequency.value = filterFreq;
  filt.Q.value = 0.9;
  const g = envGain(0.002, duration, gain);
  if (!g) return;
  src.connect(filt);
  filt.connect(g);
  src.start();
}

function playGlassClink() {
  tone(3520, "sine", 0.14, 0.001, 0.18, 0.12);
  tone(5280, "sine", 0.1, 0.001, 0.14, 0.08);
  noiseBurst(0.04, 6200, 0.05);
  vibrate(8);
}

function playCardFlick() {
  noiseBurst(0.07, 1800, 0.18);
  tone(220, "triangle", 0.05, 0.001, 0.04, 0.06);
  vibrate(4);
}

function playCardTap() {
  playCardFlick();
  vibrate([10, 35, 12]);
}

function playWaxStamp() {
  const o = out();
  if (!o) return;
  const { ctx: c } = o;
  const g = envGain(0.002, 0.45, 0.65);
  if (!g) return;
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(92, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(48, c.currentTime + 0.35);
  osc.connect(g);
  osc.start();
  osc.stop(c.currentTime + 0.55);
  noiseBurst(0.12, 320, 0.14);
  vibrate([35, 75, 40]);
}

function playFoilChime() {
  const freqs = [988, 1318.5, 1661, 2093, 2637];
  freqs.forEach((f, i) => {
    window.setTimeout(() => tone(f, "sine", 0.22, 0.002, 0.28, 0.14 - i * 0.015), i * 38);
  });
  noiseBurst(0.05, 7500, 0.04);
  vibrate([6, 5, 6, 5, 20]);
}

/** Caribbean major-pentatonic steelpan voicing (E4 center) */
function playSteelpanCelebration() {
  const notes = [329.63, 392, 493.88, 587.33, 659.25, 783.99, 987.77];
  notes.forEach((f, i) => {
    window.setTimeout(() => {
      tone(f, "triangle", 0.35, 0.003, 0.32, 0.16);
      tone(f * 2, "sine", 0.25, 0.002, 0.2, 0.05);
    }, i * 72);
  });
  window.setTimeout(() => playPercussion(), notes.length * 72 + 40);
  vibrate([12, 28, 12, 40, 18]);
}

function playPercussion() {
  tone(180, "sine", 0.2, 0.001, 0.16, 0.35);
  noiseBurst(0.04, 900, 0.12);
  vibrate(22);
}

function playFinaleCue() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    playPercussion();
    return;
  }
  playSteelpanCelebration();
}

const api = {
  nav() {
    playGlassClink();
  },
  cardHover(el) {
    if (!el) return;
    const now = performance.now();
    const last = hoverLast.get(el) || 0;
    if (now - last < 120) return;
    hoverLast.set(el, now);
    playCardFlick();
  },
  cardTap() {
    playCardTap();
  },
  waxStamp() {
    playWaxStamp();
  },
  cardReveal(rarity) {
    if (rarity === "ultra" || rarity === "s") playFoilChime();
    else playCardTap();
  },
  finaleStep() {
    playFinaleCue();
  }
};

function syncToggle(button) {
  if (!button) return;
  button.setAttribute("aria-pressed", muted ? "true" : "false");
  button.textContent = muted ? "Muted" : "Sound";
  button.classList.toggle("is-muted", muted);
}

function setMuted(next, button) {
  muted = Boolean(next);
  writeMuted(muted);
  syncToggle(button);
  if (muted && ctx && ctx.state === "running") {
    ctx.suspend().catch(() => {});
  } else if (!muted) {
    ensureCtx();
  }
}

function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  ensureCtx();
}

function onCustomEvent(event) {
  if (muted) return;
  const type = event.type;
  if (type === "ce:wax-stamp") api.waxStamp();
  else if (type === "ce:finale-step") api.finaleStep();
  else if (type === "ce:card-reveal") {
    api.cardReveal(event.detail?.rarity);
  }
}

export function installSound() {
  muted = readMuted();
  const button = document.querySelector("#sound-toggle");
  syncToggle(button);
  button?.addEventListener("click", () => {
    unlockAudio();
    setMuted(!muted, button);
  });

  const gestureUnlock = () => {
    unlockAudio();
    document.removeEventListener("pointerdown", gestureUnlock, true);
    document.removeEventListener("keydown", gestureUnlock, true);
  };
  document.addEventListener("pointerdown", gestureUnlock, true);
  document.addEventListener("keydown", gestureUnlock, true);

  document.addEventListener("ce:wax-stamp", onCustomEvent);
  document.addEventListener("ce:finale-step", onCustomEvent);
  document.addEventListener("ce:card-reveal", onCustomEvent);

  document.addEventListener("click", (event) => {
    const navTab = event.target.closest("nav [data-tab]");
    if (navTab) {
      unlockAudio();
      if (!muted) api.nav();
      return;
    }
    const marketTab = event.target.closest(".market-tab");
    if (marketTab) {
      unlockAudio();
      if (!muted) api.nav();
      return;
    }
    const draftToggle = event.target.closest("[data-draft-toggle]");
    if (draftToggle && !event.target.closest(".inspect-mini")) {
      unlockAudio();
      if (!muted) api.cardTap();
    }
  }, true);

  document.addEventListener("mouseover", (event) => {
    const card = event.target.closest?.(
      ".card-slot, .deck-card, .fan-chip, [data-hand-card], [data-table-card]"
    );
    if (!card) return;
    const from = event.relatedTarget;
    if (from && card.contains(from)) return;
    unlockAudio();
    if (!muted) api.cardHover(card);
  });

  return api;
}

export function notifyCupLead(leaderLine) {
  if (!leaderLine) return;
  document.dispatchEvent(new CustomEvent("ce:finale-step", { detail: { reason: "cup-lead", leader: leaderLine } }));
}