import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { teamById } from "./house.js?v=15";

const WAX_THEMES = {
  jamaica: {
    id: "jamaica",
    name: "Jamaica",
    creature: "Hummingbird",
    crest: "assets/jamaica.jpg",
    waxHex: "#b88212",
    midHex: "#d69c22",
    deepHex: "#4e3104",
    sheenHex: "#f8dc82",
    rimHex: "#e6b73b",
    accentHex: "#e2b43a",
    seed: 1.15
  },
  barbados: {
    id: "barbados",
    name: "Barbados",
    creature: "Flying fish",
    crest: "assets/barbados.jpg",
    waxHex: "#1e5599",
    midHex: "#2e6eb8",
    deepHex: "#0b2244",
    sheenHex: "#7db8f5",
    rimHex: "#4689d6",
    accentHex: "#3d7ec4",
    seed: 2.75
  },
  trinidad: {
    id: "trinidad",
    name: "Trinidad",
    creature: "Scarlet ibis",
    crest: "assets/trinidad.jpg",
    waxHex: "#9e2521",
    midHex: "#c23b35",
    deepHex: "#420b0a",
    sheenHex: "#f0857a",
    rimHex: "#d9544e",
    accentHex: "#d4534c",
    seed: 4.35
  },
  bahamas: {
    id: "bahamas",
    name: "Bahamas",
    creature: "Conch",
    crest: "assets/bahamas.jpg",
    waxHex: "#0f7168",
    midHex: "#198c82",
    deepHex: "#052d29",
    sheenHex: "#66dbd0",
    rimHex: "#28ada2",
    accentHex: "#1f9a90",
    seed: 5.95
  },
  estate: {
    id: "estate",
    name: "Caribbean Estates",
    creature: "Estate Seal",
    crest: "",
    waxHex: "#b88212",
    midHex: "#d69c22",
    deepHex: "#4e3104",
    sheenHex: "#f8dc82",
    rimHex: "#e6b73b",
    accentHex: "#e2b43a",
    seed: 0.45
  }
};

let svgUid = 0;
let webglSupported = null;
const crestReliefCache = new Map();
const bakedDataUrlCache = new Map();
const activeHandles = new Set();

// Single shared transient offscreen baker — respects mobile WebGL context limits
let baker = null;
let bakerIdleTimer = 0;
let bakeQueue = Promise.resolve();

export function canWaxWebGL() {
  if (webglSupported != null) return webglSupported;
  try {
    const probe = document.createElement("canvas");
    webglSupported = Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    webglSupported = false;
  }
  return webglSupported;
}

export function waxTheme(teamId) {
  return WAX_THEMES[teamId] || WAX_THEMES.estate;
}

export function emitWaxStamp(teamId, source = "seal") {
  const theme = waxTheme(teamId);
  const team = teamById(teamId);
  const detail = {
    teamId: theme.id,
    teamName: team?.name || theme.name,
    colour: theme.accentHex,
    source,
    at: Date.now()
  };
  window.dispatchEvent(new CustomEvent("ce:wax-stamp", { detail }));
  document.dispatchEvent(new CustomEvent("ce:wax-stamp", { detail }));
}

// Shared organic poured-wax silhouette harmonic profile (used by both SVG and 3D mesh)
function waxRadius(theta, seed) {
  return (
    1.0
    + 0.052 * Math.sin(3 * theta + seed)
    + 0.036 * Math.cos(5 * theta - seed * 1.6)
    + 0.022 * Math.sin(8 * theta + seed * 0.9)
    + 0.012 * Math.cos(13 * theta + seed * 2.2)
  );
}

function organicWaxPath(cx, cy, baseR, seed, steps = 72) {
  const pts = [];
  for (let i = 0; i < steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    const r = baseR * waxRadius(theta, seed);
    pts.push([cx + Math.cos(theta) * r, cy + Math.sin(theta) * r]);
  }
  let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < steps; i += 1) {
    const curr = pts[i];
    const next = pts[(i + 1) % steps];
    const mx = ((curr[0] + next[0]) * 0.5).toFixed(2);
    const my = ((curr[1] + next[1]) * 0.5).toFixed(2);
    d += ` Q ${curr[0].toFixed(2)} ${curr[1].toFixed(2)} ${mx} ${my}`;
  }
  return `${d} Z`;
}

function svgEmblemPath(teamId) {
  if (teamId === "jamaica") {
    // Stylized embossed hummingbird silhouette
    return `
      <path d="M56 61c-5 4-11 9-17 16 6-1 11-3 16-7l2 6c2-5 5-9 10-13 5-5 8-9 9-14 4-2 9-2 15-2-6-2-10-3-14-3-2-4-6-5-10-3-3 1-5 3-7 6-5-8-13-14-23-18 4 8 8 15 15 20-8-4-15-7-22-8 6 7 13 13 21 15l5 5z" />
      <circle cx="71" cy="48" r="1.4" opacity="0.55" />
    `;
  }
  if (teamId === "barbados") {
    // Stylized leaping flying fish over wave crest
    return `
      <path d="M38 72c10-2 19-8 26-17 5-6 9-11 16-14-3 7-7 13-12 18 7 1 13 4 17 9-8-2-15-2-22 0-5 5-12 9-19 11l3-6-9-1z" />
      <path d="M53 53c-7-4-15-5-22-3 6 4 12 7 18 8z" opacity="0.92" />
      <path d="M36 77c10-4 20-4 29 0 7 3 13 3 19 0" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" opacity="0.72" />
    `;
  }
  if (teamId === "trinidad") {
    // Stylized spreading scarlet ibis silhouette
    return `
      <path d="M59 54c-4-9-12-16-23-19 5 8 11 14 17 19-5 1-8 4-9 8-4 1-7 5-8 10 2-4 5-6 8-6 1 5 5 9 10 10v8h3v-8c4-1 7-4 9-8 7-6 13-13 17-23-11 2-19 6-24 9z" />
      <path d="M40 78h40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity="0.6" />
    `;
  }
  if (teamId === "bahamas") {
    // Stylized spiral queen conch shell
    return `
      <path d="M39 71c2-11 9-19 19-24 3-5 6-8 10-10-1 4 0 7 3 8 4 0 7 2 10 5-3 2-4 5-2 8 3 3 3 6 1 10-6 4-14 6-24 6-7 0-13-1-17-3z" />
      <path d="M58 56c-5 0-8 3-8 7s3 6 7 6 6-3 6-6c0-2-2-4-4-4s-3 1-3 3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" opacity="0.72" />
    `;
  }
  // Caribbean Estates fallback monogram
  return `
    <text x="60" y="68" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="30" font-weight="650" letter-spacing="-1">CE</text>
  `;
}

export function waxSealSvg(teamId, options = {}) {
  const theme = waxTheme(teamId);
  const uid = `wx${(svgUid += 1)}`;
  const label = options.label || `${theme.name} wax seal`;
  const decorative = options.decorative !== false;
  const outer = organicWaxPath(60, 60, 50, theme.seed, 64);
  const rimHighlight = organicWaxPath(59, 58.5, 45.5, theme.seed, 56);
  return `
    <svg class="wax-svg" viewBox="0 0 120 120" width="120" height="120" ${decorative ? 'aria-hidden="true"' : `role="img" aria-label="${label.replace(/"/g, "&quot;")}"`}>
      <defs>
        <radialGradient id="${uid}-base" cx="34%" cy="28%" r="72%">
          <stop offset="0%" stop-color="${theme.sheenHex}" />
          <stop offset="28%" stop-color="${theme.midHex}" />
          <stop offset="72%" stop-color="${theme.waxHex}" />
          <stop offset="100%" stop-color="${theme.deepHex}" />
        </radialGradient>
        <radialGradient id="${uid}-well" cx="62%" cy="66%" r="68%">
          <stop offset="0%" stop-color="${theme.midHex}" />
          <stop offset="68%" stop-color="${theme.waxHex}" />
          <stop offset="100%" stop-color="${theme.deepHex}" />
        </radialGradient>
        <linearGradient id="${uid}-rim" x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stop-color="${theme.sheenHex}" stop-opacity="0.8" />
          <stop offset="45%" stop-color="${theme.rimHex}" stop-opacity="0.18" />
          <stop offset="100%" stop-color="${theme.deepHex}" stop-opacity="0.72" />
        </linearGradient>
      </defs>
      <path d="${outer}" fill="${theme.deepHex}" transform="translate(0 3)" opacity="0.48" />
      <path d="${outer}" fill="url(#${uid}-base)" stroke="${theme.deepHex}" stroke-opacity="0.55" stroke-width="1.4" />
      <path d="${rimHighlight}" fill="none" stroke="url(#${uid}-rim)" stroke-width="4.2" opacity="0.82" />
      <circle cx="60" cy="60" r="35" fill="url(#${uid}-well)" stroke="${theme.deepHex}" stroke-opacity="0.62" stroke-width="2.2" />
      <circle cx="60" cy="60" r="31.5" fill="none" stroke="${theme.sheenHex}" stroke-opacity="0.42" stroke-width="1.2" stroke-dasharray="2.4 2.4" />
      <g fill="${theme.deepHex}" color="${theme.deepHex}" transform="translate(1 1.6)" opacity="0.42">
        ${svgEmblemPath(theme.id)}
      </g>
      <g fill="${theme.sheenHex}" color="${theme.sheenHex}" opacity="0.9">
        ${svgEmblemPath(theme.id)}
      </g>
      <path d="M28 42 A36 36 0 0 1 68 23" fill="none" stroke="#ffffff" stroke-opacity="0.34" stroke-width="2.8" stroke-linecap="round" />
    </svg>`;
}

export function waxSealHtml(teamId, options = {}) {
  const theme = waxTheme(teamId);
  const mode = options.mode || "baked";
  const size = options.size || "";
  const interactive = options.interactive !== false && mode !== "svg";
  const stamp = Boolean(options.stamp);
  const tapStamp = Boolean(options.tapStamp);
  const source = options.source || "ui";
  const extraClass = options.className ? ` ${options.className}` : "";
  const sizeAttr = size ? ` style="--wax-size:${size};--wax-c:${theme.accentHex}"` : ` style="--wax-c:${theme.accentHex}"`;
  return `
    <span class="wax-seal is-${mode}${interactive ? " is-interactive" : ""}${extraClass}" data-wax-seal="${theme.id}" data-wax-mode="${mode}"${interactive ? ' data-wax-interactive="true"' : ""}${stamp ? ' data-wax-stamp="true"' : ""}${tapStamp ? ' data-wax-tap-stamp="true"' : ""} data-wax-source="${source}"${sizeAttr}>
      ${waxSealSvg(theme.id, { decorative: options.decorative !== false, label: options.label })}
      ${interactive ? '<span class="wax-glint" aria-hidden="true"></span>' : ""}
    </span>`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(src));
    img.src = src;
  });
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function loadCrestRelief(teamId) {
  const theme = waxTheme(teamId);
  if (crestReliefCache.has(theme.id)) return crestReliefCache.get(theme.id);

  const job = (async () => {
    let img = null;
    if (theme.crest) {
      try {
        img = await loadImage(theme.crest);
      } catch {
        img = null;
      }
    }

    const size = 512;
    const hGrid = 128;

    // 1. Sample centered crest into working buffer (cropped 1.18x so the painted animal fills the wax basin)
    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = size;
    srcCanvas.height = size;
    const sctx = srcCanvas.getContext("2d", { willReadFrequently: true });
    sctx.fillStyle = "#181818";
    sctx.fillRect(0, 0, size, size);

    if (img) {
      const crop = size * 1.18;
      const offset = (size - crop) * 0.5;
      sctx.drawImage(img, offset, offset, crop, crop);
    } else {
      // Estate monogram relief fallback
      sctx.fillStyle = "#222";
      sctx.fillRect(0, 0, size, size);
      sctx.fillStyle = "#ffffff";
      sctx.textAlign = "center";
      sctx.textBaseline = "middle";
      sctx.font = "650 180px Fraunces, Georgia, serif";
      sctx.fillText("CE", size / 2, size / 2 + 8);
    }

    const srcData = sctx.getImageData(0, 0, size, size).data;

    // Compute luminance + saturation prominence for clean animal relief extraction
    const luma = new Float32Array(size * size);
    let minL = 1;
    let maxL = 0;
    const half = size * 0.5;
    for (let y = 0; y < size; y += 1) {
      const dy = (y - half) / half;
      for (let x = 0; x < size; x += 1) {
        const dx = (x - half) / half;
        const r = Math.hypot(dx, dy);
        const idx = y * size + x;
        const o = idx * 4;
        const R = srcData[o] / 255;
        const G = srcData[o + 1] / 255;
        const B = srcData[o + 2] / 255;
        const lum = 0.299 * R + 0.587 * G + 0.114 * B;
        const sat = Math.max(R, G, B) - Math.min(R, G, B);
        // Emphasize vivid painted creature & bright highlights over dark ocean/sky backdrop
        const score = lum * 0.72 + sat * 0.42;
        luma[idx] = score;
        if (r < 0.62) {
          if (score < minL) minL = score;
          if (score > maxL) maxL = score;
        }
      }
    }
    const span = Math.max(0.18, maxL - minL);

    // 2. Build albedo, bump, and roughness canvases
    const albedoCanvas = document.createElement("canvas");
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const actx = albedoCanvas.getContext("2d");
    const albedoImg = actx.createImageData(size, size);

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext("2d");
    const bumpImg = bctx.createImageData(size, size);

    const roughCanvas = document.createElement("canvas");
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rctx = roughCanvas.getContext("2d");
    const roughImg = rctx.createImageData(size, size);

    const [waxR, waxG, waxB] = hexToRgb(theme.waxHex);
    const [midR, midG, midB] = hexToRgb(theme.midHex);
    const [deepR, deepG, deepB] = hexToRgb(theme.deepHex);
    const [sheenR, sheenG, sheenB] = hexToRgb(theme.sheenHex);

    for (let y = 0; y < size; y += 1) {
      const dy = (y - half) / half;
      for (let x = 0; x < size; x += 1) {
        const dx = (x - half) / half;
        const r = Math.hypot(dx, dy);
        const theta = Math.atan2(dy, dx);
        const idx = y * size + x;
        const o = idx * 4;

        // Normalize relief height inside the stamped inner medallion (r < 0.63)
        const rawNorm = Math.max(0, Math.min(1, (luma[idx] - minL) / span));
        const reliefContrast = Math.pow(rawNorm, 0.85);
        const innerMask = Math.max(0, Math.min(1, (0.64 - r) / 0.055));

        // Double beaded coin ring around the stamped basin perimeter (r ≈ 0.655 & 0.69)
        const beadWave = 0.5 + 0.5 * Math.cos(theta * 54);
        const beadRing = Math.exp(-Math.pow((r - 0.655) / 0.014, 2)) * (0.45 + 0.55 * beadWave);
        const outerFillet = Math.exp(-Math.pow((r - 0.692) / 0.012, 2)) * 0.72;
        const crease = Math.exp(-Math.pow((r - 0.715) / 0.018, 2));

        // Subtle organic molten wax micro-ripple on the rolled outer lip
        const moltenNoise =
          0.5
          + 0.24 * Math.sin(dx * 16 + dy * 11 + theme.seed)
          + 0.16 * Math.cos(dx * 27 - dy * 23 - theme.seed);

        let bumpVal = 0.42;
        let roughVal = 0.22;
        let outR = waxR;
        let outG = waxG;
        let outB = waxB;

        if (r < 0.71) {
          const crestH = reliefContrast * innerMask;
          const totalH = Math.min(1, crestH * 0.78 + beadRing * 0.65 + outerFillet * 0.55);
          bumpVal = 0.16 + totalH * 0.84;

          // Wax shading: recessed valleys deepen, embossed creature ridges catch luminous wax tint
          const shade = 0.62 + totalH * 0.56;
          const waxToneR = deepR * (1 - totalH) * 0.42 + midR * shade * 0.74 + sheenR * Math.pow(totalH, 1.8) * 0.36;
          const waxToneG = deepG * (1 - totalH) * 0.42 + midG * shade * 0.74 + sheenG * Math.pow(totalH, 1.8) * 0.36;
          const waxToneB = deepB * (1 - totalH) * 0.42 + midB * shade * 0.74 + sheenB * Math.pow(totalH, 1.8) * 0.36;

          // Blend 34% subtle painted crest nuance inside the stamped well so the house animal reads crisply
          const paintMix = 0.34 * innerMask;
          outR = waxToneR * (1 - paintMix) + srcData[o] * paintMix;
          outG = waxToneG * (1 - paintMix) + srcData[o + 1] * paintMix;
          outB = waxToneB * (1 - paintMix) + srcData[o + 2] * paintMix;

          // Raised ridges are satin-glossy; stamped basin valleys slightly more matte
          roughVal = 0.40 - totalH * 0.17;
        } else {
          // Rolled translucent outer wax rim
          const lipPeak = Math.exp(-Math.pow((r - 0.84) / 0.13, 2));
          const translucency = Math.max(0, Math.min(1, (r - 0.74) / 0.24));
          bumpVal = 0.48 + moltenNoise * 0.22 - crease * 0.36;
          outR = waxR * (0.86 + lipPeak * 0.22) + sheenR * translucency * 0.18 - crease * deepR * 0.28;
          outG = waxG * (0.86 + lipPeak * 0.22) + sheenG * translucency * 0.18 - crease * deepG * 0.28;
          outB = waxB * (0.86 + lipPeak * 0.22) + sheenB * translucency * 0.18 - crease * deepB * 0.28;
          roughVal = 0.17 + crease * 0.22 + moltenNoise * 0.05;
        }

        albedoImg.data[o] = Math.max(0, Math.min(255, Math.round(outR)));
        albedoImg.data[o + 1] = Math.max(0, Math.min(255, Math.round(outG)));
        albedoImg.data[o + 2] = Math.max(0, Math.min(255, Math.round(outB)));
        albedoImg.data[o + 3] = 255;

        const bByte = Math.max(0, Math.min(255, Math.round(bumpVal * 255)));
        bumpImg.data[o] = bByte;
        bumpImg.data[o + 1] = bByte;
        bumpImg.data[o + 2] = bByte;
        bumpImg.data[o + 3] = 255;

        const rByte = Math.max(24, Math.min(230, Math.round(roughVal * 255)));
        roughImg.data[o] = rByte;
        roughImg.data[o + 1] = rByte;
        roughImg.data[o + 2] = rByte;
        roughImg.data[o + 3] = 255;
      }
    }

    actx.putImageData(albedoImg, 0, 0);
    bctx.putImageData(bumpImg, 0, 0);
    rctx.putImageData(roughImg, 0, 0);

    // Downsample heightmap for smooth 3D vertex displacement on the inner seal disc
    const heightField = new Float32Array(hGrid * hGrid);
    const step = size / hGrid;
    for (let gy = 0; gy < hGrid; gy += 1) {
      for (let gx = 0; gx < hGrid; gx += 1) {
        const sx = Math.min(size - 1, Math.floor((gx + 0.5) * step));
        const sy = Math.min(size - 1, Math.floor((gy + 0.5) * step));
        const b = bumpImg.data[(sy * size + sx) * 4] / 255;
        heightField[gy * hGrid + gx] = b;
      }
    }

    return {
      albedoCanvas,
      bumpCanvas,
      roughCanvas,
      heightField,
      heightSize: hGrid
    };
  })();

  crestReliefCache.set(theme.id, job);
  return job;
}

function sampleHeight(field, size, u, v) {
  const fx = Math.max(0, Math.min(size - 1, u * (size - 1)));
  const fy = Math.max(0, Math.min(size - 1, (1 - v) * (size - 1)));
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(size - 1, x0 + 1);
  const y1 = Math.min(size - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const a = field[y0 * size + x0] * (1 - tx) + field[y0 * size + x1] * tx;
  const b = field[y1 * size + x0] * (1 - tx) + field[y1 * size + x1] * tx;
  return a * (1 - ty) + b * ty;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Sculpted watertight polar wax seal geometry with organic rolled rim & embossed relief basin
function buildWaxSealGeometry(theme, relief) {
  const radialSegs = 40;
  const angularSegs = 128;
  const ringVerts = angularSegs + 1;
  const totalVerts = (radialSegs + 1) * ringVerts;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = [];

  for (let ri = 0; ri <= radialSegs; ri += 1) {
    // ri = 0..34 covers top from center to outer rim; 35..40 curls gently underneath for edge thickness
    const isUnder = ri > 34;
    const tTop = Math.min(1, ri / 34);
    const tUnder = isUnder ? (ri - 34) / (radialSegs - 34) : 0;

    for (let ai = 0; ai <= angularSegs; ai += 1) {
      const theta = (ai / angularSegs) * Math.PI * 2;
      const outerR = waxRadius(theta, theme.seed);
      let rNorm = tTop;
      let worldR;
      let z;

      if (!isUnder) {
        // Inner stamped die is strictly circular (r <= 0.70); outer wax puddle flows organically to outerR
        const organicBlend = smoothstep(0.68, 0.92, tTop);
        worldR = tTop * (1.0 * (1 - organicBlend) + outerR * organicBlend);

        const uvX = 0.5 + Math.cos(theta) * worldR * 0.45;
        const uvY = 0.5 + Math.sin(theta) * worldR * 0.45;

        if (tTop <= 0.69) {
          // Stamped recessed medallion + vertex-embossed house crest relief
          const h = sampleHeight(relief.heightField, relief.heightSize, uvX, uvY);
          const edgeMask = smoothstep(0.69, 0.62, tTop);
          z = 0.085 + h * 0.056 * edgeMask;
          // Crisp inner bead ring around stamped well
          const bead = Math.exp(-Math.pow((tTop - 0.655) / 0.016, 2));
          z += bead * (0.018 + 0.008 * Math.cos(theta * 54));
        } else if (tTop <= 0.75) {
          // Steep stamped wall rising into the rolled molten wax lip
          const wall = smoothstep(0.69, 0.75, tTop);
          z = 0.085 + wall * 0.118;
        } else {
          // Plump rolled organic wax rim with subtle poured lobe thickness variation
          const lipU = (tTop - 0.75) / 0.25; // 0 -> 1
          const dome = Math.sin(lipU * Math.PI * 0.88 + 0.22);
          const lobe = 1 + 0.11 * Math.sin(4 * theta + theme.seed) + 0.06 * Math.cos(7 * theta - theme.seed);
          z = 0.035 + dome * 0.185 * lobe;
        }
      } else {
        // Rounded bottom bevel curling underneath the wax puddle
        const curlAngle = tUnder * Math.PI * 0.55;
        worldR = outerR * (1 - 0.06 * (1 - Math.cos(curlAngle))) - tUnder * 0.12;
        z = 0.035 * Math.cos(curlAngle) - 0.045 * Math.sin(curlAngle);
      }

      const x = Math.cos(theta) * worldR;
      const y = Math.sin(theta) * worldR;
      const vIdx = ri * ringVerts + ai;
      positions[vIdx * 3] = x;
      positions[vIdx * 3 + 1] = y;
      positions[vIdx * 3 + 2] = z;

      // Planar UVs aligned to crest canvas (1.0 maps near rim)
      uvs[vIdx * 2] = 0.5 + x * 0.45;
      uvs[vIdx * 2 + 1] = 0.5 + y * 0.45;
    }
  }

  for (let ri = 0; ri < radialSegs; ri += 1) {
    for (let ai = 0; ai < angularSegs; ai += 1) {
      const a = ri * ringVerts + ai;
      const b = a + 1;
      const c = (ri + 1) * ringVerts + ai;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function applyWaxStudio(renderer, scene) {
  const room = new THREE.Scene();
  const box = new THREE.BoxGeometry(16, 16, 16);
  const mats = [
    0xffeec8, // +X warm lantern
    0x7ea5cc, // -X cool sea twilight
    0xfff7e2, // +Y overhead softbox
    0x100c08, // -Y dark desk
    0xffe8b8, // +Z warm front bounce
    0x1c2b24  // -Z deep emerald back
  ].map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
  room.add(new THREE.Mesh(box, mats));

  const stripGeo = new THREE.PlaneGeometry(2.4, 9);
  const warmMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6, side: THREE.DoubleSide });
  const coolMat = new THREE.MeshBasicMaterial({ color: 0xd4ebff, side: THREE.DoubleSide });
  const s1 = new THREE.Mesh(stripGeo, warmMat);
  s1.position.set(-4.6, 3.6, 4.4);
  s1.lookAt(0, 0, 0);
  const s2 = new THREE.Mesh(stripGeo, coolMat);
  s2.position.set(4.8, -1.8, 3.8);
  s2.lookAt(0, 0, 0);
  room.add(s1, s2);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(room, 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
  box.dispose();
  stripGeo.dispose();
  mats.forEach((m) => m.dispose());
  warmMat.dispose();
  coolMat.dispose();
  return envTex;
}

function buildWaxSceneObjects(theme, relief) {
  const geo = buildWaxSealGeometry(theme, relief);
  const albedoTex = new THREE.CanvasTexture(relief.albedoCanvas);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = 4;

  const bumpTex = new THREE.CanvasTexture(relief.bumpCanvas);
  bumpTex.anisotropy = 4;

  const roughTex = new THREE.CanvasTexture(relief.roughCanvas);
  roughTex.anisotropy = 4;

  const mat = new THREE.MeshPhysicalMaterial({
    map: albedoTex,
    bumpMap: bumpTex,
    bumpScale: 0.044,
    roughnessMap: roughTex,
    roughness: 1.0,
    metalness: 0.04,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
    sheen: 0.42,
    sheenRoughness: 0.46,
    sheenColor: new THREE.Color(theme.sheenHex),
    ior: 1.52,
    specularIntensity: 0.92,
    envMapIntensity: 0.95,
    emissive: new THREE.Color(theme.deepHex),
    emissiveIntensity: 0.08
  });

  const mesh = new THREE.Mesh(geo, mat);

  // Subtle subsurface back-glow disc right behind the rolled rim for warm wax translucency
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gctx = glowCanvas.getContext("2d");
  const grad = gctx.createRadialGradient(64, 64, 28, 64, 64, 62);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(0.68, theme.rimHex);
  grad.addColorStop(0.92, "rgba(0,0,0,0)");
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glowGeo = new THREE.PlaneGeometry(2.38, 2.38);
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.position.z = -0.06;

  const group = new THREE.Group();
  group.add(glow, mesh);

  const dispose = () => {
    geo.dispose();
    albedoTex.dispose();
    bumpTex.dispose();
    roughTex.dispose();
    mat.dispose();
    glowGeo.dispose();
    glowTex.dispose();
    glowMat.dispose();
  };

  return { group, mesh, dispose };
}

function addWaxLights(scene, theme) {
  scene.add(new THREE.AmbientLight(0xfff4df, 0.24));

  const key = new THREE.DirectionalLight(0xfff5db, 2.25);
  key.position.set(-2.2, 3.2, 4.0);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x9bc0e6, 0.85);
  fill.position.set(3.2, -1.8, 2.6);
  scene.add(fill);

  // Warm translucent rim light grazing the rolled molten wax lip
  const rim = new THREE.PointLight(new THREE.Color(theme.sheenHex), 2.5, 10);
  rim.position.set(1.5, 2.1, -1.4);
  scene.add(rim);

  const specularGlint = new THREE.PointLight(0xfff8e8, 2.1, 10);
  specularGlint.position.set(-1.8, 1.6, 3.4);
  scene.add(specularGlint);

  return { key, fill, rim, specularGlint };
}

function disposeBaker() {
  window.clearTimeout(bakerIdleTimer);
  bakerIdleTimer = 0;
  if (!baker) return;
  baker.envTex?.dispose?.();
  baker.renderer.dispose();
  baker = null;
}

function ensureBaker(size) {
  if (baker && baker.size === size) return baker;
  disposeBaker();
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "default"
  });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;

  const scene = new THREE.Scene();
  const envTex = applyWaxStudio(renderer, scene);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  camera.position.set(0, -0.06, 4.95);
  camera.lookAt(0, 0, 0);

  baker = { renderer, scene, camera, envTex, size };
  return baker;
}

// Bake a single house's sculpted 3D Three.js wax seal into a cached PNG dataURL
export function renderWaxDataUrl(teamId, size = 384) {
  const theme = waxTheme(teamId);
  const cacheKey = `${theme.id}:${size}`;
  if (bakedDataUrlCache.has(cacheKey)) return bakedDataUrlCache.get(cacheKey);
  if (!canWaxWebGL()) return Promise.resolve(null);

  const job = bakeQueue.then(async () => {
    try {
      const relief = await loadCrestRelief(theme.id);
      const b = ensureBaker(size);
      // Clear any previous temporary lights/meshes while keeping environment
      while (b.scene.children.length) b.scene.remove(b.scene.children[0]);

      addWaxLights(b.scene, theme);
      const sealObj = buildWaxSceneObjects(theme, relief);
      // Slight architectural gallery angle so the rolled rim & embossed crest catch clearcoat highlights
      sealObj.group.rotation.x = -0.14;
      sealObj.group.rotation.y = 0.12;
      b.scene.add(sealObj.group);

      b.renderer.render(b.scene, b.camera);
      const url = b.renderer.domElement.toDataURL("image/png");

      b.scene.remove(sealObj.group);
      sealObj.dispose();

      // Dispose the transient offscreen WebGL context after idle so 0 extra contexts linger on mobile
      window.clearTimeout(bakerIdleTimer);
      bakerIdleTimer = window.setTimeout(disposeBaker, 1600);
      return url;
    } catch {
      return null;
    }
  });

  bakeQueue = job.catch(() => null);
  bakedDataUrlCache.set(cacheKey, job);
  return job;
}

function attachInteractiveTilt(el, teamId, options = {}) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;
  const onMove = (event) => {
    if (reduce) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.max(-0.5, Math.min(0.5, (event.clientX - rect.left) / rect.width - 0.5));
    const py = Math.max(-0.5, Math.min(0.5, (event.clientY - rect.top) / rect.height - 0.5));
    el.style.setProperty("--wax-rx", `${(-py * 20).toFixed(2)}deg`);
    el.style.setProperty("--wax-ry", `${(px * 22).toFixed(2)}deg`);
    el.style.setProperty("--wax-gx", `${((px + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--wax-gy", `${((py + 0.5) * 100).toFixed(1)}%`);
  };
  const onLeave = () => {
    el.style.removeProperty("--wax-rx");
    el.style.removeProperty("--wax-ry");
    el.style.removeProperty("--wax-gx");
    el.style.removeProperty("--wax-gy");
  };
  const onDown = () => {
    if (!options.stampOnTap) return;
    el.classList.remove("is-stamping");
    void el.offsetWidth;
    el.classList.add("is-stamping");
    emitWaxStamp(teamId, options.source || "seal-tap");
  };

  if (fine && !reduce) {
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
  }
  if (options.stampOnTap) {
    el.addEventListener("pointerdown", onDown);
  }

  return () => {
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerleave", onLeave);
    el.removeEventListener("pointerdown", onDown);
  };
}

function mountLiveWaxSeal(container, teamId, options = {}) {
  const theme = waxTheme(teamId);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let disposed = false;
  let frame = 0;
  let renderer = null;
  let envTex = null;
  let sealObj = null;
  let watch = null;
  let onVis = null;
  let cleanupPointer = null;

  // Render crisp SVG immediately so there is zero flash before WebGL initializes
  if (!container.querySelector(".wax-svg")) {
    container.innerHTML = `${waxSealSvg(theme.id, { decorative: options.decorative !== false, label: options.label })}`;
  }
  container.classList.add("wax-seal", "is-live");
  container.style.setProperty("--wax-c", theme.accentHex);

  let stampProgress = options.stamp && !reduce ? 0 : 1;
  let stampStart = performance.now();
  let stampDispatched = false;

  const triggerStamp = (source = options.source || "live") => {
    if (reduce) {
      emitWaxStamp(theme.id, source);
      return;
    }
    stampProgress = 0;
    stampStart = performance.now();
    stampDispatched = false;
    container.classList.remove("is-stamping");
    void container.offsetWidth;
    container.classList.add("is-stamping");
  };

  if (!canWaxWebGL()) {
    if (options.stamp) triggerStamp(options.source || "finale");
    const fallbackHandle = {
      el: container,
      stamp: triggerStamp,
      dispose() {
        disposed = true;
        activeHandles.delete(fallbackHandle);
      }
    };
    activeHandles.add(fallbackHandle);
    return fallbackHandle;
  }

  const canvas = document.createElement("canvas");
  canvas.className = "wax-gl-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.append(canvas);

  let targetRx = -0.1;
  let targetRy = 0.1;
  let currentRx = -0.1;
  let currentRy = 0.1;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetRy = Math.max(-0.72, Math.min(0.72, targetRy + dx * 0.011));
      targetRx = Math.max(-0.62, Math.min(0.62, targetRx + dy * 0.011));
      return;
    }
    if (e.pointerType === "mouse") {
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      targetRy = px * 0.52;
      targetRx = py * 0.44;
    }
  };
  const onUp = () => {
    dragging = false;
  };
  const onLeave = () => {
    if (!dragging) {
      targetRx = -0.08;
      targetRy = 0.08;
    }
  };

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove, { passive: true });
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", onLeave);
  cleanupPointer = () => {
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerup", onUp);
    canvas.removeEventListener("pointercancel", onUp);
    canvas.removeEventListener("pointerleave", onLeave);
  };

  loadCrestRelief(theme.id).then((relief) => {
    if (disposed || !container.isConnected) return;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });
    } catch {
      canvas.remove();
      return;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;

    const scene = new THREE.Scene();
    envTex = applyWaxStudio(renderer, scene);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    camera.position.set(0, -0.04, 4.95);
    camera.lookAt(0, 0, 0);

    const lights = addWaxLights(scene, theme);
    sealObj = buildWaxSceneObjects(theme, relief);
    scene.add(sealObj.group);

    const fit = () => {
      if (!renderer || disposed) return;
      const w = Math.max(48, container.clientWidth || 120);
      const h = Math.max(48, container.clientHeight || 120);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    fit();
    watch = new ResizeObserver(fit);
    watch.observe(container);

    // Hide SVG once WebGL frame is painted
    container.classList.add("has-gl");
    if (options.stamp) triggerStamp(options.source || "finale");

    let lastNow = 0;
    let elapsed = 0;
    let paused = document.hidden;

    const tick = (now) => {
      if (disposed || paused || !renderer) return;
      frame = requestAnimationFrame(tick);
      const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001)) : 0.016;
      lastNow = now;
      elapsed += dt;

      // Damped wax stamp drop-and-press entrance
      let scale = 1;
      let zShift = 0;
      let spinZ = 0;
      if (stampProgress < 1) {
        const st = Math.min(1, (now - stampStart) / 620);
        stampProgress = st;
        if (st < 0.42) {
          const k = st / 0.42;
          const easeIn = k * k * k;
          scale = 1.46 - easeIn * 0.52;
          zShift = (1 - easeIn) * 1.15;
          spinZ = (1 - easeIn) * -0.24;
        } else {
          if (!stampDispatched) {
            stampDispatched = true;
            emitWaxStamp(theme.id, options.source || "finale");
          }
          const k = (st - 0.42) / 0.58;
          // Damped elastic settle after wax press impact
          const bounce = Math.sin(k * Math.PI * 2.2) * Math.exp(-4.2 * k) * 0.065;
          scale = 0.94 + k * 0.06 + bounce;
          zShift = -Math.sin(k * Math.PI) * 0.08 * (1 - k);
          spinZ = 0;
        }
      }

      const idleRx = reduce ? -0.08 : Math.sin(elapsed * 0.7) * 0.09 - 0.06;
      const idleRy = reduce ? 0.08 : Math.cos(elapsed * 0.55) * 0.14;
      const wantRx = dragging ? targetRx : targetRx * 0.7 + idleRx;
      const wantRy = dragging ? targetRy : targetRy * 0.7 + idleRy;
      const kLerp = 1 - Math.exp(-9 * dt);
      currentRx += (wantRx - currentRx) * kLerp;
      currentRy += (wantRy - currentRy) * kLerp;

      sealObj.group.rotation.x = currentRx;
      sealObj.group.rotation.y = currentRy;
      sealObj.group.rotation.z = spinZ;
      sealObj.group.scale.setScalar(scale);
      sealObj.group.position.z = zShift;

      // Gentle moving specular glint light across the clearcoat wax surface
      if (!reduce) {
        lights.specularGlint.position.x = Math.cos(elapsed * 0.85) * 2.4;
        lights.specularGlint.position.y = 1.2 + Math.sin(elapsed * 0.65) * 1.1;
      }

      renderer.render(scene, camera);
    };

    onVis = () => {
      paused = document.hidden;
      if (!paused && !disposed) {
        lastNow = 0;
        frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    if (!paused) frame = requestAnimationFrame(tick);
  });

  const handle = {
    el: container,
    stamp: triggerStamp,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      if (onVis) document.removeEventListener("visibilitychange", onVis);
      watch?.disconnect();
      cleanupPointer?.();
      sealObj?.dispose();
      envTex?.dispose();
      renderer?.dispose();
      canvas.remove();
      container.classList.remove("has-gl");
      activeHandles.delete(handle);
    }
  };

  activeHandles.add(handle);
  return handle;
}

export function mountWaxSeal(container, teamId, options = {}) {
  if (!container) return null;
  const mode = options.mode || (options.live ? "live" : "baked");
  if (mode === "live") {
    return mountLiveWaxSeal(container, teamId, options);
  }

  const theme = waxTheme(teamId);
  container.classList.add("wax-seal", `is-${mode}`);
  container.style.setProperty("--wax-c", theme.accentHex);

  if (!container.querySelector(".wax-svg")) {
    container.innerHTML = `${waxSealSvg(theme.id, { decorative: options.decorative !== false, label: options.label })}${options.interactive !== false ? '<span class="wax-glint" aria-hidden="true"></span>' : ""}`;
  }

  let disposed = false;
  const cleanupTilt = options.interactive !== false
    ? attachInteractiveTilt(container, theme.id, {
        stampOnTap: Boolean(options.stampOnTap),
        source: options.source
      })
    : null;

  if (mode === "baked" && canWaxWebGL()) {
    const bakeSize = options.bakeSize || 384;
    renderWaxDataUrl(theme.id, bakeSize).then((url) => {
      if (disposed || !url || !container.isConnected) return;
      let img = container.querySelector(".wax-3d-img");
      if (!img) {
        img = document.createElement("img");
        img.className = "wax-3d-img";
        img.alt = "";
        img.decoding = "async";
        img.setAttribute("aria-hidden", "true");
        container.prepend(img);
      }
      img.src = url;
      container.classList.add("has-3d");
    });
  }

  const stamp = (source = options.source || "baked") => {
    container.classList.remove("is-stamping");
    void container.offsetWidth;
    container.classList.add("is-stamping");
    emitWaxStamp(theme.id, source);
  };

  if (options.stamp) {
    requestAnimationFrame(() => {
      if (!disposed) stamp(options.source || "mount");
    });
  }

  const handle = {
    el: container,
    stamp,
    dispose() {
      if (disposed) return;
      disposed = true;
      cleanupTilt?.();
      activeHandles.delete(handle);
    }
  };
  activeHandles.add(handle);
  return handle;
}

export function hydrateWaxSeals(root = document) {
  if (!root) return [];
  const handles = [];
  root.querySelectorAll("[data-wax-seal]").forEach((el) => {
    if (el.dataset.waxMounted === "1") return;
    el.dataset.waxMounted = "1";
    const teamId = el.dataset.waxSeal;
    const mode = el.dataset.waxMode || "baked";
    const interactive = el.dataset.waxInteractive === "true";
    const stamp = el.dataset.waxStamp === "true";
    const handle = mountWaxSeal(el, teamId, {
      mode,
      interactive,
      stamp,
      stampOnTap: el.dataset.waxTapStamp === "true",
      source: el.dataset.waxSource || "ui"
    });
    if (handle) handles.push(handle);
  });
  return handles;
}

export function stopWaxSeals(scopeRoot = null) {
  for (const handle of [...activeHandles]) {
    if (scopeRoot && handle.el && !scopeRoot.contains(handle.el)) continue;
    handle.dispose();
  }
}
