import { teams } from "./house.js?v=15";

const VISION_VERSION = "0.10.35";
const VISION_CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}`;
const WASM_PATH = `${VISION_CDN}/wasm`;
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const HOUSE = Object.fromEntries(teams.map((team) => [team.id, team]));
const HOUSE_IDS = teams.map((team) => team.id);

export const FILTERS = [
  { id: "studio", name: "Clean Studio", short: "Studio", needsFace: false, swatch: ["#f0c36a", "#8a5a18"] },
  { id: "crown", name: "Royal Champion Crown", short: "Crown", needsFace: true, swatch: ["#f3d27a", "#7a5410"] },
  { id: "warp-jamaica", name: "Jamaica Warpaint", short: "Jamaica", needsFace: true, house: "jamaica", swatch: ["#e2b43a", "#1a1404"] },
  { id: "warp-barbados", name: "Barbados Warpaint", short: "Barbados", needsFace: true, house: "barbados", swatch: ["#3d7ec4", "#0b1c33"] },
  { id: "warp-trinidad", name: "Trinidad Warpaint", short: "Trinidad", needsFace: true, house: "trinidad", swatch: ["#d4534c", "#3a1010"] },
  { id: "warp-bahamas", name: "Bahamas Warpaint", short: "Bahamas", needsFace: true, house: "bahamas", swatch: ["#1f9a90", "#04211e"] },
  { id: "masque", name: "Carnival Masquerade", short: "Masque", needsFace: true, swatch: ["#c9a227", "#3b1d4a"] },
  { id: "shades", name: "Island Gold Shades", short: "Shades", needsFace: true, swatch: ["#f6e2a2", "#2a2110"] },
  { id: "aura", name: "Elder Mythic Aura", short: "Aura", needsFace: true, swatch: ["#ffe7a0", "#5a3d08"] },
  { id: "confetti", name: "Boxing Day Confetti", short: "Confetti", needsFace: true, swatch: ["#d4534c", "#1f9a90"] },
  { id: "chiaro", name: "Chiaroscuro Portrait", short: "Portrait", needsFace: false, swatch: ["#f4ead2", "#120c08"] }
];

const LM = {
  forehead: 10,
  glabella: 9,
  brow: 151,
  chin: 152,
  nose: 1,
  noseBridge: 6,
  leftEyeOuter: 33,
  leftEyeInner: 133,
  rightEyeInner: 362,
  rightEyeOuter: 263,
  leftTemple: 234,
  rightTemple: 454,
  leftCheek: 50,
  rightCheek: 280,
  mouthL: 61,
  mouthR: 291,
  lipUp: 13,
  lipDn: 14,
  irisL: 468,
  irisR: 473
};

const LEFT_CHEEK = [50, 101, 118, 117, 123, 147, 187, 207, 206];
const RIGHT_CHEEK = [280, 330, 347, 346, 352, 376, 411, 427, 426];
const LEFT_UNDER = [111, 117, 118, 119, 120, 121, 128];
const RIGHT_UNDER = [340, 346, 347, 348, 349, 350, 357];
const NOSE_BRIDGE = [168, 6, 197, 195, 5];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function mid(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 };
}

function hexRgb(hex) {
  const n = hex.replace("#", "");
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16)
  };
}

function blendMap(result, index) {
  const cats = result?.faceBlendshapes?.[index]?.categories || [];
  const out = {};
  for (const cat of cats) out[cat.categoryName] = cat.score;
  return out;
}

export function isPortraitViewport() {
  return (window.innerHeight || 0) > (window.innerWidth || 0);
}

export function cameraVideoConstraints(facing, portrait = isPortraitViewport()) {
  return {
    facingMode: facing,
    width: { ideal: portrait ? 720 : 1280 },
    height: { ideal: portrait ? 1280 : 720 }
  };
}

export function widestZoom(zoomCap) {
  if (!zoomCap || typeof zoomCap !== "object") return null;
  if (Number.isFinite(zoomCap.min)) return zoomCap.min;
  return 1;
}

export function zoomChoices(zoomCap) {
  if (!zoomCap || !Number.isFinite(zoomCap.min) || !Number.isFinite(zoomCap.max) || zoomCap.max <= zoomCap.min) {
    return [];
  }
  const wanted = [0.6, 1, 2];
  const out = [];
  for (const value of wanted) {
    const clamped = Math.min(zoomCap.max, Math.max(zoomCap.min, value));
    const rounded = Number(clamped.toFixed(2));
    if (!out.some((item) => Math.abs(item - rounded) < 0.051)) out.push(rounded);
  }
  return out;
}

export async function applyTrackZoom(track, zoom) {
  if (!track || !Number.isFinite(zoom)) return false;
  try {
    await track.applyConstraints({ advanced: [{ zoom }] });
    return true;
  } catch {
    try {
      await track.applyConstraints({ zoom });
      return true;
    } catch {
      return false;
    }
  }
}

export function frameSizeForVideo(videoWidth, videoHeight, boxWidth, boxHeight) {
  const boxW = Math.max(2, boxWidth || 0);
  const boxH = Math.max(2, boxHeight || 0);
  if (!videoWidth || !videoHeight) return { width: boxW, height: boxH };
  const scale = Math.min(boxW / videoWidth, boxH / videoHeight);
  return {
    width: Math.max(2, videoWidth * scale),
    height: Math.max(2, videoHeight * scale)
  };
}

function coverMap(source, canvas, mirror, fit = "contain") {
  const sw = source.videoWidth || source.naturalWidth || source.width || 0;
  const sh = source.videoHeight || source.naturalHeight || source.height || 0;
  if (!sw || !sh || !canvas.width || !canvas.height) return null;
  const scale = fit === "cover"
    ? Math.max(canvas.width / sw, canvas.height / sh)
    : Math.min(canvas.width / sw, canvas.height / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  return {
    sw, sh, scale, dw, dh,
    dx: (canvas.width - dw) / 2,
    dy: (canvas.height - dh) / 2,
    width: canvas.width,
    height: canvas.height,
    mirror: !!mirror
  };
}

function lmToPx(lm, map) {
  let x = map.dx + lm.x * map.sw * map.scale;
  const y = map.dy + lm.y * map.sh * map.scale;
  if (map.mirror) x = map.width - x;
  return { x, y, z: lm.z || 0 };
}

function faceFromLandmarks(landmarks, map) {
  const pts = landmarks.map((lm) => lmToPx(lm, map));
  const L = (i) => pts[i] || pts[0];
  const leftEye = mid(L(LM.leftEyeOuter), L(LM.leftEyeInner));
  const rightEye = mid(L(LM.rightEyeOuter), L(LM.rightEyeInner));
  const eyeMid = mid(leftEye, rightEye);
  const leftT = L(LM.leftTemple);
  const rightT = L(LM.rightTemple);
  const forehead = L(LM.forehead);
  const chin = L(LM.chin);
  const nose = L(LM.nose);
  const width = Math.max(24, dist(leftT, rightT));
  const height = Math.max(24, dist(forehead, chin));
  const roll = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const yaw = clamp((nose.x - eyeMid.x) / (width * 0.32), -1.15, 1.15);
  const pitch = clamp(((nose.y - eyeMid.y) / height - 0.16) / 0.28, -1.15, 1.15);
  return {
    pts, L, leftEye, rightEye, eyeMid, leftT, rightT, forehead, chin, nose,
    width, height, roll, yaw, pitch,
    cx: (leftT.x + rightT.x) / 2,
    cy: (forehead.y + chin.y) / 2,
    mouth: mid(L(LM.mouthL), L(LM.mouthR)),
    irisL: pts[LM.irisL] || leftEye,
    irisR: pts[LM.irisR] || rightEye
  };
}

function smoothFace(prev, next, amount = 0.42) {
  if (!prev) return next;
  const mixPt = (a, b) => ({ x: lerp(a.x, b.x, amount), y: lerp(a.y, b.y, amount), z: lerp(a.z || 0, b.z || 0, amount) });
  const pts = next.pts.map((pt, i) => mixPt(prev.pts[i] || pt, pt));
  return {
    ...next,
    pts,
    L: (i) => pts[i] || pts[0],
    leftEye: mixPt(prev.leftEye, next.leftEye),
    rightEye: mixPt(prev.rightEye, next.rightEye),
    eyeMid: mixPt(prev.eyeMid, next.eyeMid),
    leftT: mixPt(prev.leftT, next.leftT),
    rightT: mixPt(prev.rightT, next.rightT),
    forehead: mixPt(prev.forehead, next.forehead),
    chin: mixPt(prev.chin, next.chin),
    nose: mixPt(prev.nose, next.nose),
    mouth: mixPt(prev.mouth, next.mouth),
    irisL: mixPt(prev.irisL, next.irisL),
    irisR: mixPt(prev.irisR, next.irisR),
    width: lerp(prev.width, next.width, amount),
    height: lerp(prev.height, next.height, amount),
    roll: lerp(prev.roll, next.roll, amount),
    yaw: lerp(prev.yaw, next.yaw, amount),
    pitch: lerp(prev.pitch, next.pitch, amount),
    cx: lerp(prev.cx, next.cx, amount),
    cy: lerp(prev.cy, next.cy, amount)
  };
}

function poseFromMatrix(data, mirror) {
  if (!data || data.length < 16) return null;
  const r00 = data[0], r10 = data[1], r20 = data[2];
  const r01 = data[4], r11 = data[5], r21 = data[6];
  const r02 = data[8], r12 = data[9], r22 = data[10];
  let yaw = Math.atan2(r02, r22);
  let pitch = Math.atan2(-r12, Math.hypot(r02, r22));
  let roll = Math.atan2(r10, r11);
  if (![yaw, pitch, roll].every(Number.isFinite)) return null;
  if (mirror) {
    yaw = -yaw;
    roll = -roll;
  }
  return {
    yaw: clamp(yaw, -1.2, 1.2),
    pitch: clamp(pitch, -1.1, 1.1),
    roll: clamp(roll, -1.1, 1.1)
  };
}

function drawCover(ctx, source, map) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#05080a";
  ctx.fillRect(0, 0, map.width, map.height);
  ctx.save();
  if (map.mirror) {
    ctx.translate(map.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, map.dx, map.dy, map.dw, map.dh);
  ctx.restore();
}

function paintStudio(ctx, map) {
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = "rgba(226, 180, 58, 0.28)";
  ctx.fillRect(0, 0, map.width, map.height);
  ctx.globalCompositeOperation = "overlay";
  const g = ctx.createLinearGradient(0, 0, 0, map.height);
  g.addColorStop(0, "rgba(255, 214, 140, 0.18)");
  g.addColorStop(0.55, "rgba(255, 255, 255, 0)");
  g.addColorStop(1, "rgba(80, 36, 12, 0.22)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, map.width, map.height);
  ctx.restore();
}

function strokePath(ctx, face, ids, width, color, alpha = 1) {
  if (!ids.length) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ids.forEach((id, i) => {
    const p = face.L(id);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();
}

function paintWarpaint(ctx, map, face, houseId, time) {
  const house = HOUSE[houseId] || HOUSE.jamaica;
  const rgb = hexRgb(house.colour);
  const stripe = house.colour;
  const gold = "#f0d27a";
  const cheekW = Math.max(5, face.width * 0.045);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 16; i += 1) {
    const px = ((i * 97 + time * 18) % 100) / 100;
    const py = ((i * 53 + time * 11) % 100) / 100;
    const r = map.width * (0.04 + (i % 5) * 0.012);
    const glow = ctx.createRadialGradient(px * map.width, py * map.height, 0, px * map.width, py * map.height, r);
    glow.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.22)`);
    glow.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px * map.width, py * map.height, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  strokePath(ctx, face, LEFT_CHEEK, cheekW * 1.15, stripe, 0.88);
  strokePath(ctx, face, RIGHT_CHEEK, cheekW * 1.15, stripe, 0.88);
  strokePath(ctx, face, LEFT_CHEEK.slice(1, 7), cheekW * 0.45, gold, 0.7);
  strokePath(ctx, face, RIGHT_CHEEK.slice(1, 7), cheekW * 0.45, gold, 0.7);
  strokePath(ctx, face, LEFT_UNDER, Math.max(3, face.width * 0.018), gold, 0.9);
  strokePath(ctx, face, RIGHT_UNDER, Math.max(3, face.width * 0.018), gold, 0.9);
  strokePath(ctx, face, NOSE_BRIDGE, Math.max(2.4, face.width * 0.014), gold, 0.85);

  const brow = face.L(LM.brow);
  ctx.save();
  ctx.translate(brow.x, brow.y);
  ctx.rotate(face.roll);
  ctx.scale(1 - Math.abs(face.yaw) * 0.18, 1);
  ctx.fillStyle = gold;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(0, -face.height * 0.045);
  ctx.lineTo(face.width * 0.045, 0);
  ctx.lineTo(0, face.height * 0.045);
  ctx.lineTo(-face.width * 0.045, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = stripe;
  ctx.beginPath();
  ctx.arc(0, 0, face.width * 0.016, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintIris(ctx, face, time) {
  for (const iris of [face.irisL, face.irisR]) {
    const r = Math.max(4, face.width * 0.028);
    const pulse = 0.55 + Math.sin(time * 4) * 0.2;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(iris.x, iris.y, 0, iris.x, iris.y, r * 1.8);
    g.addColorStop(0, `rgba(255, 226, 140, ${0.78 * pulse})`);
    g.addColorStop(0.45, "rgba(226, 180, 58, 0.42)");
    g.addColorStop(1, "rgba(226, 180, 58, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(iris.x, iris.y, r * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function paintChiaro(ctx, map, face, grain, watermark) {
  const cx = face ? face.cx : map.width * 0.5;
  const cy = face ? face.cy : map.height * 0.42;
  const radius = face ? face.width * 1.35 : map.width * 0.42;
  ctx.save();
  const spot = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius * 1.85);
  spot.addColorStop(0, "rgba(255, 236, 200, 0.08)");
  spot.addColorStop(0.45, "rgba(20, 12, 8, 0.08)");
  spot.addColorStop(1, "rgba(4, 3, 2, 0.72)");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, map.width, map.height);
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = "rgba(90, 48, 18, 0.18)";
  ctx.fillRect(0, 0, map.width, map.height);
  ctx.restore();

  if (grain) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.drawImage(grain, 0, 0, map.width, map.height);
    ctx.restore();
  }

  if (watermark) {
    ctx.save();
    ctx.fillStyle = "rgba(244, 234, 210, 0.72)";
    ctx.font = `${Math.round(map.width * 0.028)}px Fraunces, Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("Caribbean Estates  ·  Boxing Day 2026", map.width / 2, map.height * 0.935);
    ctx.restore();
  }
}

function makeGrain(size = 160) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 90 + Math.random() * 80;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function goldMat(THREE, color = 0xe2b43a, extras = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.94,
    roughness: 0.2,
    emissive: 0x3a2706,
    emissiveIntensity: 0.18,
    ...extras
  });
}

function makeCrown(THREE) {
  const group = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 12, 48), goldMat(THREE));
  band.rotation.x = Math.PI / 2;
  group.add(band);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 8, 48), goldMat(THREE, 0xffe7a3, { roughness: 0.12 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.05;
  group.add(rim);
  const gems = [0x1f9a90, 0xd4534c, 0x3d7ec4, 0xe2b43a, 0x1f9a90];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, i === 0 || i === 4 ? 0.34 : 0.46, 8), goldMat(THREE, 0xf0cc62));
    spike.position.set(Math.cos(a) * 0.58, 0.24, Math.sin(a) * 0.58);
    group.add(spike);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshStandardMaterial({ color: gems[i], metalness: 0.35, roughness: 0.18, emissive: gems[i], emissiveIntensity: 0.25 })
    );
    gem.position.set(Math.cos(a) * 0.62, 0.02, Math.sin(a) * 0.62);
    group.add(gem);
  }
  group.position.y = 0.5;
  group.rotation.x = -0.12;
  return group;
}

function makeMask(THREE) {
  const group = new THREE.Group();
  const plate = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: 0x241428, metalness: 0.42, roughness: 0.34 })
  );
  plate.scale.set(1.22, 0.42, 0.28);
  plate.rotation.x = -Math.PI / 2;
  plate.position.set(0, 0.02, 0.16);
  group.add(plate);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.026, 10, 40), goldMat(THREE));
  trim.scale.set(1.18, 0.42, 1);
  trim.position.set(0, 0.02, 0.2);
  group.add(trim);
  for (const side of [-1, 1]) {
    const hole = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 20),
      new THREE.MeshBasicMaterial({ color: 0x050308 })
    );
    hole.position.set(side * 0.2, 0.02, 0.22);
    group.add(hole);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 8, 20), goldMat(THREE, 0xf0cc62));
    rim.position.set(side * 0.2, 0.02, 0.225);
    group.add(rim);
  }
  const feathers = [];
  const palette = [0xe2b43a, 0xd4534c, 0x1f9a90, 0xf4ead2, 0x3d7ec4];
  for (let i = 0; i < 7; i += 1) {
    const feather = new THREE.Mesh(
      new THREE.ConeGeometry(0.04, 0.5 + (i % 3) * 0.08, 6),
      new THREE.MeshStandardMaterial({ color: palette[i % palette.length], metalness: 0.2, roughness: 0.45 })
    );
    feather.position.set((i - 3) * 0.11, 0.38, 0.02);
    feather.rotation.z = (i - 3) * 0.1;
    group.add(feather);
    feathers.push(feather);
  }
  group.userData.feathers = feathers;
  group.position.set(0, 0.08, 0.12);
  return group;
}

function makeShades(THREE) {
  const group = new THREE.Group();
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1208,
    metalness: 0.55,
    roughness: 0.08,
    transparent: true,
    opacity: 0.78,
    reflectivity: 1
  });
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 10, 28), goldMat(THREE, 0xf0cc62, { roughness: 0.14 }));
    rim.position.set(side * 0.28, 0, 0.04);
    group.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.2, 28), lensMat);
    lens.position.set(side * 0.28, 0, 0.03);
    group.add(lens);
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.03), goldMat(THREE));
    temple.position.set(side * 0.52, 0.02, -0.08);
    temple.rotation.y = side * 0.55;
    group.add(temple);
  }
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 16, Math.PI), goldMat(THREE));
  bridge.rotation.z = Math.PI;
  bridge.position.y = 0.02;
  group.add(bridge);
  const glint = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.22),
    new THREE.MeshBasicMaterial({ color: 0xfff1c2, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  group.add(glint);
  group.userData.glint = glint;
  group.position.set(0, 0.08, 0.22);
  return group;
}

function makeAura(THREE) {
  const group = new THREE.Group();
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), goldMat(THREE, 0xffe7a0, { emissiveIntensity: 0.55 }));
  crest.position.set(0, 0.38, 0.22);
  group.add(crest);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.02, 10, 64),
    goldMat(THREE, 0xf6d98a, { roughness: 0.16, emissiveIntensity: 0.4 })
  );
  ring.rotation.x = Math.PI / 2.6;
  ring.position.y = 0.78;
  group.add(ring);
  group.userData.ring = ring;
  group.userData.crest = crest;
  return group;
}

function makeDust(THREE, count, color) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = (Math.random() - 0.5) * 1.4;
    pos[i * 3 + 1] = Math.random() * 1.2;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.035, transparent: true, opacity: 0.0, depthWrite: false });
  const points = new THREE.Points(geo, mat);
  points.userData.vel = Array.from({ length: count }, () => 0.2 + Math.random() * 0.5);
  return points;
}

function makeConfetti(THREE, count = 70) {
  const group = new THREE.Group();
  const colors = HOUSE_IDS.map((id) => HOUSE[id].colour).concat(["#f4ead2", "#e2b43a"]);
  const bits = [];
  for (let i = 0; i < count; i += 1) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.12, 0.018),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], metalness: 0.45, roughness: 0.3 })
    );
    mesh.visible = false;
    group.add(mesh);
    bits.push({
      mesh,
      vx: 0, vy: 0, vz: 0,
      life: 0
    });
  }
  group.userData.bits = bits;
  return group;
}

function burstConfetti(pack, origin) {
  for (const bit of pack.userData.bits) {
    if (bit.life > 0) continue;
    bit.life = 0.9 + Math.random() * 0.7;
    bit.mesh.visible = true;
    bit.mesh.position.set(origin.x, origin.y, origin.z);
    bit.vx = (Math.random() - 0.5) * 1.8;
    bit.vy = 0.8 + Math.random() * 1.6;
    bit.vz = (Math.random() - 0.5) * 0.8;
    bit.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  }
}

function stepConfetti(pack, dt) {
  for (const bit of pack.userData.bits) {
    if (bit.life <= 0) {
      bit.mesh.visible = false;
      continue;
    }
    bit.life -= dt;
    bit.vy -= dt * 2.4;
    bit.mesh.position.x += bit.vx * dt;
    bit.mesh.position.y += bit.vy * dt;
    bit.mesh.position.z += bit.vz * dt;
    bit.mesh.rotation.x += dt * 6;
    bit.mesh.rotation.y += dt * 4;
    if (bit.life <= 0) bit.mesh.visible = false;
  }
}

function makeFaceRig(THREE) {
  const root = new THREE.Group();
  const crown = makeCrown(THREE);
  const mask = makeMask(THREE);
  const shades = makeShades(THREE);
  const aura = makeAura(THREE);
  const dust = makeDust(THREE, 48, 0xf0d27a);
  const sparks = makeDust(THREE, 36, 0xffe7a0);
  const confetti = makeConfetti(THREE);
  root.add(crown, mask, shades, aura, dust, sparks, confetti);
  root.visible = false;
  return { root, crown, mask, shades, aura, dust, sparks, confetti, lastBurst: 0 };
}

function hideRig(rig) {
  rig.crown.visible = false;
  rig.mask.visible = false;
  rig.shades.visible = false;
  rig.aura.visible = false;
  rig.dust.visible = false;
  rig.sparks.visible = false;
  rig.confetti.visible = false;
}

function drawFallback3d(ctx, face, filterId) {
  ctx.save();
  ctx.translate(face.cx, face.cy);
  ctx.rotate(face.roll);
  ctx.scale(1 - Math.abs(face.yaw) * 0.12, 1);
  if (filterId === "crown") {
    ctx.fillStyle = "#e2b43a";
    ctx.beginPath();
    ctx.moveTo(-face.width * 0.38, -face.height * 0.42);
    ctx.lineTo(-face.width * 0.28, -face.height * 0.72);
    ctx.lineTo(-face.width * 0.12, -face.height * 0.5);
    ctx.lineTo(0, -face.height * 0.8);
    ctx.lineTo(face.width * 0.12, -face.height * 0.5);
    ctx.lineTo(face.width * 0.28, -face.height * 0.72);
    ctx.lineTo(face.width * 0.38, -face.height * 0.42);
    ctx.closePath();
    ctx.fill();
  } else if (filterId === "masque") {
    ctx.fillStyle = "rgba(42, 22, 51, 0.82)";
    ctx.beginPath();
    ctx.ellipse(0, -face.height * 0.04, face.width * 0.42, face.height * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e2b43a";
    ctx.lineWidth = Math.max(2, face.width * 0.02);
    ctx.stroke();
  } else if (filterId === "shades") {
    ctx.fillStyle = "rgba(18, 12, 6, 0.78)";
    ctx.strokeStyle = "#e2b43a";
    ctx.lineWidth = Math.max(2, face.width * 0.018);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * face.width * 0.16, -face.height * 0.02, face.width * 0.15, face.height * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (filterId === "aura") {
    ctx.strokeStyle = "rgba(240, 210, 122, 0.85)";
    ctx.lineWidth = Math.max(2, face.width * 0.016);
    ctx.beginPath();
    ctx.ellipse(0, -face.height * 0.28, face.width * 0.46, face.height * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

async function loadVision() {
  const visionMod = await import(`${VISION_CDN}/vision_bundle.mjs`);
  const FilesetResolver = visionMod.FilesetResolver;
  const FaceLandmarker = visionMod.FaceLandmarker;
  if (!FilesetResolver || !FaceLandmarker) throw new Error("mediapipe");
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO",
    numFaces: 3,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
    minFaceDetectionConfidence: 0.45,
    minFacePresenceConfidence: 0.45,
    minTrackingConfidence: 0.45
  });
  try {
    return await FaceLandmarker.createFromOptions(fileset, options("GPU"));
  } catch {
    return await FaceLandmarker.createFromOptions(fileset, options("CPU"));
  }
}

export function createArEngine({ stage, overlay }) {
  const ctx = stage.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let THREE = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let landmarker = null;
  let loadState = "idle";
  let loadError = "";
  let loadPromise = null;
  let filterId = "studio";
  let watermark = true;
  let lastVideoTs = 0;
  let lastNow = 0;
  let faces = [];
  let blends = [];
  let grain = makeGrain();
  let grainAt = 0;
  const rigs = [];
  let webgl = false;
  let status = { loading: false, hint: "", faces: 0, ready: false, error: "" };

  function setStatus(next) {
    status = { ...status, ...next };
  }

  function fitOverlay() {
    if (!overlay) return;
    if (overlay.width !== stage.width || overlay.height !== stage.height) {
      overlay.width = stage.width;
      overlay.height = stage.height;
    }
    if (renderer) renderer.setSize(stage.width, stage.height, false);
    if (camera) {
      camera.left = -stage.width / 2;
      camera.right = stage.width / 2;
      camera.top = stage.height / 2;
      camera.bottom = -stage.height / 2;
      camera.updateProjectionMatrix();
    }
  }

  async function ensureLoaded() {
    if (loadPromise) return loadPromise;
    loadState = "loading";
    setStatus({ loading: true, error: "", hint: "" });
    loadPromise = (async () => {
    try {
      THREE = await import(THREE_URL);
      try {
        const probe = overlay.getContext("webgl2", { alpha: true, preserveDrawingBuffer: true })
          || overlay.getContext("webgl", { alpha: true, preserveDrawingBuffer: true });
        if (!probe) throw new Error("webgl");
        renderer = new THREE.WebGLRenderer({
          canvas: overlay,
          context: probe,
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: "high-performance"
        });
        renderer.setClearColor(0x000000, 0);
        renderer.setPixelRatio(1);
        scene = new THREE.Scene();
        camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
        camera.position.z = 400;
        scene.add(new THREE.AmbientLight(0xfff1d0, 0.62));
        const key = new THREE.DirectionalLight(0xffe6b0, 1.45);
        key.position.set(0.35, 0.8, 1.1);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xffd27a, 0.95);
        rim.position.set(-0.7, 0.15, -0.6);
        scene.add(rim);
        for (let i = 0; i < 3; i += 1) {
          const rig = makeFaceRig(THREE);
          scene.add(rig.root);
          rigs.push(rig);
        }
        webgl = true;
        fitOverlay();
      } catch {
        webgl = false;
        renderer = null;
      }
      landmarker = await loadVision();
      loadState = "ready";
      setStatus({ loading: false, ready: true, error: "" });
      return true;
    } catch {
      loadState = "failed";
      loadError = "AR tracker unavailable";
      setStatus({ loading: false, ready: false, error: loadError, hint: "" });
      return false;
    }
    })();
    return loadPromise;
  }

  function detectVideo(video, now) {
    if (!landmarker || !video.videoWidth) return null;
    const ts = Math.max(lastVideoTs + 1, now);
    lastVideoTs = ts;
    try {
      return landmarker.detectForVideo(video, ts);
    } catch {
      return null;
    }
  }

  async function detectImage(image) {
    if (!landmarker) return null;
    try {
      await landmarker.setOptions({ runningMode: "IMAGE" });
      const result = landmarker.detect(image);
      await landmarker.setOptions({ runningMode: "VIDEO" });
      return result;
    } catch {
      try { await landmarker.setOptions({ runningMode: "VIDEO" }); } catch { /* keep going */ }
      return null;
    }
  }

  function readFaces(result, map) {
    const next = [];
    const nextBlend = [];
    const list = result?.faceLandmarks || [];
    for (let i = 0; i < list.length; i += 1) {
      let face = faceFromLandmarks(list[i], map);
      const matrix = result.facialTransformationMatrixes?.[i]?.data;
      const pose = poseFromMatrix(matrix, map.mirror);
      if (pose) {
        face = {
          ...face,
          yaw: lerp(face.yaw, pose.yaw, 0.55),
          pitch: lerp(face.pitch, pose.pitch, 0.45),
          roll: lerp(face.roll, pose.roll, 0.5)
        };
      }
      next.push(smoothFace(faces[i], face));
      nextBlend.push(blendMap(result, i));
    }
    faces = next;
    blends = nextBlend;
  }

  function worldOf(face) {
    return { x: face.cx - stage.width / 2, y: stage.height / 2 - face.cy };
  }

  function placeRig(rig, face, blend, dt, now) {
    const filter = FILTERS.find((item) => item.id === filterId) || FILTERS[0];
    hideRig(rig);
    rig.root.visible = true;
    const world = worldOf(face);
    rig.root.position.set(world.x, world.y, 0);
    const unit = Math.max(48, face.width);
    rig.root.scale.setScalar(unit);
    rig.root.rotation.set(face.pitch * 0.55, face.yaw * 0.85, -face.roll);

    const smile = Math.max(blend.mouthSmileLeft || 0, blend.mouthSmileRight || 0);
    const jaw = blend.jawOpen || 0;
    const brow = Math.max(blend.browInnerUp || 0, blend.browOuterUpLeft || 0, blend.browOuterUpRight || 0);

    if (filter.id === "crown") {
      rig.crown.visible = true;
      const sparkle = smile > 0.38 || brow > 0.4;
      rig.dust.visible = sparkle && !reduce;
      rig.dust.material.opacity = sparkle ? 0.85 : 0;
      if (sparkle && !reduce) {
        const pos = rig.dust.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 1) {
          let y = pos.getY(i) + rig.dust.userData.vel[i] * dt;
          if (y > 1.3) y = 0.1;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    } else if (filter.id === "masque") {
      rig.mask.visible = true;
      const feathers = rig.mask.userData.feathers || [];
      feathers.forEach((feather, i) => {
        feather.rotation.z = (i - 3) * 0.12 + Math.sin(now * 0.003 + i) * 0.08 + face.roll * 0.35;
      });
    } else if (filter.id === "shades") {
      rig.shades.visible = true;
      const glint = rig.shades.userData.glint;
      if (glint) {
        glint.position.x = Math.sin(now * 0.0024) * 0.34;
        glint.position.y = 0.02;
        glint.material.opacity = 0.28 + (Math.sin(now * 0.004) * 0.5 + 0.5) * 0.4;
      }
    } else if (filter.id === "aura") {
      rig.aura.visible = true;
      if (rig.aura.userData.ring && !reduce) rig.aura.userData.ring.rotation.z += dt * 0.8;
      const burst = jaw > 0.32 || smile > 0.5;
      rig.sparks.visible = burst && !reduce;
      rig.sparks.material.opacity = burst ? 0.95 : 0;
    } else if (filter.id === "confetti") {
      rig.confetti.visible = true;
      const pop = jaw > 0.35 || smile > 0.5;
      if (pop && (now - rig.lastBurst > 420 || rig.lastBurst === 0) && !reduce) {
        burstConfetti(rig.confetti, { x: 0, y: -0.28, z: 0.22 });
        rig.lastBurst = now || 1;
      }
      stepConfetti(rig.confetti, dt);
    }
  }

  function renderThree(dt, now) {
    if (!webgl || !renderer || !scene || !camera) return false;
    rigs.forEach((rig, i) => {
      if (!faces[i] || filterId === "studio" || filterId.startsWith("warp-") || filterId === "chiaro") {
        rig.root.visible = false;
        return;
      }
      placeRig(rig, faces[i], blends[i] || {}, dt, now);
    });
    renderer.render(scene, camera);
    return true;
  }

  function paint2d(map, time) {
    const filter = FILTERS.find((item) => item.id === filterId) || FILTERS[0];
    if (filter.id === "studio") paintStudio(ctx, map);
    if (filter.id === "chiaro") {
      if (time - grainAt > 80) {
        grain = makeGrain();
        grainAt = time;
      }
      paintChiaro(ctx, map, faces[0] || null, reduce ? null : grain, watermark);
    }
    if (filter.house) {
      for (const face of faces) paintWarpaint(ctx, map, face, filter.house, time * 0.001);
    }
    if (filter.id === "aura") {
      for (const face of faces) paintIris(ctx, face, time * 0.001);
    }
    if (!webgl) {
      for (const face of faces) drawFallback3d(ctx, face, filter.id);
    }
  }

  function updateHint() {
    const filter = FILTERS.find((item) => item.id === filterId) || FILTERS[0];
    if (loadState === "loading") setStatus({ loading: true, hint: "" });
    else if (loadState === "failed") setStatus({ loading: false, hint: "", error: loadError });
    else if (filter.needsFace && !faces.length) setStatus({ hint: "Point at a face", faces: 0 });
    else setStatus({ hint: "", faces: faces.length, error: "" });
  }

  function renderLive({ video, mirror, now }) {
    const map = coverMap(video, stage, mirror, "contain");
    if (!map) return false;
    fitOverlay();
    const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001)) : 0.016;
    lastNow = now;
    drawCover(ctx, video, map);
    if (landmarker) {
      const result = detectVideo(video, now);
      if (result) readFaces(result, map);
    } else {
      faces = [];
      blends = [];
    }
    paint2d(map, now);
    renderThree(dt, now);
    updateHint();
    return true;
  }

  async function renderStill(image) {
    await ensureLoaded();
    const map = coverMap(image, stage, false, "contain");
    if (!map) return false;
    fitOverlay();
    drawCover(ctx, image, map);
    const result = await detectImage(image);
    if (result) readFaces(result, map);
    else {
      faces = [];
      blends = [];
    }
    paint2d(map, performance.now());
    const now = performance.now();
    renderThree(0.016, now);
    for (let i = 0; i < 4; i += 1) renderThree(0.03, now + i * 30);
    updateHint();
    return true;
  }

  function capture() {
    if (webgl && renderer && scene && camera) renderer.render(scene, camera);
    const out = document.createElement("canvas");
    out.width = stage.width;
    out.height = stage.height;
    const paint = out.getContext("2d");
    paint.drawImage(stage, 0, 0);
    if (overlay && overlay.width) paint.drawImage(overlay, 0, 0, stage.width, stage.height);
    return out;
  }

  function setFilter(id) {
    filterId = FILTERS.some((item) => item.id === id) ? id : "studio";
    updateHint();
  }

  function setWatermark(on) {
    watermark = !!on;
  }

  function getStatus() {
    return { ...status, filterId, watermark, loadState, webgl };
  }

  function reset() {
    faces = [];
    blends = [];
    lastNow = 0;
    lastVideoTs = 0;
    if (renderer) renderer.clear();
  }

  return {
    ensureLoaded,
    renderLive,
    renderStill,
    capture,
    setFilter,
    setWatermark,
    getStatus,
    reset,
    fitOverlay
  };
}
