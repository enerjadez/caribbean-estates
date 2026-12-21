import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const RARITY_CODE = {
  common: 0,
  wild: 1,
  elder: 2,
  rare: 3,
  s: 4,
  ultra: 5
};

const RARITY_LABEL = {
  ultra: "ULTRA RARE",
  s: "S RANK",
  rare: "RARE",
  elder: "ELDER",
  wild: "WILD",
  common: "COMMON"
};

const SHORT_MULT = {
  ultra: "×1.5",
  s: "×1.25",
  rare: "×1.2+3",
  elder: "×2",
  wild: "×1.15",
  common: "×1"
};

const CARD_W = 1.0;
const CARD_H = 1.4;
const CARD_R = 0.068;
const CARD_DEPTH = 0.022;

let activeTable = null;

export function canWebGL() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    return false;
  }
}

function roundedRectShape(w, h, r) {
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function buildCardGeometries() {
  const bodyShape = roundedRectShape(CARD_W, CARD_H, CARD_R);
  const body = new THREE.ExtrudeGeometry(bodyShape, {
    depth: CARD_DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 10
  });
  body.translate(0, 0, -CARD_DEPTH / 2);
  body.computeVertexNormals();

  const faceShape = roundedRectShape(CARD_W * 0.992, CARD_H * 0.992, CARD_R * 0.94);
  const face = new THREE.ShapeGeometry(faceShape, 10);
  const pos = face.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const fw = CARD_W * 0.992;
  const fh = CARD_H * 0.992;
  for (let i = 0; i < pos.count; i += 1) {
    uv[i * 2] = (pos.getX(i) + fw / 2) / fw;
    uv[i * 2 + 1] = (pos.getY(i) + fh / 2) / fh;
  }
  face.setAttribute("uv", new THREE.BufferAttribute(uv, 2));

  const aura = new THREE.PlaneGeometry(CARD_W * 1.48, CARD_H * 1.38);
  return { body, face, aura };
}

const imgQueue = [];
let imgInFlight = 0;

function pumpImgQueue() {
  while (imgInFlight < 4 && imgQueue.length) {
    const job = imgQueue.shift();
    imgInFlight += 1;
    const img = new Image();
    img.decoding = "async";
    const done = () => {
      imgInFlight = Math.max(0, imgInFlight - 1);
      pumpImgQueue();
    };
    img.onload = () => {
      job.onLoad(img);
      done();
    };
    img.onerror = () => {
      if (job.tries > 0) {
        job.tries -= 1;
        setTimeout(() => {
          imgQueue.push(job);
          pumpImgQueue();
        }, 250);
      }
      done();
    };
    img.src = job.url;
  }
}

function loadArtQueued(url, onLoad) {
  imgQueue.push({ url, onLoad, tries: 1 });
  pumpImgQueue();
}

function whenFontsReady(cb) {
  const fonts = document.fonts;
  if (!fonts?.load) {
    cb();
    return;
  }
  Promise.allSettled([
    fonts.load("650 56px Fraunces"),
    fonts.load("650 28px Fraunces"),
    fonts.load("600 22px Outfit"),
    fonts.load("700 16px Outfit"),
    fonts.load("600 13px Outfit")
  ]).then(cb).catch(cb);
}

function coverDraw(ctx, img, x, y, w, h, focalY = 0.28) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) * focalY;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function roundPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function paintPaperTooth(ctx, w, h, alpha = 0.045, dark = false) {
  ctx.save();
  for (let i = 0; i < 650; i += 1) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 24634.6345) % 1;
    const px = Math.abs(x) * w;
    const py = Math.abs(y) * h;
    ctx.fillStyle = dark
      ? (i % 2 ? `rgba(255,244,216,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`)
      : (i % 2 ? `rgba(80,62,36,${alpha})` : `rgba(255,252,240,${alpha * 1.5})`);
    ctx.fillRect(px, py, (i % 3) + 1, 1);
  }
  ctx.restore();
}

function paintLinenWeave(ctx, w, h) {
  ctx.save();
  ctx.globalAlpha = 0.09;
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? "#c4b089" : "#fff6e4";
    ctx.fillRect(0, y, w, 1);
  }
  ctx.globalAlpha = 0.055;
  for (let x = 0; x < w; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? "#8a7350" : "#fffaf0";
    ctx.fillRect(x, 0, 1, h);
  }
  ctx.restore();
}

function paintHouseWatermark(ctx, w, h, hex, name) {
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = hex;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "650 92px Fraunces, Georgia, serif";
  ctx.fillText((name || "").slice(0, 1).toUpperCase(), w / 2, h * 0.46);
  ctx.restore();
}

function paintSacredCorner(ctx, x, y, sx, sy, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(0, 0);
  ctx.lineTo(22, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(4, 16);
  ctx.lineTo(4, 4);
  ctx.lineTo(16, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(11, 2);
  ctx.lineTo(14, 8);
  ctx.lineTo(11, 14);
  ctx.lineTo(8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintRoyalFiligree(ctx, x, y, sx, sy) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = "#f4d378";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.quadraticCurveTo(0, 0, 26, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6, 20);
  ctx.quadraticCurveTo(8, 8, 20, 6);
  ctx.stroke();
  ctx.fillStyle = "#ffe7a0";
  ctx.beginPath();
  ctx.arc(9, 9, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintRaritySigil(ctx, x, y, rarity, hex) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 1.6;
  if (rarity === "ultra") {
    ctx.fillStyle = "#f7d978";
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 8 : 3.4;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (rarity === "s") {
    ctx.fillStyle = "#f2cb5e";
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.fill();
  } else if (rarity === "rare") {
    ctx.strokeStyle = "#7ddeb0";
    ctx.fillStyle = "rgba(46, 168, 112, 0.85)";
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const px = Math.cos(a) * 7.4;
      const py = Math.sin(a) * 7.4;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (rarity === "elder") {
    ctx.strokeStyle = "#f0c85c";
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffe7a0";
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (rarity === "wild") {
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6.5, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-6.5, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = "#b8923a";
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function paintMultBadge(ctx, x, y, text, rarity) {
  ctx.save();
  ctx.font = "700 13px Outfit, system-ui, sans-serif";
  const tw = ctx.measureText(text).width;
  const bw = Math.max(42, tw + 16);
  const bh = 20;
  roundPath(ctx, x - bw / 2, y - bh / 2, bw, bh, 9);
  if (rarity === "elder" || rarity === "s" || rarity === "ultra") {
    const g = ctx.createLinearGradient(x, y - 10, x, y + 10);
    g.addColorStop(0, "#fff1c0");
    g.addColorStop(0.5, "#e2b43a");
    g.addColorStop(1, "#8c5c12");
    ctx.fillStyle = g;
  } else if (rarity === "rare") {
    ctx.fillStyle = "#1d6b4a";
  } else if (rarity === "wild") {
    ctx.fillStyle = "#12352c";
  } else {
    ctx.fillStyle = "#2a2316";
  }
  ctx.fill();
  ctx.strokeStyle = rarity === "common" ? "rgba(226, 180, 58, 0.85)" : "rgba(255, 244, 210, 0.7)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = rarity === "elder" || rarity === "s" || rarity === "ultra" ? "#1a1306" : "#f7efe0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

const LUXURY_BACK = "assets/cards/card-back-luxury.png";
const ELDER_CREST = "assets/cards/elder-crest-medallion.png";
let luxuryBackImg = null;
let elderCrestImg = null;
const cardChromeWaiters = [];

function whenCardChrome(img, src, assign) {
  if (img?.complete && img.naturalWidth) return;
  const next = img || new Image();
  next.decoding = "async";
  next.onload = () => {
    assign(next);
    cardChromeWaiters.splice(0).forEach((fn) => fn());
  };
  next.onerror = () => {};
  next.src = src;
  assign(next);
}

function loadCardChrome() {
  whenCardChrome(luxuryBackImg, LUXURY_BACK, (img) => { luxuryBackImg = img; });
  whenCardChrome(elderCrestImg, ELDER_CREST, (img) => { elderCrestImg = img; });
}

function paintElderCrest(ctx, cx, y) {
  if (elderCrestImg?.naturalWidth) {
    const size = 86;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, y, size / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(elderCrestImg, cx - size / 2, y - size / 2, size, size);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, y, size / 2 + 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(243, 217, 138, 0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }
  const label = "ELDER  ·  ×2 MYTHIC";
  ctx.save();
  ctx.font = "700 15px Outfit, system-ui, sans-serif";
  const tw = ctx.measureText(label).width;
  const bw = tw + 36;
  const bh = 28;
  const x = cx - bw / 2;
  const top = y - bh / 2;
  const plaque = ctx.createLinearGradient(x, top, x, top + bh);
  plaque.addColorStop(0, "#fff4c8");
  plaque.addColorStop(0.42, "#e2b43a");
  plaque.addColorStop(1, "#8a5a10");
  roundPath(ctx, x, top, bw, bh, 8);
  ctx.fillStyle = plaque;
  ctx.fill();
  ctx.strokeStyle = "#3a2808";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  roundPath(ctx, x + 3, top + 3, bw - 6, bh - 6, 6);
  ctx.strokeStyle = "rgba(255, 248, 220, 0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#1a1204";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, y + 0.5);
  ctx.restore();
}

function paintWildEmblem(ctx, cx, y, hex) {
  const label = "+1 WILD SLOT";
  ctx.save();
  ctx.font = "700 12px Outfit, system-ui, sans-serif";
  const tw = ctx.measureText(label).width;
  const bw = tw + 28;
  const bh = 22;
  roundPath(ctx, cx - bw / 2, y - bh / 2, bw, bh, 11);
  ctx.fillStyle = "rgba(8, 18, 14, 0.88)";
  ctx.fill();
  ctx.strokeStyle = hex;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#f4ead2";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, y + 0.4);
  ctx.restore();
}

function paintCardFace(ctx, card, loadedImg, keepsake = false) {
  const W = 512;
  const H = 716;
  const rarity = card.rarity || "common";
  const isDarkStock = rarity !== "common";
  const hex = card.colour || "#e2b43a";

    ctx.clearRect(0, 0, W, H);

    // 1. Card stock background per rarity tier
    if (rarity === "ultra") {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#100b10");
      bg.addColorStop(0.5, "#171014");
      bg.addColorStop(1, "#09080b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } else if (rarity === "s") {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#2a1e0a");
      bg.addColorStop(0.45, "#141008");
      bg.addColorStop(1, "#2c1f0b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } else if (rarity === "rare") {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#0d241c");
      bg.addColorStop(0.5, "#081812");
      bg.addColorStop(1, "#123026");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } else if (rarity === "elder") {
      const bg = ctx.createRadialGradient(W / 2, H * 0.38, 30, W / 2, H / 2, 460);
      bg.addColorStop(0, "#1a140c");
      bg.addColorStop(0.55, "#0c0a08");
      bg.addColorStop(1, "#050403");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } else if (rarity === "wild") {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#10241c");
      bg.addColorStop(1, "#07130f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = hex;
      ctx.lineWidth = 1;
      for (let i = -H; i < W + H; i += 11) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + H * 0.42, H);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#f7f0de");
      bg.addColorStop(1, "#ebe1c8");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      paintLinenWeave(ctx, W, H);
      paintHouseWatermark(ctx, W, H, hex, card.teamName);
    }

    paintPaperTooth(ctx, W, H, rarity === "common" ? 0.05 : 0.032, isDarkStock);

    // 2. Unified collector border frame — same geometry on every rarity, stepped materials
    const outerPad = 14;
    if (rarity === "s") {
      const goldGrad = ctx.createLinearGradient(0, 0, W, H);
      goldGrad.addColorStop(0, "#fff2bd");
      goldGrad.addColorStop(0.28, "#e6b843");
      goldGrad.addColorStop(0.55, "#b57e1b");
      goldGrad.addColorStop(0.8, "#f3d479");
      goldGrad.addColorStop(1, "#9a6612");
      ctx.strokeStyle = goldGrad;
      ctx.lineWidth = 14;
      roundPath(ctx, outerPad, outerPad, W - outerPad * 2, H - outerPad * 2, 22);
      ctx.stroke();
      ctx.strokeStyle = hex;
      ctx.lineWidth = 2.5;
      roundPath(ctx, outerPad + 11, outerPad + 11, W - (outerPad + 11) * 2, H - (outerPad + 11) * 2, 15);
      ctx.stroke();
      paintRoyalFiligree(ctx, 22, 22, 1, 1);
      paintRoyalFiligree(ctx, W - 22, 22, -1, 1);
      paintRoyalFiligree(ctx, 22, H - 22, 1, -1);
      paintRoyalFiligree(ctx, W - 22, H - 22, -1, -1);
    } else if (rarity === "ultra") {
      const prismGold = ctx.createLinearGradient(0, 0, W, H);
      prismGold.addColorStop(0, "#fff8de");
      prismGold.addColorStop(0.35, "#f0c85c");
      prismGold.addColorStop(0.65, hex);
      prismGold.addColorStop(1, "#f7e097");
      ctx.strokeStyle = prismGold;
      ctx.lineWidth = 7;
      roundPath(ctx, outerPad, outerPad, W - outerPad * 2, H - outerPad * 2, 22);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 248, 220, 0.88)";
      ctx.lineWidth = 1.4;
      roundPath(ctx, outerPad + 9, outerPad + 9, W - (outerPad + 9) * 2, H - (outerPad + 9) * 2, 16);
      ctx.stroke();
    } else if (rarity === "rare") {
      const jewel = ctx.createLinearGradient(0, 0, W, H);
      jewel.addColorStop(0, "#d8ffe8");
      jewel.addColorStop(0.4, "#3dbe86");
      jewel.addColorStop(0.72, "#e2b43a");
      jewel.addColorStop(1, "#b8f0d0");
      ctx.strokeStyle = jewel;
      ctx.lineWidth = 7;
      roundPath(ctx, outerPad, outerPad, W - outerPad * 2, H - outerPad * 2, 20);
      ctx.stroke();
      ctx.strokeStyle = "rgba(226, 180, 58, 0.55)";
      ctx.lineWidth = 1.6;
      roundPath(ctx, outerPad + 10, outerPad + 10, W - (outerPad + 10) * 2, H - (outerPad + 10) * 2, 14);
      ctx.stroke();
    } else if (rarity === "elder") {
      const gold = ctx.createLinearGradient(0, 0, W, H);
      gold.addColorStop(0, "#fff1c0");
      gold.addColorStop(0.35, "#e2b43a");
      gold.addColorStop(0.7, "#8a5a10");
      gold.addColorStop(1, "#f4d378");
      ctx.strokeStyle = "#1a140c";
      ctx.lineWidth = 16;
      roundPath(ctx, outerPad - 1, outerPad - 1, W - (outerPad - 1) * 2, H - (outerPad - 1) * 2, 22);
      ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 7;
      roundPath(ctx, outerPad + 2, outerPad + 2, W - (outerPad + 2) * 2, H - (outerPad + 2) * 2, 20);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 236, 176, 0.55)";
      ctx.lineWidth = 1.6;
      roundPath(ctx, outerPad + 11, outerPad + 11, W - (outerPad + 11) * 2, H - (outerPad + 11) * 2, 14);
      ctx.stroke();
      paintSacredCorner(ctx, 20, 20, 1, 1, "#f0c85c");
      paintSacredCorner(ctx, W - 20, 20, -1, 1, "#f0c85c");
      paintSacredCorner(ctx, 20, H - 20, 1, -1, "#f0c85c");
      paintSacredCorner(ctx, W - 20, H - 20, -1, -1, "#f0c85c");
    } else if (rarity === "wild") {
      ctx.strokeStyle = hex;
      ctx.lineWidth = 7;
      roundPath(ctx, outerPad, outerPad, W - outerPad * 2, H - outerPad * 2, 20);
      ctx.stroke();
      const diamond = ctx.createLinearGradient(0, 0, W, H);
      diamond.addColorStop(0, "rgba(255,255,255,0.85)");
      diamond.addColorStop(0.5, hex);
      diamond.addColorStop(1, "rgba(255,244,210,0.7)");
      ctx.strokeStyle = diamond;
      ctx.lineWidth = 1.8;
      roundPath(ctx, outerPad + 9, outerPad + 9, W - (outerPad + 9) * 2, H - (outerPad + 9) * 2, 14);
      ctx.stroke();
    } else {
      const goldHair = ctx.createLinearGradient(0, 0, W, H);
      goldHair.addColorStop(0, "#f4e2a8");
      goldHair.addColorStop(0.5, "#c9a24a");
      goldHair.addColorStop(1, "#f0d78a");
      ctx.strokeStyle = goldHair;
      ctx.lineWidth = 2.2;
      roundPath(ctx, outerPad + 2, outerPad + 2, W - (outerPad + 2) * 2, H - (outerPad + 2) * 2, 18);
      ctx.stroke();
      ctx.strokeStyle = hex;
      ctx.lineWidth = 1.4;
      roundPath(ctx, outerPad + 8, outerPad + 8, W - (outerPad + 8) * 2, H - (outerPad + 8) * 2, 14);
      ctx.stroke();    }

    // 3. Champion Artwork Window — UV layout locked for G-Buffer POM
    const artX = 32;
    const artY = 34;
    const artW = W - 64;
    const artH = 516;
    const artR = 14;

    ctx.save();
    roundPath(ctx, artX, artY, artW, artH, artR);
    ctx.clip();

    if (loadedImg) {
      coverDraw(ctx, loadedImg, artX, artY, artW, artH, 0.22);
    } else {
      const placeholder = ctx.createLinearGradient(artX, artY, artX, artY + artH);
      placeholder.addColorStop(0, "#102820");
      placeholder.addColorStop(1, "#081410");
      ctx.fillStyle = placeholder;
      ctx.fillRect(artX, artY, artW, artH);
    }

    const edgeShade = ctx.createLinearGradient(0, artY + artH - 68, 0, artY + artH);
    edgeShade.addColorStop(0, "rgba(6, 12, 10, 0)");
    edgeShade.addColorStop(1, rarity === "elder" ? "rgba(8, 6, 2, 0.55)" : "rgba(6, 12, 10, 0.42)");
    ctx.fillStyle = edgeShade;
    ctx.fillRect(artX, artY + artH - 68, artW, 68);
    ctx.restore();

    if (rarity === "rare") {
      ctx.strokeStyle = "rgba(18, 48, 34, 0.9)";
      ctx.lineWidth = 6;
      roundPath(ctx, artX - 2, artY - 2, artW + 4, artH + 4, artR + 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(126, 222, 176, 0.9)";
      ctx.lineWidth = 2.2;
      roundPath(ctx, artX, artY, artW, artH, artR);
      ctx.stroke();
      ctx.strokeStyle = "rgba(226, 180, 58, 0.7)";
      ctx.lineWidth = 1.2;
      roundPath(ctx, artX + 4, artY + 4, artW - 8, artH - 8, artR - 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = rarity === "ultra" || rarity === "s" || rarity === "elder"
        ? "rgba(247, 224, 150, 0.9)"
        : rarity === "wild"
          ? hex
          : "rgba(184, 146, 58, 0.7)";
      ctx.lineWidth = rarity === "s" || rarity === "ultra" || rarity === "elder" ? 3 : 2;
      roundPath(ctx, artX, artY, artW, artH, artR);
      ctx.stroke();
    }

    if (rarity === "ultra" || rarity === "s" || rarity === "rare" || rarity === "elder") {
      const cColor = rarity === "rare" ? "#8ee0b4" : rarity === "elder" ? "#f0c85c" : "#f4d378";
      const pts = [
        [artX + 4, artY + 4],
        [artX + artW - 4, artY + 4],
        [artX + 4, artY + artH - 4],
        [artX + artW - 4, artY + artH - 4]
      ];
      ctx.fillStyle = cColor;
      for (const [cx, cy] of pts) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 7);
        ctx.lineTo(cx + 7, cy);
        ctx.lineTo(cx, cy + 7);
        ctx.lineTo(cx - 7, cy);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 4. Cost coin — pinned UV so the number stays razor-sharp
    const sealX = artX + artW - 30;
    const sealY = artY + 30;
    const sealR = 23;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sealX, sealY, sealR + 3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(6, 12, 10, 0.52)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sealX, sealY, sealR, 0, Math.PI * 2);
    const sealGrad = ctx.createRadialGradient(sealX - 7, sealY - 7, 3, sealX, sealY, sealR);
    if (rarity === "ultra" || rarity === "s" || rarity === "elder") {
      sealGrad.addColorStop(0, "#fff5c8");
      sealGrad.addColorStop(0.55, "#e2b43a");
      sealGrad.addColorStop(1, "#8c5c12");
    } else if (rarity === "rare") {
      sealGrad.addColorStop(0, "#e8fff2");
      sealGrad.addColorStop(0.55, "#4cbe86");
      sealGrad.addColorStop(1, "#1d5a3e");
    } else if (rarity === "common") {
      sealGrad.addColorStop(0, "#fff4cc");
      sealGrad.addColorStop(0.55, "#d4ae4a");
      sealGrad.addColorStop(1, "#8a6820");
    } else {
      sealGrad.addColorStop(0, "#21362d");
      sealGrad.addColorStop(1, "#0a1712");
    }
    ctx.fillStyle = sealGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rarity === "wild" ? hex : "rgba(255, 245, 212, 0.88)";
    ctx.stroke();

    ctx.fillStyle = rarity === "wild" ? "#f4ead2" : "#1a1306";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "650 25px Fraunces, Georgia, serif";
    ctx.fillText(String(card.price), sealX, sealY + 1);
    ctx.restore();

    // House gem / emblem
    ctx.save();
    ctx.beginPath();
    ctx.arc(artX + 24, artY + 24, 10, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255, 248, 226, 0.88)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(artX + 24, artY + 24, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 248, 226, 0.55)";
    ctx.fill();
    ctx.restore();

    // 5. Sculpted metadata footer
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    ctx.strokeStyle = isDarkStock
      ? "rgba(244, 224, 168, 0.28)"
      : "rgba(184, 146, 58, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(46, 560);
    ctx.lineTo(W - 46, 560);
    ctx.stroke();

    ctx.fillStyle = isDarkStock ? "#f7efe0" : "#181208";
    ctx.font = "650 52px Fraunces, Georgia, serif";
    ctx.fillText(card.name, W / 2, 604);

    const rarityText = RARITY_LABEL[rarity] || "COMMON";
    const multText = SHORT_MULT[rarity] || "×1";

    if (rarity === "elder") {
      loadCardChrome();
      paintElderCrest(ctx, W / 2, 508);
    } else if (rarity === "wild") {
      paintRaritySigil(ctx, 78, 636, rarity, hex);
      ctx.font = "600 15px Outfit, system-ui, sans-serif";
      ctx.fillStyle = hex;
      ctx.textAlign = "left";
      ctx.fillText(rarityText, 94, 641);
      paintWildEmblem(ctx, W / 2 + 28, 636, hex);
      paintMultBadge(ctx, W - 72, 636, multText, rarity);
    } else {
      paintRaritySigil(ctx, 86, 636, rarity, hex);
      ctx.font = "600 15px Outfit, system-ui, sans-serif";
      ctx.fillStyle = rarity === "ultra"
        ? "#f7d978"
        : rarity === "s"
          ? "#f2cb5e"
          : rarity === "rare"
            ? "#8ee0b4"
            : "#3d2e14";
      ctx.textAlign = "left";
      ctx.fillText(rarityText, 102, 641);
      paintMultBadge(ctx, W - 78, 636, multText, rarity);
    }

    ctx.textAlign = "center";
    ctx.font = "600 13px Outfit, system-ui, sans-serif";
    ctx.fillStyle = isDarkStock ? "rgba(244, 234, 210, 0.82)" : "rgba(36, 26, 12, 0.9)";
    const houseY = keepsake ? (rarity === "elder" ? 666 : 654) : 678;
    drawTrackedText(ctx, card.teamName.toUpperCase(), W / 2, houseY, 2.6);
    if (keepsake) {
      ctx.font = "600 11px Outfit, system-ui, sans-serif";
      ctx.fillStyle = isDarkStock ? "rgba(226, 180, 58, 0.88)" : "rgba(92, 68, 24, 0.92)";
      drawTrackedText(ctx, "CARIBBEAN ESTATES  2026", W / 2, rarity === "elder" ? 686 : 676, 2.0);
    }
    ctx.restore();
}

function paintCardFaceTexture(card) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 716;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  let loadedImg = null;
  const draw = () => {
    paintCardFace(ctx, card, loadedImg, false);
    texture.needsUpdate = true;
  };

  whenFontsReady(draw);
  draw();
  cardChromeWaiters.push(draw);

  if (card.art) {
    loadArtQueued(card.art, (img) => {
      loadedImg = img;
      draw();
    });
  }
  if ((card.rarity || "") === "elder") loadCardChrome();

  return texture;
}

function loadImageOnce(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function fontsReadyPromise() {
  return new Promise((resolve) => whenFontsReady(resolve));
}

export async function downloadCardKeepsake(card) {
  if (!card) return false;
  await fontsReadyPromise();
  loadCardChrome();
  const [img] = await Promise.all([
    loadImageOnce(card.art),
    (card.rarity || "") === "elder" ? loadImageOnce(ELDER_CREST).then((crest) => {
      if (crest) elderCrestImg = crest;
    }) : Promise.resolve()
  ]);
  const scale = 3;
  const canvas = document.createElement("canvas");
  canvas.width = 512 * scale;
  canvas.height = 716 * scale;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.scale(scale, scale);
  paintCardFace(ctx, card, img, true);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return false;
  const rarity = (card.rarity || "common").replace(/\s+/g, "-");
  const safeName = String(card.name || "champion").replace(/[^a-z0-9]+/gi, "-");
  const filename = `${safeName}-${rarity}-caribbean-estates-2026.png`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

function drawTrackedText(ctx, text, cx, y, spacing) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((sum, w) => sum + w, 0) + spacing * Math.max(0, chars.length - 1);
  let x = cx - total / 2;
  ctx.textAlign = "left";
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], x, y);
    x += widths[i] + spacing;
  }
  ctx.textAlign = "center";
}

function paintCardBackTexture() {
  const W = 512;
  const H = 716;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const draw = () => {
    loadCardChrome();
    if (luxuryBackImg?.naturalWidth) {
      coverDraw(ctx, luxuryBackImg, 0, 0, W, H, 0.5);
      texture.needsUpdate = true;
      return;
    }
    const bg = ctx.createRadialGradient(W / 2, H / 2, 24, W / 2, H / 2, 470);
    bg.addColorStop(0, "#16382a");
    bg.addColorStop(0.58, "#0a1c15");
    bg.addColorStop(1, "#030907");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    paintPaperTooth(ctx, W, H, 0.038, true);

    const goldFrame = ctx.createLinearGradient(0, 0, W, H);
    goldFrame.addColorStop(0, "#fff1c0");
    goldFrame.addColorStop(0.4, "#e2b43a");
    goldFrame.addColorStop(1, "#8a5a10");
    ctx.strokeStyle = goldFrame;
    ctx.lineWidth = 7;
    roundPath(ctx, 20, 20, W - 40, H - 40, 20);
    ctx.stroke();
    ctx.strokeStyle = "rgba(243, 217, 138, 0.5)";
    ctx.lineWidth = 1.6;
    roundPath(ctx, 34, 34, W - 68, H - 68, 14);
    ctx.stroke();
    ctx.strokeStyle = "rgba(226, 180, 58, 0.28)";
    ctx.lineWidth = 1;
    roundPath(ctx, 44, 44, W - 88, H - 88, 12);
    ctx.stroke();

    const cx = W / 2;
    const cy = H / 2;

    // Engraved gold guilloche: overlapping hypotrochoid rings
    ctx.save();
    ctx.translate(cx, cy);
    for (let ring = 0; ring < 7; ring += 1) {
      const R = 78 + ring * 16;
      const r = 11 + (ring % 3) * 3;
      const d = 18 + ring * 2;
      ctx.beginPath();
      ctx.strokeStyle = `rgba(226, 180, 58, ${0.16 + ring * 0.025})`;
      ctx.lineWidth = 1;
      for (let t = 0; t <= Math.PI * 2 + 0.02; t += 0.035) {
        const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
        const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
        if (t === 0) ctx.moveTo(x * 0.92, y * 0.92);
        else ctx.lineTo(x * 0.92, y * 0.92);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(226, 180, 58, 0.38)";
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 32; i += 1) {
      const a = (i / 32) * Math.PI * 2;
      const r1 = 96;
      const r2 = i % 2 === 0 ? 198 : 154;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.fillStyle = "#07140f";
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = goldFrame;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(243, 217, 138, 0.55)";
    ctx.stroke();

    const houses = ["#e2b43a", "#3d7ec4", "#d4534c", "#1f9a90"];
    houses.forEach((col, i) => {
      const a = (i * Math.PI) / 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * 156;
      const y = cy + Math.sin(a) * 156;
      ctx.beginPath();
      ctx.moveTo(x, y - 11);
      ctx.lineTo(x + 8, y);
      ctx.lineTo(x, y + 11);
      ctx.lineTo(x - 8, y);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 244, 210, 0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    ctx.fillStyle = "#f4e2b2";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "650 68px Fraunces, Georgia, serif";
    ctx.fillText("CE", cx, cy + 2);

    ctx.font = "600 15px Outfit, system-ui, sans-serif";
    ctx.fillStyle = "rgba(226, 180, 58, 0.86)";
    drawTrackedText(ctx, "PORT EDWARD", cx, H - 68, 3.6);
    drawTrackedText(ctx, "MMXXVI", cx, 78, 4.2);

    texture.needsUpdate = true;
  };

  whenFontsReady(draw);
  draw();
  cardChromeWaiters.push(draw);
  loadCardChrome();
  return texture;
}

function paintSealedPackTexture() {
  const W = 640;
  const H = 900;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const draw = () => {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#102c20");
    bg.addColorStop(0.5, "#091b14");
    bg.addColorStop(1, "#0d251b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Top & bottom metallic crimped foil bands
    const crimpGrad = ctx.createLinearGradient(0, 0, W, 0);
    crimpGrad.addColorStop(0, "#9b6d16");
    crimpGrad.addColorStop(0.25, "#f5db8c");
    crimpGrad.addColorStop(0.5, "#d8a42f");
    crimpGrad.addColorStop(0.75, "#fff0bd");
    crimpGrad.addColorStop(1, "#8f6112");
    ctx.fillStyle = crimpGrad;
    ctx.fillRect(0, 0, W, 46);
    ctx.fillRect(0, H - 46, W, 46);

    // Subtle crimp ridges
    ctx.fillStyle = "rgba(18, 12, 4, 0.28)";
    for (let x = 10; x < W; x += 14) {
      ctx.fillRect(x, 0, 4, 46);
      ctx.fillRect(x, H - 46, 4, 46);
    }

    // Four house silk ribbons woven cleanly near top and bottom
    const bands = ["#e2b43a", "#3d7ec4", "#d4534c", "#1f9a90"];
    bands.forEach((color, idx) => {
      ctx.fillStyle = color;
      ctx.fillRect(46, 76 + idx * 14, W - 92, 6);
      ctx.fillRect(46, H - 124 + idx * 14, W - 92, 6);
    });

    // Double gold foil border
    ctx.strokeStyle = "#f0cf72";
    ctx.lineWidth = 6;
    roundPath(ctx, 34, 60, W - 68, H - 120, 20);
    ctx.stroke();
    ctx.strokeStyle = "rgba(243, 217, 138, 0.35)";
    ctx.lineWidth = 2;
    roundPath(ctx, 48, 74, W - 96, H - 148, 14);
    ctx.stroke();

    // Subtle sunburst medallion behind title
    const cx = W / 2;
    const cy = 438;
    const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, 220);
    halo.addColorStop(0, "rgba(226, 180, 58, 0.24)");
    halo.addColorStop(1, "rgba(226, 180, 58, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(40, 180, W - 80, 520);

    ctx.strokeStyle = "rgba(240, 207, 114, 0.26)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124);
      ctx.lineTo(cx + Math.cos(a) * (i % 2 ? 176 : 210), cy + Math.sin(a) * (i % 2 ? 176 : 210));
      ctx.stroke();
    }

    // Center typography
    ctx.fillStyle = "#f7efdb";
    ctx.textAlign = "center";
    ctx.font = "650 86px Fraunces, Georgia, serif";
    ctx.fillText("The", cx, 396);
    ctx.fillText("table", cx, 482);

    ctx.font = "600 22px Outfit, system-ui, sans-serif";
    ctx.fillStyle = "#e6be4c";
    drawTrackedText(ctx, "WAX SEAL LOCK-IN", cx, 558, 4.2);

    ctx.font = "500 20px Outfit, system-ui, sans-serif";
    ctx.fillStyle = "rgba(244, 234, 210, 0.65)";
    drawTrackedText(ctx, "PORT EDWARD", cx, 616, 3.6);

    texture.needsUpdate = true;
  };

  whenFontsReady(draw);
  draw();
  return texture;
}

const FACE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewTangent;
  varying vec3 vViewBitangent;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    vViewTangent = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
    vViewBitangent = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
    gl_Position = projectionMatrix * mvPos;
  }
`;

// banana-relight-card inspired Physical Relighting + 3D POM + Self-Shadow + SAR Etch + Optical Loupe Shader
const FACE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform sampler2D uGBuf;
  uniform float uHasGBuf;
  uniform float uRarity;
  uniform float uTime;
  uniform vec3 uTeamColor;
  uniform float uHover;
  uniform vec2 uTilt;
  uniform float uIsLoupe;
  uniform float uWavePos;
  uniform float uReveal;
  uniform vec3 uLoupe;
  uniform float uMotion;

  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewTangent;
  varying vec3 vViewBitangent;
  varying vec3 vViewPos;

  const float PI = 3.14159265;
  const vec2 ART_MIN = vec2(0.0625, 0.23184);
  const vec2 ART_SIZE = vec2(0.875, 0.72067);
  const float CROP_BOT = 0.106205;
  const float CROP_VIS = 0.863839;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec3 holoSpectrum(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }

  // Half-texel guarded G-Buffer samplers (left = OpenGL normal RGB, right = R:Depth, G:Mask, B:Bevel)
  vec2 gLeftUv(vec2 uv) {
    vec2 c = clamp(uv, vec2(0.005, 0.004), vec2(0.995, 0.996));
    return vec2(c.x * 0.5, c.y);
  }
  vec2 gRightUv(vec2 uv) {
    vec2 c = clamp(uv, vec2(0.005, 0.004), vec2(0.995, 0.996));
    return vec2(0.5 + c.x * 0.5, c.y);
  }

  vec3 sampleGBufNormal(vec2 imgUv) { return texture2D(uGBuf, gLeftUv(imgUv)).rgb; }
  vec3 sampleGBufAux(vec2 imgUv)    { return texture2D(uGBuf, gRightUv(imgUv)).rgb; }
  float sampleDepth(vec2 imgUv)     { return texture2D(uGBuf, gRightUv(imgUv)).r; }

  // Cook-Torrance GGX Microfacet Specular BRDF
  float ggxSpecular(vec3 N, vec3 V, vec3 L, float roughness) {
    vec3 H = normalize(V + L);
    float NdotH = max(dot(N, H), 0.0);
    float NdotV = max(dot(N, V), 0.001);
    float NdotL = max(dot(N, L), 0.001);
    float a = roughness * roughness;
    float a2 = a * a;
    float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
    float D = a2 / (PI * denom * denom + 1e-5);
    float k = (roughness + 1.0) * (roughness + 1.0) * 0.125;
    float Gv = NdotV / (NdotV * (1.0 - k) + k);
    float Gl = NdotL / (NdotL * (1.0 - k) + k);
    return (D * Gv * Gl) / (4.0 * NdotV * NdotL + 0.001);
  }

  float F_Schlick(float cosTheta, float f0) {
    return f0 + (1.0 - f0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
  }

  // Analytical studio softbox lightformer reflections for engraved outer frame & metallic foil bevels
  vec3 sampleStudioSoftboxes(vec3 R, float sharpness) {
    float s1 = exp(-pow(R.x * 1.15 - R.y * 0.42 + 0.18, 2.0) * sharpness)
             * smoothstep(-0.35, 0.55, R.y + 0.25)
             * smoothstep(-0.1, 0.55, R.z);
    float s2 = exp(-pow(R.x * 0.65 + R.y * 1.25 - 0.55, 2.0) * (sharpness * 1.65))
             * smoothstep(-0.2, 0.5, R.z);
    float s3 = exp(-pow(R.x * 0.95 - R.y * 0.82 - 0.58, 2.0) * (sharpness * 1.15))
             * smoothstep(-0.2, 0.5, R.z);
    return vec3(1.0, 0.95, 0.84) * s1 * 1.05
         + vec3(1.0, 0.87, 0.58) * s2 * 0.88
         + vec3(0.68, 0.84, 1.0) * s3 * 0.52;
  }

  // Parallax Occlusion Mapping (centered zero-plane pivot + linear raymarch + 5-step binary refinement + edge guard)
  vec2 parallaxOcclusion(vec2 imgUv, vec2 artUv, vec3 viewDir, float depthAmp, float sealPin, out float hitDepth) {
    float edgeDist = min(min(artUv.x, 1.0 - artUv.x), min(artUv.y, 1.0 - artUv.y));
    float borderGuard = smoothstep(0.0, 0.062, edgeDist) * (1.0 - sealPin);
    float amp = depthAmp * borderGuard;
    if (amp < 0.0005 || uHasGBuf < 0.5) {
      hitDepth = sampleDepth(imgUv);
      return imgUv;
    }

    vec2 maxShift = (viewDir.xy / max(viewDir.z, 0.52)) * amp;
    vec2 startUv = imgUv + maxShift * 0.55;
    vec2 endUv   = imgUv - maxShift * 0.45;
    float steps = uIsLoupe > 0.5 ? 20.0 : 10.0;
    vec2 deltaUv = (endUv - startUv) / steps;

    float curLayer = 1.0;
    float layerStep = 1.0 / steps;
    vec2 curUv = startUv;
    float curH = sampleDepth(curUv);

    for (int i = 0; i < 20; i++) {
      if (float(i) >= steps || curLayer <= curH) break;
      curUv += deltaUv;
      curLayer -= layerStep;
      curH = sampleDepth(curUv);
    }

    vec2 loUv = curUv - deltaUv;
    vec2 hiUv = curUv;
    float loL = curLayer + layerStep;
    float hiL = curLayer;
    for (int j = 0; j < 5; j++) {
      vec2 midUv = 0.5 * (loUv + hiUv);
      float midL = 0.5 * (loL + hiL);
      float midH = sampleDepth(midUv);
      if (midL > midH) { loUv = midUv; loL = midL; }
      else             { hiUv = midUv; hiL = midL; }
    }

    vec2 finalUv = 0.5 * (loUv + hiUv);
    hitDepth = sampleDepth(finalUv);
    return clamp(finalUv, vec2(0.004), vec2(0.996));
  }

  // Smooth 10-step clamped penumbra relief self-shadowing toward dynamic spotlight
  float reliefShadow(vec2 imgUv, float baseH, vec3 lightDir, float depthAmp, float strength) {
    if (strength <= 0.001 || depthAmp <= 0.001 || uHasGBuf < 0.5) return 1.0;
    vec2 rayDir = lightDir.xy / max(lightDir.z, 0.55);
    float rayLen = length(rayDir);
    if (rayLen > 1.35) rayDir *= (1.35 / rayLen);
    vec2 stepUv = rayDir * min(depthAmp, 0.085) * 0.058;
    float occ = 0.0;
    float wSum = 0.0;
    for (int i = 1; i <= 10; i++) {
      float fi = float(i);
      float t = fi / 10.0;
      float sH = sampleDepth(imgUv + stepUv * fi);
      float rayH = baseH + max(lightDir.z, 0.45) * (t * 0.24);
      float diff = sH - rayH;
      float w = 1.0 - t * 0.72;
      occ += smoothstep(0.012, 0.22, diff) * w;
      wSum += w;
    }
    float softOcc = clamp((occ / max(wSum, 0.001)) * 1.45, 0.0, 1.0);
    return clamp(1.0 - softOcc * strength, 0.36, 1.0);
  }

  // Multi-layer Cosmos 4-Point Starlight Glitter
  float cosmosSparkle(vec2 uv, vec2 tilt, float mask, float aspect) {
    float stars = 0.0;
    vec2 aspUv = vec2(uv.x * aspect, uv.y);
    vec2 aspTilt = vec2(tilt.x * aspect, tilt.y);
    for (int layer = 0; layer < 2; layer++) {
      float fl = float(layer);
      vec2 grid = (aspUv + aspTilt * (0.048 + fl * 0.036)) * (34.0 + fl * 26.0);
      vec2 id = floor(grid);
      vec2 f = fract(grid) - 0.5;
      float rnd = hash21(id + fl * 17.3);
      vec2 off = vec2(hash21(id * 1.7 + 3.1), hash21(id * 2.3 + 9.7)) - 0.5;
      vec2 p = f - off * 0.55;
      float d = length(p);
      float crossFlare = exp(-abs(p.x) * 30.0) * exp(-abs(p.y) * 6.0)
                       + exp(-abs(p.y) * 30.0) * exp(-abs(p.x) * 6.0);
      float core = smoothstep(0.15, 0.0, d);
      float twinkle = pow(0.5 + 0.5 * sin(rnd * 25.0 + tilt.x * 11.0 - tilt.y * 9.0 + uTime * 1.5), 5.0);
      stars += step(0.76, rnd) * (core + crossFlare * 0.64) * twinkle;
    }
    return stars * mix(1.0, 0.28, mask);
  }

  // Vintage Collector Cosmos Holo Bokeh Discs (floating in background depth plane)
  float cosmosOrbs(vec2 uv, vec2 tilt, float mask, float aspect) {
    vec2 aspUv = vec2(uv.x * aspect, uv.y);
    vec2 grid = (aspUv + vec2(tilt.x * aspect, tilt.y) * 0.064) * 14.0;
    vec2 id = floor(grid);
    vec2 f = fract(grid) - 0.5;
    float rnd = hash21(id + 41.7);
    vec2 off = (vec2(hash21(id * 2.1 + 1.3), hash21(id * 1.4 + 8.9)) - 0.5) * 0.40;
    float rad = 0.14 + 0.16 * hash21(id + 9.2);
    float d = length(f - off);
    float disc = smoothstep(rad, rad - 0.035, d);
    float catchAng = pow(0.5 + 0.5 * sin(rnd * 19.0 + tilt.x * 9.5 - tilt.y * 8.0), 3.2);
    return step(0.56, rnd) * disc * catchAng * (1.0 - mask * 0.82);
  }

  // Tactile Japanese SAR Topographic Silk Relief Grain (Nyquist-safe contour shimmer + fine grooves under 2.38x Loupe)
  float sarMicroEtch(vec2 uv, float depth, vec2 nXY, float aspect, float inLens, vec2 tilt) {
    vec2 eUv = vec2(uv.x * aspect, uv.y);
    float tiltFade = 1.0 - 0.58 * clamp(length(tilt) * 0.46, 0.0, 1.0);
    float flow1 = eUv.x * 0.78 + eUv.y * 0.56 + 0.055 * sin(eUv.y * 8.5 + eUv.x * 5.0) + depth * 0.52 + dot(nXY, vec2(0.08, -0.07));
    float flow2 = eUv.x * 0.52 - eUv.y * 0.82 + 0.045 * cos(eUv.x * 7.5 - eUv.y * 6.0) - depth * 0.38;
    float silk = (0.5 + 0.5 * sin(flow1 * 116.0)) * 0.65 + (0.5 + 0.5 * sin(flow2 * 102.0)) * 0.35;
    float fineGroove = 0.5 + 0.5 * sin(flow1 * 260.0 + dot(nXY, vec2(4.0, -3.5)));
    float pattern = mix(silk * tiltFade, mix(silk, fineGroove, 0.65), inLens);
    float reliefWeight = mix(0.26, 1.0, smoothstep(0.08, 0.52, length(nXY)));
    return pattern * reliefWeight;
  }

  // Procedural emboss / deboss relief heightfield for outer border frame, inner window mat, cost seal & house gem
  float frameRelief(vec2 uv) {
    float outerBox = max(abs(uv.x - 0.5) * 2.0, abs(uv.y - 0.5) * 2.0);
    float outerRidge = exp(-pow((outerBox - 0.935) * 42.0, 2.0));
    float dxArt = max(0.0625 - uv.x, uv.x - 0.9375);
    float dyArt = max(0.232 - uv.y, uv.y - 0.952);
    float artBevel = -exp(-pow(max(dxArt, dyArt) * 70.0, 2.0)) * 0.85;
    vec2 sealDelta = (uv - vec2(0.879, 0.911)) * vec2(1.0, 1.4);
    float sealDist = length(sealDelta);
    float sealDome = smoothstep(0.056, 0.036, sealDist) * 0.9 + exp(-pow((sealDist - 0.046) * 85.0, 2.0)) * 0.7;
    vec2 gemDelta = (uv - vec2(0.109, 0.919)) * vec2(1.0, 1.4);
    float gemDome = smoothstep(0.025, 0.008, length(gemDelta)) * 0.8;
    return outerRidge * 0.75 + artBevel + sealDome + gemDome;
  }

  float elderVeins(vec2 uv, vec2 tilt, float t) {
    vec2 p = uv * vec2(6.4, 9.2) + tilt * 0.42;
    float n = sin(p.x * 1.65 + sin(p.y * 2.15 + t * 0.35));
    n += sin(p.y * 1.95 - p.x * 1.05 + t * 0.22);
    float v = abs(sin(n * 2.35 + p.x * 2.8 + tilt.x * 1.4));
    float filigree = pow(1.0 - v, 9.0);
    float weave = pow(abs(sin((uv.x * 18.0 + uv.y * 11.0) + tilt.y * 2.0 + t * 0.18)), 18.0);
    return clamp(filigree * 0.82 + weave * 0.28, 0.0, 1.0);
  }

  float elderEmbers(vec2 uv, float t, vec2 tilt, float motion) {
    float acc = 0.0;
    float drift = t * motion;
    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      vec2 seed = vec2(hash21(vec2(fi, 2.4)), hash21(vec2(fi, 8.1)));
      vec2 pos = fract(seed + vec2(drift * (0.010 + seed.x * 0.018), drift * (0.016 + seed.y * 0.014)) + tilt * 0.035);
      vec2 dlt = (uv - pos) * vec2(0.72, 1.0);
      float d = dot(dlt, dlt);
      float twinkle = 0.45 + 0.55 * sin(drift * 2.4 + fi * 1.7);
      acc += exp(-d * 2100.0) * twinkle;
    }
    return acc;
  }

  float fireflyGlints(vec2 uv, vec2 tilt, float t, float motion) {
    float acc = 0.0;
    float drift = t * motion;
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      vec2 seed = vec2(hash21(vec2(fi, 4.8)), hash21(vec2(fi, 1.9)));
      vec2 pos = fract(seed + vec2(sin(drift * 0.35 + fi) * 0.04, drift * 0.012) + tilt * 0.02);
      float d = length((uv - pos) * vec2(0.75, 1.0));
      float pulse = pow(0.5 + 0.5 * sin(drift * 3.1 + fi * 2.2 + tilt.x * 4.0), 6.0);
      acc += smoothstep(0.028, 0.0, d) * pulse;
    }
    return acc;
  }

  void main() {
    float cardAspect = 0.715;
    // Optional 2.38x Optical Jeweler's Loupe UV magnification (active inside 3D Loupe when toggled)
    vec2 baseUv = vUv;
    float lensOpen = clamp(uLoupe.z, 0.0, 1.0);
    float lensR = 0.215 * lensOpen;
    vec2 dLensVec = vec2((vUv.x - uLoupe.x) * cardAspect, vUv.y - uLoupe.y);
    float rLens = length(dLensVec);
    float inLens = 0.0;
    if (lensOpen > 0.005 && rLens < lensR) {
      inLens = 1.0;
      float rNorm = rLens / max(lensR, 0.001);
      float magInv = mix(0.41, 0.465, rNorm * rNorm);
      baseUv = clamp(uLoupe.xy + (vUv - uLoupe.xy) * magInv, vec2(0.006), vec2(0.994));
    }

    // Region masks matching paintCardFaceTexture UV layout
    float artX = smoothstep(0.059, 0.068, baseUv.x) * (1.0 - smoothstep(0.932, 0.941, baseUv.x));
    float artY = smoothstep(0.228, 0.237, baseUv.y) * (1.0 - smoothstep(0.948, 0.956, baseUv.y));
    float inArt = artX * artY;
    float inFrame = clamp(1.0 - inArt, 0.0, 1.0);
    float inNameplate = (1.0 - smoothstep(0.205, 0.23, baseUv.y)) * smoothstep(0.045, 0.075, baseUv.y)
                      * smoothstep(0.08, 0.14, baseUv.x) * (1.0 - smoothstep(0.86, 0.92, baseUv.x));
    float borderEdge = clamp(inFrame - inNameplate * 0.86, 0.0, 1.0);

    // Pin stamped cost seal & house gem so numbers stay razor-sharp while painting glides in 3D behind them
    float sealDist = length((baseUv - vec2(0.879, 0.911)) * vec2(1.0, 1.4));
    float gemDist  = length((baseUv - vec2(0.109, 0.919)) * vec2(1.0, 1.4));
    float sealPin  = clamp(smoothstep(0.068, 0.048, sealDist) + smoothstep(0.036, 0.022, gemDist), 0.0, 1.0);

    // Tangent-space perspective view vector driven by physical card rotation + hover tilt
    vec2 artUv = clamp((baseUv - ART_MIN) / ART_SIZE, vec2(0.0), vec2(1.0));
    vec2 imgUv = vec2(artUv.x, CROP_BOT + artUv.y * CROP_VIS);
    vec2 tilt = clamp(uTilt, vec2(-1.45), vec2(1.45));
    vec2 centered = artUv - 0.5;
    vec3 camPos = vec3(-tilt.x * 1.12, tilt.y * 1.12, 1.25);
    vec3 Vtan = normalize(camPos - vec3(centered.x * 0.42 * 0.75, centered.y * 0.42, 0.0));

    // Per-rarity POM depth amplitude (stronger in Loupe, crisp on table)
    float tierDepth = uRarity >= 4.5 ? 0.072
                    : uRarity >= 3.5 ? 0.066
                    : uRarity >= 2.5 ? 0.060
                    : uRarity >= 1.5 ? 0.052
                    : uRarity >= 0.5 ? 0.052
                    : 0.036;
    float pomDepth = tierDepth * mix(0.62, 1.0, uIsLoupe) * inArt;

    float hitDepth = 0.5;
    vec2 pomImgUv = parallaxOcclusion(imgUv, artUv, Vtan, pomDepth, sealPin, hitDepth);
    vec2 pomArtUv = vec2(pomImgUv.x, (pomImgUv.y - CROP_BOT) / CROP_VIS);
    vec2 pomFaceUv = mix(baseUv, ART_MIN + clamp(pomArtUv, vec2(0.002), vec2(0.998)) * ART_SIZE, inArt * (1.0 - sealPin));

    // Decode linear texture sample back to perceptual sRGB so banana-relight-card glare-free sculpting preserves 1:1 oil pigment color!
    vec4 texPom = texture2D(uMap, pomFaceUv);
    vec4 texFlat = texture2D(uMap, baseUv);
    vec3 albedo = pow(max(texPom.rgb, vec3(0.0)), vec3(1.0 / 2.2));
    vec3 flat2D = pow(max(texFlat.rgb, vec3(0.0)), vec3(1.0 / 2.2));

    // Sample calibrated G-Buffer (normal, depth, foreground subject mask, bevel)
    vec3 rawN = sampleGBufNormal(pomImgUv);
    vec3 aux  = sampleGBufAux(pomImgUv);
    float mask = mix(0.5, aux.g, uHasGBuf);

    float normalScale = uRarity >= 4.5 ? 1.38 : uRarity >= 3.5 ? 1.32 : uRarity >= 2.5 ? 1.22 : uRarity >= 1.5 ? 1.28 : uRarity >= 0.5 ? 1.10 : 0.92;
    vec3 N_art = normalize(vec3((rawN.xy * 2.0 - 1.0) * normalScale, max(rawN.z * 2.0 - 1.0, 0.22)));

    // Outer frame & cost seal embossed normal
    float eps = 0.0032;
    float hF = frameRelief(baseUv);
    float dFx = (frameRelief(baseUv + vec2(eps, 0.0)) - hF) / eps;
    float dFy = (frameRelief(baseUv + vec2(0.0, eps)) - hF) / eps;
    float fStrength = uRarity >= 4.5 ? 0.030 : uRarity >= 1.5 ? 0.026 : uRarity > 0.5 ? 0.022 : 0.016;
    vec3 N_frame = normalize(vec3(-dFx * fStrength, -dFy * fStrength, 1.0));

    float artActive = inArt * (1.0 - sealPin) * uHasGBuf;
    vec3 N = normalize(mix(N_frame, N_art, artActive));

    // Dynamic spotlight orbits with card tilt + gentle gallery lantern drift
    vec3 lightPos = vec3(
      -0.46 + tilt.x * 1.15 + sin(uTime * 0.45) * 0.12,
      0.58 - tilt.y * 0.95 + cos(uTime * 0.35) * 0.08,
      1.35
    );
    vec3 surfPos = vec3(centered.x * 1.5, centered.y * 2.0, (hitDepth - 0.45) * 0.42 * artActive);
    vec3 toLight = lightPos - surfPos;
    float dist = length(toLight);
    vec3 L = toLight / max(dist, 0.001);
    vec3 H = normalize(Vtan + L);

    float atten = 1.0 / (1.0 + 0.18 * dist * dist);
    float spotBeam = smoothstep(2.6, 0.15, dist) * 0.62 + 0.38;
    float NdotL = max(dot(N, L), 0.0);
    float ndh = max(dot(N, H), 0.0);
    float ndotv = clamp(dot(N, Vtan), 0.001, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.0);

    // Relief self-shadowing inside art window
    float shadowStr = uRarity >= 1.5 ? 0.60 : uRarity >= 0.5 ? 0.48 : 0.36;
    float shadow = mix(1.0, reliefShadow(pomImgUv, hitDepth, L, pomDepth, shadowStr), artActive);

    // Glare-free perceptual guards (banana-relight-card inkGuard, hiGuard & porcelain/warm skinGuard!)
    float luma = dot(albedo, vec3(0.299, 0.587, 0.114));
    float maxC = max(albedo.r, max(albedo.g, albedo.b));
    float minC = min(albedo.r, min(albedo.g, albedo.b));
    float sat  = (maxC - minC) / (maxC + 0.001);
    float slopeMag  = length(N.xy);
    float bevelMask = smoothstep(0.14, 0.66, slopeMag);
    float inkGuard  = smoothstep(0.045, 0.23, luma);
    float hiGuard   = 1.0 - smoothstep(0.79, 0.97, luma) * 0.78;

    float skinHue = step(albedo.g, albedo.r) * step(albedo.b, albedo.g)
                  * (1.0 - smoothstep(0.14, 0.36, albedo.r - albedo.b))
                  * smoothstep(0.32, 0.84, luma);
    float skinGuard  = clamp(skinHue * (1.0 - smoothstep(0.18, 0.38, slopeMag)), 0.0, 1.0);
    float specSafety = 1.0 - skinGuard * 0.82;

    // Angle-awakened intensity: crystal-clear painting at 0° rest, ignites dramatically as you tilt!
    float tiltMag = length(tilt);
    float angleWake = smoothstep(0.03, 0.44, tiltMag + uHover * 0.24);
    float diag = dot(pomArtUv, vec2(0.72, 0.69));
    float normalWarp = dot(N.xy, vec2(0.72, -0.58));
    float phase = diag * 1.55 + normalWarp * 0.80 + tilt.x * 1.48 - tilt.y * 1.18;

    vec3 lightColor = vec3(1.0, 0.95, 0.84);
    vec3 rimColor = mix(uTeamColor, vec3(1.0, 0.96, 0.86), 0.12);
    vec3 rimDir = normalize(vec3(-lightPos.x, -lightPos.y * 0.55, 0.65));
    float rimAlign = clamp(dot(N, rimDir) * 0.5 + 0.5, 0.0, 1.0);

    // View-space reflection vector for outer frame softbox catchlights
    vec3 N0 = normalize(vViewNormal);
    vec3 Tv = normalize(vViewTangent);
    vec3 Bv = normalize(vViewBitangent);
    vec3 Vview = normalize(vViewPos);
    vec3 Nview = normalize(N0 + Tv * N.x * 0.65 + Bv * N.y * 0.65);
    vec3 Rview = reflect(-Vview, Nview);

    vec3 artCol = albedo;

    if (artActive > 0.01) {
      float relDot = dot(N, L);
      if (uRarity >= 1.5 && uRarity < 2.5) {
        // ELDER MYTHIC GOD CARD: sculptural portrait + molten gold veins + celestial halo
        float sculptDiff = smoothstep(-0.26, 0.86, relDot);
        float sculptShade = mix(0.70, 1.06, mix(0.46 + 0.54 * sculptDiff, sculptDiff, mask));
        float reliefCast = mix(1.0, shadow, mix(0.34, 0.74, mask));
        vec3 shadowTint = mix(vec3(0.90, 0.86, 0.78), vec3(1.0), reliefCast);
        float depthPop = mix(0.86, 1.06, smoothstep(0.08, 0.82, hitDepth));
        artCol = albedo * sculptShade * reliefCast * shadowTint * mix(1.0, depthPop, 0.62);

        float ridgeOnly = smoothstep(0.28, 0.74, slopeMag);
        float metalCatch = clamp(mask * ridgeOnly * 0.72, 0.0, 1.0);
        float softSpec = ggxSpecular(N, Vtan, L, 0.22) * metalCatch * NdotL * 0.30 * shadow;
        artCol += vec3(1.0, 0.90, 0.62) * min(softSpec, 0.20) * hiGuard * specSafety;

        float veins = elderVeins(pomArtUv, tilt, uTime * uMotion);
        float bgZone = 1.0 - mask * 0.78;
        vec3 molten = mix(vec3(1.0, 0.72, 0.22), vec3(1.0, 0.94, 0.70), pow(ndh, 5.0));
        artCol += molten * veins * (0.22 + 0.78 * bgZone) * (0.28 + 0.72 * angleWake) * inkGuard * hiGuard;

        vec2 haloUv = (pomArtUv - vec2(0.50, 0.46)) * vec2(0.92, 1.08);
        float haloR = length(haloUv);
        float haloRing = exp(-pow((haloR - 0.34) * 7.2, 2.0));
        float nRim = clamp(length(N.xy) * 1.15 + (1.0 - clamp(N.z, 0.0, 1.0)) * 0.85, 0.0, 1.0);
        float halo = haloRing * (0.35 + 0.65 * nRim) * (0.40 + 0.60 * mask);
        artCol += vec3(1.0, 0.84, 0.42) * halo * (0.34 + 0.40 * fresnel) * hiGuard;

        float embers = elderEmbers(baseUv, uTime, tilt, uMotion);
        artCol += vec3(1.0, 0.82, 0.38) * embers * 0.55 * hiGuard;

        float beam = exp(-pow((diag - 0.50 + tilt.x * 0.40 - tilt.y * 0.28), 2.0) * 24.0);
        artCol += molten * beam * bgZone * 0.22 * (0.18 + 0.82 * angleWake) * inkGuard * hiGuard;
      } else if (uRarity < 0.5) {
        // COMMON: classy linen museum portrait with restrained gold catchlights
        float sculptDiff = smoothstep(-0.28, 0.84, relDot);
        float sculptShade = mix(0.74, 1.04, mix(0.50 + 0.50 * sculptDiff, sculptDiff, mask));
        float reliefCast = mix(1.0, shadow, mix(0.32, 0.68, mask));
        vec3 shadowTint = mix(vec3(0.94, 0.95, 0.98), vec3(1.0), reliefCast);
        float depthPop = mix(0.90, 1.03, smoothstep(0.08, 0.82, hitDepth));
        artCol = albedo * sculptShade * reliefCast * shadowTint * mix(1.0, depthPop, 0.58);

        float ridgeOnly = smoothstep(0.34, 0.78, slopeMag);
        float metalCatch = clamp(mask * ridgeOnly * 0.22, 0.0, 1.0);
        float softSpec = ggxSpecular(N, Vtan, L, 0.34) * metalCatch * NdotL * 0.18 * shadow;
        artCol += vec3(1.0, 0.96, 0.88) * min(softSpec, 0.12) * hiGuard * specSafety;
        float linen = 0.5 + 0.5 * sin((pomArtUv.x * 92.0 + pomArtUv.y * 18.0) + N.x * 3.0);
        artCol += vec3(0.96, 0.90, 0.74) * linen * 0.035 * (1.0 - mask * 0.4);      } else {
        // COLLECTOR TCG MODE (Wild 1, Rare 3, S-Rank 4, Ultra 5)
        float diffCurve = smoothstep(-0.32, 0.86, relDot);
        float shadowMix = mix(1.0, shadow, mix(0.30, 0.82, mask));
        float lightGain = clamp(0.92 + 0.15 * atten * spotBeam, 0.92, 1.12);
        float sculpt = mix(0.68, lightGain, mix(0.54 + 0.46 * diffCurve, diffCurve, mask));
        float depthSep = mix(0.90, 1.05, smoothstep(0.08, 0.86, hitDepth));
        float bgCalm = mix(0.93, 1.0, mask);
        vec3 shadowTint = mix(vec3(0.92, 0.94, 1.0), vec3(1.0), shadowMix * (0.4 + 0.6 * diffCurve));
        artCol = albedo * sculpt * shadowMix * depthSep * bgCalm * shadowTint;

        float crispBevel = uRarity >= 4.5 ? smoothstep(0.10, 0.58, slopeMag) : bevelMask;
        float tierMetal = uRarity >= 4.5 ? 0.96 : uRarity >= 3.5 ? 0.92 : uRarity >= 2.5 ? 0.80 : 0.70;
        float metalMask = clamp(mask * (0.14 + 0.86 * crispBevel) * (0.35 + 0.65 * smoothstep(0.14, 0.74, luma)) * tierMetal, 0.0, 1.0);
        float roughness = mix(uRarity >= 4.5 ? 0.30 : 0.36, uRarity >= 4.5 ? 0.08 : 0.12, metalMask);
        float specBroad = ggxSpecular(N, Vtan, L, roughness) * metalMask;
        float specSharp = ggxSpecular(N, Vtan, L, uRarity >= 4.5 ? 0.062 : 0.085) * metalMask * crispBevel * (uRarity >= 4.5 ? 0.72 : 0.56);
        vec3 metalTint = mix(lightColor, albedo * 1.30 + vec3(0.10), 0.60);
        vec3 specContrib = (specBroad * 0.36 + specSharp * 0.48) * metalTint * NdotL * shadow * atten * 1.14;
        artCol += min(specContrib, vec3(uRarity >= 4.5 ? 0.50 : 0.42)) * inkGuard * hiGuard * specSafety;

        artCol += rimColor * fresnel * mask * (0.22 + 0.78 * crispBevel) * (0.28 + 0.72 * rimAlign) * (uRarity >= 4.5 ? 0.34 : 0.28) * hiGuard * specSafety;
        float spotUvMask = smoothstep(0.44, 0.80, sat) * smoothstep(0.30, 0.86, luma) * mask * (1.0 - skinGuard);
        if (spotUvMask > 0.01) {
          vec3 prismGlint = holoSpectrum(phase + 0.22);
          float crystalCatch = pow(ndh, 15.0) * (0.30 + 0.70 * angleWake);
          artCol += mix(vec3(1.0), prismGlint, 0.62) * crystalCatch * spotUvMask * 0.34 * hiGuard;
        }

        float microRidge = sarMicroEtch(pomArtUv, hitDepth, N.xy, 0.86, inLens, tilt);
        float bgFoilZone = 1.0 - mask * 0.82;
        float beam1 = exp(-pow((diag - 0.50 + tilt.x * 0.42 - tilt.y * 0.32), 2.0) * 26.0);
        float beam2 = exp(-pow((diag - 0.16 + tilt.x * 0.32 - tilt.y * 0.22), 2.0) * 38.0) * 0.55;

        vec3 foilGlow = vec3(0.0);
        if (uRarity >= 4.5) {
          vec3 rainbow = holoSpectrum(phase);
          rainbow = mix(vec3(dot(rainbow, vec3(0.333))), rainbow, 1.28);
          float bgRibbon = bgFoilZone * (beam1 + beam2) * 0.68;
          float heroBevelFoil = mask * crispBevel * (pow(ndh, 12.0) * 1.05 + fresnel * 0.48) * (0.35 + 0.65 * metalMask);
          float stars = cosmosSparkle(pomArtUv, tilt, mask * 0.62, 0.86);
          vec3 studioCatch = sampleStudioSoftboxes(reflect(-Vtan, N), 14.0);
          vec3 tintMix = mix(vec3(1.0), albedo * 1.32 + vec3(0.20), 0.34);
          foilGlow = rainbow * (bgRibbon + heroBevelFoil * 0.80) * tintMix
                   + mix(vec3(1.0, 0.98, 0.92), rainbow, 0.52) * stars * 1.02
                   + studioCatch * crispBevel * mask * 0.22
                   + mix(vec3(1.0, 0.95, 0.84), rainbow, 0.45) * microRidge * (beam1 * 0.55 + pow(ndh, 10.0) * 0.40) * (bgFoilZone + crispBevel * mask * 0.45) * 0.34;
        } else if (uRarity >= 3.5) {
          float fineBrushed = 0.88 + 0.12 * sin((pomArtUv.x * 118.0 - pomArtUv.y * 68.0) + N.x * 8.0);
          vec3 gold = mix(vec3(1.0, 0.78, 0.28), vec3(1.0, 0.96, 0.76), pow(ndh, 5.0));
          float goldZone = bgFoilZone * 0.50 + mask * (0.24 + 0.76 * bevelMask) * 0.92;
          float royalDiag = exp(-pow((diag - 0.48 + tilt.x * 0.55 - tilt.y * 0.40), 2.0) * 18.0);
          foilGlow = gold * ((beam1 * 0.58 + royalDiag * 0.72 + pow(ndh, 10.0) * 1.02) * fineBrushed + fresnel * bevelMask * 0.38) * goldZone
                   + mix(gold, vec3(1.0, 0.96, 0.86), 0.4) * microRidge * (beam1 + beam2 * 0.6 + royalDiag * 0.5) * goldZone * 0.30;
        } else if (uRarity >= 2.5) {
          vec3 emerald = mix(vec3(0.28, 0.86, 0.58), vec3(0.92, 0.98, 0.78), 0.5 + 0.5 * sin(phase * 1.4));
          vec3 opal = mix(emerald, holoSpectrum(phase * 0.7 + 0.08), 0.28);
          float stars = cosmosSparkle(pomArtUv, tilt, mask * 0.68, 0.86);
          float orbs  = cosmosOrbs(pomArtUv, tilt, mask, 0.86);
          float flies = fireflyGlints(pomArtUv, tilt, uTime, uMotion);
          foilGlow = mix(vec3(0.82, 1.0, 0.88), opal, 0.55) * stars * 1.05
                   + mix(opal, vec3(0.55, 0.92, 0.70), 0.40) * orbs * 0.50
                   + vec3(1.0, 0.86, 0.38) * flies * 0.85
                   + opal * (beam1 * bgFoilZone * 0.32 + fresnel * mask * bevelMask * 0.36);
        } else {
          vec3 silkTint = mix(vec3(1.0, 0.96, 0.88), uTeamColor, 0.52);
          float weave = 0.5 + 0.5 * sin((pomArtUv.x * 46.0 + pomArtUv.y * 18.0) + tilt.x * 3.0 + N.y * 4.0);
          float irid = 0.5 + 0.5 * sin(phase * 2.2 + weave * 3.0);
          vec3 silk = mix(silkTint, holoSpectrum(phase + weave * 0.2), 0.28 + 0.22 * irid);
          float sarSweep = beam1 * 0.82 + beam2 * 0.54 + pow(ndh, 9.0) * 0.48;
          float sarZone = bgFoilZone * 0.72 + mask * (0.18 + 0.82 * bevelMask) * 0.72;
          foilGlow = silk * (0.16 + 0.84 * microRidge) * (0.55 + 0.45 * weave) * sarSweep * sarZone * 0.62;
        }

        artCol += foilGlow * (0.14 + 0.86 * angleWake) * 0.68 * inkGuard * hiGuard * specSafety;

        float clearCoatBand = exp(-pow((diag - 0.50 + tilt.x * 0.52 - tilt.y * 0.38) * 9.5, 2.0));
        artCol += mix(vec3(1.0), holoSpectrum(tilt.x + artUv.y), 0.24) * clearCoatBand * angleWake * 0.11 * hiGuard;
      }
    }

    // Outer embossed collector border, cost seal, house jewel & Fraunces nameplate lighting
    vec3 frameCol = flat2D;
    vec3 softbox = sampleStudioSoftboxes(Rview, uRarity >= 4.5 ? 14.0 : uRarity >= 3.5 ? 12.0 : 8.5);
    float frameNdotL = clamp(dot(N_frame, L), 0.0, 1.0);
    frameCol *= mix(0.84, 1.06, frameNdotL);
    if (uRarity < 0.5) {
      float linen = 0.5 + 0.5 * sin(baseUv.x * 180.0) * sin(baseUv.y * 140.0);
      frameCol += vec3(0.08, 0.06, 0.03) * (linen - 0.5) * 0.08;
      frameCol += vec3(1.0, 0.90, 0.58) * (borderEdge + sealPin * 0.4) * (0.10 + softbox * 0.42 + fresnel * 0.22);
      frameCol += vec3(1.0, 0.96, 0.88) * ggxSpecular(N_frame, Vtan, L, 0.48) * 0.08;
    } else if (uRarity >= 4.5) {
      vec3 prism = holoSpectrum(phase * 0.9);
      frameCol += mix(vec3(1.0, 0.88, 0.48), prism, 0.48) * (borderEdge + sealPin * 0.55) * (0.18 + softbox * 0.82 + fresnel * 0.48);
    } else if (uRarity >= 3.5) {
      vec3 goldRich = mix(vec3(0.94, 0.68, 0.18), vec3(1.0, 0.95, 0.72), clamp(dot(softbox, vec3(0.4)) + fresnel * 0.5, 0.0, 1.0));
      float royalDiag = exp(-pow(((baseUv.x * 0.7 + (1.0 - baseUv.y) * 0.3) - 0.5 + tilt.x * 0.35), 2.0) * 16.0);
      frameCol += goldRich * (borderEdge + sealPin * 0.55) * (0.16 + softbox * 0.74 + fresnel * 0.44 + royalDiag * 0.22);
    } else if (uRarity >= 2.5) {
      vec3 jewel = mix(vec3(0.42, 0.88, 0.64), vec3(1.0, 0.90, 0.62), 0.32);
      frameCol += jewel * (borderEdge + sealPin * 0.5) * (softbox * 0.62 + fresnel * 0.42);
    } else if (uRarity >= 1.5) {
      float veins = elderVeins(baseUv, tilt, uTime * uMotion);
      vec3 obsidianGold = mix(vec3(0.18, 0.14, 0.08), vec3(1.0, 0.84, 0.40), 0.55 + 0.45 * veins);
      frameCol += obsidianGold * (borderEdge + sealPin * 0.5) * (0.18 + softbox * 0.70 + fresnel * 0.40);
      frameCol += vec3(1.0, 0.82, 0.38) * elderEmbers(baseUv, uTime, tilt, uMotion) * 0.42;
    } else {
      float ang = atan(baseUv.y - 0.5, baseUv.x - 0.5);
      float pulse = 0.62 + 0.38 * sin(ang * 2.0 - uTime * uMotion * 2.0 + tilt.x * 4.0);
      frameCol += uTeamColor * (borderEdge + sealPin * 0.45) * (0.24 * pulse + softbox * 0.48 + fresnel * 0.42);
      float diamondEdge = pow(abs(sin((baseUv.x + baseUv.y) * 48.0 + tilt.x * 3.0)), 10.0);
      frameCol += mix(vec3(1.0), uTeamColor, 0.35) * diamondEdge * borderEdge * 0.18;
    }

    vec2 edgeVec = baseUv - 0.5;
    float edgeAlign = clamp(dot(normalize(edgeVec + vec2(1e-4)), vec2(-tilt.x, tilt.y) + L.xy * 0.25), 0.0, 1.0);
    float thinChamfer = smoothstep(0.010, 0.0015, min(min(baseUv.x, 1.0 - baseUv.x), min(baseUv.y, 1.0 - baseUv.y)));
    float chamferAmt = uRarity >= 1.5 ? 0.38 : uRarity > 0.5 ? 0.34 : 0.20;
    frameCol += mix(vec3(1.0, 0.92, 0.74), rimColor, 0.40) * thinChamfer * edgeAlign * angleWake * chamferAmt;

    // House-colour G-Buffer rim: silhouette + sculptural bevels catch Jamaica gold / Barbados blue / Trinidad red / Bahamas teal
    if (artActive > 0.01) {
      float gBevel = bevelMask;
      float gSil = fresnel;
      float gEdge = smoothstep(0.08, 0.46, length(N_art.xy));
      float houseRim = (gSil * 0.52 + gBevel * 0.34 + gEdge * 0.30) * mix(0.50, 1.0, mask);
      artCol += uTeamColor * houseRim * 0.22 * hiGuard * specSafety;
    }
    frameCol += uTeamColor * thinChamfer * (0.10 + 0.16 * fresnel);

    vec3 shadedColor = mix(frameCol, artCol, artActive);

    // Saturation-preserving soft highlight shoulder above 0.84 (1:1 deep darks, zero chalky clipping!)
    shadedColor = max(vec3(0.0), shadedColor);
    vec3 hiPeak = max(shadedColor - vec3(0.84), vec3(0.0));
    shadedColor = min(shadedColor, vec3(0.84)) + hiPeak / (1.0 + hiPeak * 2.4);

    // 2D -> 3D Awakening Scan Wave (sweeps diagonally across card when opening Loupe!)
    vec3 finalColor = shadedColor;
    if (uWavePos > -0.35 && uWavePos < 1.45) {
      float diagCoord = vUv.x * 0.55 + (1.0 - vUv.y) * 0.45;
      float waveEdge = smoothstep(uWavePos - 0.14, uWavePos + 0.02, diagCoord);
      float localReveal = 1.0 - waveEdge;
      float scanGlow = exp(-pow((diagCoord - uWavePos) * 26.0, 2.0));
      finalColor = mix(flat2D, shadedColor, localReveal);
      if (uRarity >= 1.5 && uRarity < 2.5) {
        finalColor += vec3(1.0, 0.84, 0.38) * scanGlow * 1.28;
        finalColor += vec3(1.0, 0.94, 0.72) * scanGlow * scanGlow * 0.55;
      } else {
        finalColor += mix(vec3(0.45, 0.92, 1.0), vec3(1.0, 0.88, 0.55), 0.48) * scanGlow * 0.82;
      }
    }

    // Single celebratory foil light-sweep on card reveal / deal
    if (uReveal > -0.18 && uReveal < 1.42) {
      float diagCoord = vUv.x * 0.62 + (1.0 - vUv.y) * 0.38;
      float sweep = exp(-pow((diagCoord - uReveal) * 17.0, 2.0));
      vec3 foil = mix(vec3(1.0, 0.92, 0.62), uTeamColor, 0.36);
      if (uRarity >= 4.5) foil = mix(foil, holoSpectrum(diagCoord + uReveal), 0.48);
      else if (uRarity >= 3.5) foil = mix(foil, vec3(1.0, 0.86, 0.42), 0.40);
      finalColor += foil * sweep * 0.58 * hiGuard;
    }

    // Optical 2.38x Jeweler's Loupe Bezel, Glass Reflection Arc & Exterior Drop Shadow
    if (lensOpen > 0.005) {
      if (rLens >= lensR) {
        float extShadow = smoothstep(lensR, lensR + 0.026, rLens);
        finalColor *= mix(0.68, 1.0, extShadow);
      } else {
        float glassArc = smoothstep(0.76, 0.98, rLens / max(lensR, 0.001))
                       * clamp(dot(normalize(dLensVec + vec2(1e-5)), vec2(-0.65, 0.76)), 0.0, 1.0);
        finalColor += vec3(0.86, 0.94, 1.0) * glassArc * 0.15;
      }
      float ringDist = abs(rLens - lensR);
      float outerBezel = smoothstep(0.005, 0.0012, ringDist);
      float innerLine  = smoothstep(0.0024, 0.0005, abs(rLens - (lensR - 0.006)));
      float bezelAng   = 0.5 + 0.5 * cos(atan(dLensVec.y, dLensVec.x) * 2.0 - 1.1 + tilt.x * 2.0);
      vec3 bezelCol    = mix(vec3(0.48, 0.86, 1.0), vec3(1.0, 0.88, 0.56), bezelAng);
      finalColor = mix(finalColor, bezelCol, outerBezel * 0.92);
      finalColor += vec3(1.0, 0.97, 0.88) * innerLine * 0.34;
    }

    gl_FragColor = vec4(clamp(finalColor, 0.0, 1.0), texFlat.a);
  }
`;

const AURA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAG = /* glsl */ `
  precision highp float;
  uniform float uRarity;
  uniform float uTime;
  uniform vec3 uTeamColor;
  uniform float uTilt;
  uniform float uMotion;
  varying vec2 vUv;

  vec3 prismSpectrum(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    if (uRarity < 0.5) discard;
    vec2 p = (vUv - 0.5) * vec2(1.48, 1.932);
    float d = sdRoundedBox(p, vec2(0.50, 0.70), 0.072);
    float outside = max(d, 0.0);
    float angle = atan(p.y, p.x);

    // Smooth boundary feather so aura strictly reaches 0.0 well before every quad edge (zero clipping!)
    float edgeFade = smoothstep(0.0, 0.22, vUv.x)
                   * smoothstep(0.0, 0.22, 1.0 - vUv.x)
                   * smoothstep(0.0, 0.18, vUv.y)
                   * smoothstep(0.0, 0.18, 1.0 - vUv.y);

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    if (uRarity >= 4.5) {
      // ULTRA AURA: Liquid sovereign prism-gold corona with rising luminous waves
      float wave = 0.5 + 0.5 * sin(angle * 4.0 - uTime * 2.2 + uTilt * 4.0);
      float wave2 = 0.5 + 0.5 * sin(angle * 7.0 + uTime * 3.1 - p.y * 5.0);
      float glow = exp(-outside * 14.0) * (0.74 + 0.26 * wave) + exp(-outside * 30.0) * 0.65;
      vec3 spectrum = prismSpectrum(angle * 0.32 + uTime * 0.22 + uTilt * 0.85 + p.y * 0.35);
      col = mix(vec3(1.0, 0.84, 0.38), spectrum, 0.62) * (0.95 + 0.28 * wave2);
      alpha = glow * 0.82 * smoothstep(-0.055, 0.014, d);
    } else if (uRarity >= 3.5) {
      // S RANK: Heavy molten warm 24k gold aura
      float shimmer = 0.78 + 0.22 * sin(angle * 3.0 - uTime * 1.7 + uTilt * 3.0);
      float glow = exp(-outside * 15.5) * shimmer + exp(-outside * 30.0) * 0.56;
      col = mix(vec3(0.92, 0.64, 0.14), vec3(1.0, 0.90, 0.54), exp(-outside * 18.0));
      alpha = glow * 0.74 * smoothstep(-0.055, 0.014, d);
    } else if (uRarity >= 2.5) {
      // RARE: Emerald-cosmos jewel halo
      float pulse = 0.82 + 0.18 * sin(angle * 2.0 + uTime * uMotion * 1.5);
      float glow = exp(-outside * 18.5) * pulse;
      col = mix(vec3(0.32, 0.86, 0.58), vec3(1.0, 0.88, 0.52), 0.28);
      alpha = glow * 0.58 * smoothstep(-0.045, 0.014, d);
    } else if (uRarity >= 1.5) {
      // ELDER: Divine gold corona + drifting stardust
      float pulse = 0.78 + 0.22 * sin(angle * 5.0 - uTime * uMotion * 1.6 + uTilt * 3.0);
      float glow = exp(-outside * 12.5) * pulse + exp(-outside * 26.0) * 0.72;
      float halo = exp(-pow((outside - 0.045) * 18.0, 2.0));
      col = mix(vec3(1.0, 0.78, 0.28), vec3(1.0, 0.94, 0.70), exp(-outside * 16.0));
      alpha = (glow * 0.78 + halo * 0.42) * smoothstep(-0.06, 0.016, d);
      float dust = 0.0;
      float drift = uTime * uMotion;
      for (int i = 0; i < 14; i++) {
        float fi = float(i);
        vec2 seed = vec2(hash21(vec2(fi, 3.3)), hash21(vec2(fi, 7.7)));
        vec2 pos = fract(seed + vec2(drift * 0.012, drift * 0.018) + vec2(uTilt * 0.03, 0.0));
        float dd = length((vUv - pos) * vec2(1.0, 1.35));
        dust += exp(-dd * dd * 2400.0) * (0.4 + 0.6 * sin(drift * 2.2 + fi));
      }
      col += vec3(1.0, 0.86, 0.42) * dust;
      alpha = max(alpha, dust * 0.55);
    } else {
      // WILD: House-colour silk rim with diamond sparkle
      float flow = 0.58 + 0.42 * sin(angle * 2.0 - uTime * uMotion * 2.4 + uTilt * 3.5);
      float glow = exp(-outside * 24.0) * flow;
      col = mix(uTeamColor, prismSpectrum(angle * 0.4 + uTilt), 0.22);
      alpha = glow * 0.58 * smoothstep(-0.038, 0.012, d);
    }

    alpha *= edgeFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

function createEdgeMaterial(rarity, colourHex) {
  const teamCol = new THREE.Color(colourHex || "#e2b43a");
  if (rarity === "ultra") {
    return new THREE.MeshPhysicalMaterial({
      color: 0xf7e1a2,
      metalness: 1.0,
      roughness: 0.14,
      iridescence: 1.0,
      iridescenceIOR: 1.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.6
    });
  }
  if (rarity === "s") {
    return new THREE.MeshPhysicalMaterial({
      color: 0xf0c95a,
      metalness: 1.0,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.5
    });
  }
  if (rarity === "rare") {
    return new THREE.MeshPhysicalMaterial({
      color: 0x7ddeb0,
      metalness: 0.92,
      roughness: 0.16,
      iridescence: 0.55,
      clearcoat: 0.92,
      envMapIntensity: 1.4
    });
  }
  if (rarity === "elder") {
    return new THREE.MeshPhysicalMaterial({
      color: 0x1a140c,
      metalness: 0.94,
      roughness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.55
    });
  }
  if (rarity === "wild") {
    return new THREE.MeshPhysicalMaterial({
      color: teamCol,
      metalness: 0.78,
      roughness: 0.22,
      iridescence: 0.62,
      iridescenceIOR: 1.4,
      clearcoat: 0.82,
      envMapIntensity: 1.25
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: 0xe8d7a8,
    metalness: 0.55,
    roughness: 0.42,
    clearcoat: 0.35,
    envMapIntensity: 0.9
  });
}

function createDefaultGBufTexture() {
  // 2x1 neutral linear G-Buffer fallback: left = flat OpenGL normal (128,128,255), right = mid depth/mask/bevel
  const data = new Uint8Array([128, 128, 255, 255, 128, 180, 40, 255]);
  const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createCardObject(card, geos, faceTex, backTex, defaultGBuf) {
  const group = new THREE.Group();
  const rCode = RARITY_CODE[card.rarity] ?? 0;
  const teamCol = new THREE.Color(card.colour || "#e2b43a");

  const edgeMat = createEdgeMaterial(card.rarity, card.colour);
  const body = new THREE.Mesh(geos.body, edgeMat);

  const faceMat = new THREE.ShaderMaterial({
    vertexShader: FACE_VERT,
    fragmentShader: FACE_FRAG,
    uniforms: {
      uMap: { value: faceTex },
      uGBuf: { value: defaultGBuf },
      uHasGBuf: { value: 0 },
      uRarity: { value: rCode },
      uTime: { value: 0 },
      uTeamColor: { value: teamCol },
      uHover: { value: 0 },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uIsLoupe: { value: 0 },
      uWavePos: { value: 2.0 },
      uReveal: { value: 2.0 },
      uLoupe: { value: new THREE.Vector3(0.5, 0.56, 0.0) },
      uMotion: { value: 1 }
    }
  });
  const front = new THREE.Mesh(geos.face, faceMat);
  front.position.z = CARD_DEPTH / 2 + 0.0095;

  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTex,
    metalness: 0.46,
    roughness: 0.28,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14
  });
  const back = new THREE.Mesh(geos.face, backMat);
  back.rotation.y = Math.PI;
  back.position.z = -(CARD_DEPTH / 2 + 0.0095);

  group.add(body, front, back);

  let auraMat = null;
  if (rCode > 0) {
    auraMat = new THREE.ShaderMaterial({
      vertexShader: AURA_VERT,
      fragmentShader: AURA_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uRarity: { value: rCode },
        uTime: { value: 0 },
        uTeamColor: { value: teamCol },
        uTilt: { value: 0 },
        uMotion: { value: 1 }
      }
    });
    const aura = new THREE.Mesh(geos.aura, auraMat);
    aura.position.z = -(CARD_DEPTH / 2 + 0.022);
    group.add(aura);
  }

  return {
    group,
    faceMat,
    auraMat,
    dispose() {
      edgeMat.dispose();
      faceMat.dispose();
      backMat.dispose();
      auraMat?.dispose();
    }
  };
}

function applyStudioEnv(renderer, scene) {
  // True product-photography darkroom studio: dark negative-fill walls + over-bright HDR lightformer strips!
  // Metals & foil only look liquid when high-contrast HDR softboxes reflect against rich dark shadows.
  const room = new THREE.Scene();
  const geo = new THREE.BoxGeometry(20, 20, 20);
  const wallMats = [
    0x121916, // +X deep darkroom emerald
    0x0d151a, // -X deep twilight slate
    0x1c1812, // +Y dark velvet ceiling
    0x070a08, // -Y dark felt floor
    0x161b18, // +Z behind camera
    0x0a1410  // -Z backdrop
  ].map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
  room.add(new THREE.Mesh(geo, wallMats));

  const lightformers = [];
  const addLightformer = (w, h, r, g, b, px, py, pz) => {
    const gPlane = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(r, g, b),
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const m = new THREE.Mesh(gPlane, mat);
    m.position.set(px, py, pz);
    m.lookAt(0, 0, 0);
    room.add(m);
    lightformers.push({ gPlane, mat });
  };

  // Overhead warm champagne gallery softbox (HDR radiance > 1.0 for crisp specular sweeps!)
  addLightformer(12, 3.2, 4.6, 4.0, 2.9, 0, 8.2, 3.4);
  // Left warm-gold vertical strip lightformer (creates classic metallic bevel gleam)
  addLightformer(2.6, 13, 3.8, 2.9, 1.5, -7.2, 1.4, 5.2);
  // Right cool Port Edward moonlight rim strip (creates chromatic metal separation)
  addLightformer(2.8, 12, 1.7, 2.7, 4.2, 7.6, 2.2, 3.8);
  // Subtle front ring fill strip near camera so flat card faces still catch silk highlights
  addLightformer(5.5, 1.4, 2.4, 2.1, 1.6, -1.6, 3.8, 8.5);
  // Warm amber bounce strip from lower table lantern
  addLightformer(9.0, 1.6, 1.8, 1.25, 0.55, 0, -6.5, 4.5);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.032).texture;
  pmrem.dispose();
  geo.dispose();
  wallMats.forEach((m) => m.dispose());
  lightformers.forEach(({ gPlane, mat }) => {
    gPlane.dispose();
    mat.dispose();
  });
}

function buildLights(scene) {
  const hemi = new THREE.HemisphereLight(0xfff1d4, 0x0b1c18, 0.55);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff1d0, 3.4);
  key.position.set(-2.2, 3.4, 3.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x90c4f4, 2.1);
  rim.position.set(3.2, 1.4, -2.0);
  scene.add(rim);
  const gold = new THREE.PointLight(0xf0c24b, 3.8, 11);
  gold.position.set(-0.4, 1.5, 3.0);
  scene.add(gold);
  return { hemi, key, rim, gold };
}

function tuneStudioLights(lights, card, loupeOn) {
  if (!lights) return;
  if (!loupeOn || !card) {
    lights.hemi.intensity = 0.55;
    lights.key.color.set(0xfff1d0);
    lights.key.intensity = 3.4;
    lights.rim.color.set(0x90c4f4);
    lights.rim.intensity = 2.1;
    lights.gold.color.set(0xf0c24b);
    lights.gold.intensity = 3.8;
    return;
  }
  const rarity = card.rarity || "common";
  const house = new THREE.Color(card.colour || "#e2b43a");
  lights.hemi.intensity = 0.42;
  lights.key.intensity = 3.7;
  if (rarity === "elder") {
    lights.key.color.set(0xffe2a0);
    lights.rim.color.set(0xffc85a);
    lights.rim.intensity = 3.4;
    lights.gold.color.set(0xffc14a);
    lights.gold.intensity = 6.2;
  } else if (rarity === "ultra") {
    lights.key.color.set(0xfff4dc);
    lights.rim.color.copy(house).lerp(new THREE.Color(0xf0a3c2), 0.35);
    lights.rim.intensity = 3.0;
    lights.gold.color.set(0xffe08a);
    lights.gold.intensity = 5.0;
  } else if (rarity === "s") {
    lights.key.color.set(0xffe7b0);
    lights.rim.color.set(0xf0c24b);
    lights.rim.intensity = 2.8;
    lights.gold.color.set(0xf0c24b);
    lights.gold.intensity = 5.4;
  } else if (rarity === "rare") {
    lights.key.color.set(0xe8ffe8);
    lights.rim.color.set(0x3dbe86);
    lights.rim.intensity = 2.9;
    lights.gold.color.set(0xe2b43a);
    lights.gold.intensity = 4.2;
  } else if (rarity === "wild") {
    lights.key.color.set(0xfff1d0);
    lights.rim.color.copy(house);
    lights.rim.intensity = 2.8;
    lights.gold.color.copy(house).lerp(new THREE.Color(0xf0c24b), 0.4);
    lights.gold.intensity = 4.4;
  } else {
    lights.key.color.set(0xfff4e0);
    lights.rim.color.copy(house).lerp(new THREE.Color(0xe2b43a), 0.45);
    lights.rim.intensity = 2.2;
    lights.gold.color.set(0xe2b43a);
    lights.gold.intensity = 3.6;
  }
}

function buildTearBurst() {
  const count = 56;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = [];
  for (let i = 0; i < count; i += 1) {
    seeds.push({
      vx: (Math.random() - 0.5) * 1.8,
      vy: 0.35 + Math.random() * 1.15,
      vz: (Math.random() - 0.35) * 0.9,
      spin: Math.random() * Math.PI
    });
    positions[i * 3 + 1] = 0.72;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.045,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const points = new THREE.Points(geo, mat);
  points.visible = false;
  return {
    points,
    reset() {
      points.visible = false;
      mat.opacity = 0;
      const pos = geo.attributes.position;
      for (let i = 0; i < count; i += 1) {
        pos.setXYZ(i, (Math.random() - 0.5) * 0.18, 0.72, 0.04);
      }
      pos.needsUpdate = true;
    },
    setColour(houseHex) {
      const gold = new THREE.Color("#e2b43a");
      const house = new THREE.Color(houseHex || "#e2b43a");
      const col = geo.attributes.color;
      for (let i = 0; i < count; i += 1) {
        const c = i % 3 === 0 ? house : gold;
        col.setXYZ(i, c.r, c.g, c.b);
      }
      col.needsUpdate = true;
    },
    burst(progress) {
      const p = Math.max(0, Math.min(1, progress));
      points.visible = p > 0.001 && p < 0.999;
      mat.opacity = p < 0.18 ? p / 0.18 : Math.max(0, 1 - (p - 0.18) / 0.82);
      const pos = geo.attributes.position;
      for (let i = 0; i < count; i += 1) {
        const s = seeds[i];
        pos.setXYZ(
          i,
          s.vx * p * 0.72,
          0.72 + s.vy * p * 0.55 - p * p * 0.42,
          0.04 + s.vz * p * 0.4
        );
      }
      pos.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    }
  };
}

function buildSealedPack(packTex) {
  const group = new THREE.Group();
  const pouch = new THREE.Group();
  const tearStrip = new THREE.Group();

  const crimpMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4d378,
    metalness: 1.0,
    roughness: 0.14,
    iridescence: 0.72,
    iridescenceIOR: 1.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.65
  });
  const foilMat = new THREE.MeshPhysicalMaterial({
    map: packTex,
    color: 0xffffff,
    metalness: 0.62,
    roughness: 0.19,
    iridescence: 0.78,
    iridescenceIOR: 1.52,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.45
  });

  // Sleek slim metallic foil pouch body (not a chunky box)
  const pouchShape = roundedRectShape(1.06, 1.44, 0.036);
  const bodyGeo = new THREE.ExtrudeGeometry(pouchShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 8
  });
  bodyGeo.translate(0, -0.055, -0.021);
  const body = new THREE.Mesh(bodyGeo, crimpMat);

  const faceGeo = new THREE.PlaneGeometry(1.045, 1.425);
  const front = new THREE.Mesh(faceGeo, foilMat);
  front.position.set(0, -0.055, 0.0365);
  const back = new THREE.Mesh(faceGeo, foilMat);
  back.rotation.y = Math.PI;
  back.position.set(0, -0.055, -0.0365);

  // Bottom slim metallic foil crimp seam
  const crimpGeo = new THREE.BoxGeometry(1.08, 0.085, 0.018);
  const bottomCrimp = new THREE.Mesh(crimpGeo, crimpMat);
  bottomCrimp.position.set(0, -0.805, 0);

  // Embossed gold wax medallion seal on the slim pouch
  const sealMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4cf6b,
    metalness: 1.0,
    roughness: 0.14,
    clearcoat: 1.0,
    envMapIntensity: 1.7
  });
  const sealGeo = new THREE.CylinderGeometry(0.115, 0.125, 0.022, 40);
  const seal = new THREE.Mesh(sealGeo, sealMat);
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0, -0.46, 0.045);
  const sealRingGeo = new THREE.TorusGeometry(0.118, 0.012, 12, 40);
  const sealRing = new THREE.Mesh(sealRingGeo, sealMat);
  sealRing.position.set(0, -0.46, 0.056);

  pouch.add(body, front, back, bottomCrimp, seal, sealRing);

  // Separate top crimped foil tear-strip that rips open cleanly on unwrap
  const topStripGeo = new THREE.BoxGeometry(1.09, 0.115, 0.02);
  const topStrip = new THREE.Mesh(topStripGeo, crimpMat);
  const tearLineGeo = new THREE.BoxGeometry(1.08, 0.012, 0.028);
  const tearLineMat = new THREE.MeshStandardMaterial({ color: 0x10281c, metalness: 0.4, roughness: 0.5 });
  const tearLine = new THREE.Mesh(tearLineGeo, tearLineMat);
  tearLine.position.set(0, -0.056, 0);
  tearStrip.add(topStrip, tearLine);
  tearStrip.position.set(0, 0.725, 0);

  const burst = buildTearBurst();
  group.add(pouch, tearStrip, burst.points);

  return {
    group,
    pouch,
    tearStrip,
    setHouseColour(hex) {
      const colour = hex || "#e2b43a";
      sealMat.color.set(colour);
      burst.setColour(colour);
    },
    setStamp(amount) {
      const a = Math.max(0, Math.min(1, amount));
      seal.position.z = 0.045 - a * 0.014;
      sealRing.position.z = 0.056 - a * 0.01;
      seal.scale.setScalar(1 - a * 0.05);
      sealRing.scale.setScalar(1 + a * 0.08);
    },
    setTear(progress) {
      const p = Math.max(0, Math.min(1, progress));
      tearStrip.position.set(p * 1.35, 0.725 + p * 0.62, p * 0.18);
      tearStrip.rotation.set(p * 0.35, p * 0.55, p * 0.92);
      tearStrip.visible = p < 0.98;
      pouch.rotation.z = p * -0.04;
      burst.burst(p);
    },
    reset() {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      group.scale.setScalar(1);
      pouch.position.set(0, 0, 0);
      pouch.rotation.set(0, 0, 0);
      pouch.scale.setScalar(1);
      tearStrip.position.set(0, 0.725, 0);
      tearStrip.rotation.set(0, 0, 0);
      tearStrip.visible = true;
      seal.position.set(0, -0.46, 0.045);
      seal.scale.setScalar(1);
      sealRing.position.set(0, -0.46, 0.056);
      sealRing.scale.setScalar(1);
      burst.reset();
    },
    dispose() {
      bodyGeo.dispose();
      faceGeo.dispose();
      crimpGeo.dispose();
      sealGeo.dispose();
      sealRingGeo.dispose();
      topStripGeo.dispose();
      tearLineGeo.dispose();
      crimpMat.dispose();
      foilMat.dispose();
      sealMat.dispose();
      tearLineMat.dispose();
      burst.dispose();
    }
  };
}

export function stopBetsTable() {
  if (!activeTable) return;
  const live = activeTable;
  activeTable = null;
  cancelAnimationFrame(live.raf);
  document.removeEventListener("visibilitychange", live.onVis);
  window.removeEventListener("resize", live.onResize);
  live.stopGyro?.();
  live.cleanupSlots();
  live.sealedPack.dispose();
  live.snapTarget?.dispose();
  live.packTex.dispose();
  live.backTex.dispose();
  live.defaultGBuf?.dispose();
  for (const tex of live.faceTextures.values()) tex.dispose();
  for (const tex of live.gbufTextures.values()) tex.dispose();
  live.geos.body.dispose();
  live.geos.face.dispose();
  live.geos.aura.dispose();
  live.pedestalGeo?.dispose();
  live.pedestalMat?.map?.dispose();
  live.pedestalMat?.dispose();
  live.scene.environment?.dispose?.();
  live.renderer.dispose();
}

export function mountBetsTable(canvas, rosterMap) {
  stopBetsTable();
  if (!canvas || !canWebGL()) {
    if (canvas) canvas.hidden = true;
    return null;
  }
  canvas.hidden = false;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  applyStudioEnv(renderer, scene);
  const studioLights = buildLights(scene);

  const pedestalCanvas = document.createElement("canvas");
  pedestalCanvas.width = 256;
  pedestalCanvas.height = 128;
  const pctx = pedestalCanvas.getContext("2d");
  const pgrad = pctx.createRadialGradient(128, 64, 8, 128, 64, 120);
  pgrad.addColorStop(0, "rgba(255,255,255,0.95)");
  pgrad.addColorStop(0.45, "rgba(255,255,255,0.28)");
  pgrad.addColorStop(1, "rgba(255,255,255,0)");
  pctx.fillStyle = pgrad;
  pctx.fillRect(0, 0, 256, 128);
  const pedestalTex = new THREE.CanvasTexture(pedestalCanvas);
  pedestalTex.colorSpace = THREE.SRGBColorSpace;
  const pedestalGeo = new THREE.PlaneGeometry(1.85, 0.72);
  const pedestalMat = new THREE.MeshBasicMaterial({
    map: pedestalTex,
    color: 0xe2b43a,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
  pedestal.position.set(0, -0.82, -0.08);
  pedestal.visible = false;
  scene.add(pedestal);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const geos = buildCardGeometries();
  const backTex = paintCardBackTexture();
  const packTex = paintSealedPackTexture();
  const defaultGBuf = createDefaultGBufTexture();
  const faceTextures = new Map();
  const gbufTextures = new Map();

  const getFaceTex = (id) => {
    if (faceTextures.has(id)) return faceTextures.get(id);
    const card = rosterMap.get(id);
    if (!card) return backTex;
    const tex = paintCardFaceTexture(card);
    faceTextures.set(id, tex);
    return tex;
  };

  // Single reusable instance map for all 20 champions, each streaming its calibrated G-Buffer
  const cardMeshes = new Map();
  for (const [id, card] of rosterMap.entries()) {
    const obj = createCardObject(card, geos, getFaceTex(id), backTex, defaultGBuf);
    obj.group.visible = false;
    scene.add(obj.group);
    cardMeshes.set(id, obj);

    if (card.gbuf) {
      loadArtQueued(card.gbuf, (img) => {
        if (!activeTable || activeTable.cardMeshes !== cardMeshes) return;
        const gtex = new THREE.Texture(img);
        gtex.colorSpace = THREE.NoColorSpace;
        gtex.minFilter = THREE.LinearFilter;
        gtex.magFilter = THREE.LinearFilter;
        gtex.wrapS = THREE.ClampToEdgeWrapping;
        gtex.wrapT = THREE.ClampToEdgeWrapping;
        gtex.generateMipmaps = false;
        gtex.needsUpdate = true;
        gbufTextures.set(id, gtex);
        obj.faceMat.uniforms.uGBuf.value = gtex;
        obj.faceMat.uniforms.uHasGBuf.value = 1;
      });
    }
  }

  // Cohesive hand rig so tilted fanned cards stay parallel in local Z and NEVER slice into each other
  const fanRig = new THREE.Group();
  scene.add(fanRig);

  const sealedPack = buildSealedPack(packTex);
  sealedPack.group.visible = false;
  scene.add(sealedPack.group);

  const slotEls = {
    stage: null,
    miniFan: null,
    handCards: [],
    tableCards: [],
    loupeEl: null,
    onStageTap: null,
    onMiniTap: null
  };

  const stageState = {
    mode: "empty", // "empty" | "sealed" | "tearing" | "dealing" | "fan"
    ids: [],
    dealStarted: 0,
    tearStarted: 0,
    stamp: 0,
    houseColour: "#e2b43a",
    dragX: 0,
    dragY: 0,
    targetX: 0,
    targetY: 0,
    focusIndex: 0,
    focusWeights: [1, 0, 0, 0, 0, 0]
  };

  const miniState = {
    ids: [],
    dragX: 0,
    dragY: 0,
    targetX: 0,
    targetY: 0
  };

  const snapTarget = new THREE.WebGLRenderTarget(420, 280, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    colorSpace: THREE.SRGBColorSpace
  });

  const loupeState = {
    id: null,
    rotY: 0,
    rotX: 0,
    targetY: 0,
    targetX: 0,
    flipAngle: 0,
    flipped: false,
    zoom: 1,
    targetZoom: 1,
    panX: 0,
    panY: 0,
    targetPanX: 0,
    targetPanY: 0,
    lastReportedZoom: 1,
    onZoomChange: null,
    projCx: 0,
    projCy: 0,
    projW: 260,
    projH: 364,
    magnify: false,
    lensOpen: 0,
    lensX: 0.5,
    lensY: 0.56,
    lensTargetX: 0.5,
    lensTargetY: 0.56,
    awakenStart: 0,
    gyroOn: false,
    gyroBaseBeta: null,
    gyroBaseGamma: null,
    gyroX: 0,
    gyroY: 0
  };

  const clampLoupePan = () => {
    const z = Math.max(1, loupeState.targetZoom);
    const maxPanX = Math.max(0, (z - 1) / z) * 0.68;
    const maxPanY = Math.max(0, (z - 1) / z) * 0.94;
    loupeState.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, loupeState.targetPanX));
    loupeState.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, loupeState.targetPanY));
  };

  const onDeviceOrientation = (e) => {
    if (!loupeState.gyroOn || e.beta == null || e.gamma == null) return;
    if (loupeState.gyroBaseBeta === null) {
      loupeState.gyroBaseBeta = e.beta;
      loupeState.gyroBaseGamma = e.gamma;
    }
    const dg = Math.max(-35, Math.min(35, e.gamma - loupeState.gyroBaseGamma));
    const db = Math.max(-35, Math.min(35, e.beta - loupeState.gyroBaseBeta));
    loupeState.gyroY = (dg / 35) * 0.58;
    loupeState.gyroX = (db / 35) * 0.36;
  };

  const stopGyro = () => {
    loupeState.gyroOn = false;
    loupeState.gyroBaseBeta = null;
    loupeState.gyroBaseGamma = null;
    loupeState.gyroX = 0;
    loupeState.gyroY = 0;
    window.removeEventListener("deviceorientation", onDeviceOrientation);
  };

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const motionAmt = reduce ? 0 : 1;
  const applyMotion = (obj) => {
    if (!obj) return;
    obj.faceMat.uniforms.uMotion.value = motionAmt;
    if (obj.auraMat) obj.auraMat.uniforms.uMotion.value = motionAmt;
  };
  const navEl = document.querySelector(".nav");
  const pointerCleanup = [];
  let lastNow = 0;
  let elapsed = 0;

  const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

  const syncSize = () => {
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(vw, vh, false);
  };
  syncSize();

  const attachTilt = (el, slotObj, maxY = 0.30, maxX = 0.20) => {
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      slotObj.tx = Math.max(-1, Math.min(1, nx)) * maxY;
      slotObj.ty = Math.max(-1, Math.min(1, ny)) * maxX;
      slotObj.th = 1;
    };
    const onLeave = () => {
      slotObj.tx = 0;
      slotObj.ty = 0;
      slotObj.th = 0;
    };
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    pointerCleanup.push(() => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    });
  };

  const fitDistance = (halfW, halfH, aspect, pad = 1.12, frontZ = 0) => {
    const zH = halfH / tanHalfFov;
    const zW = halfW / (tanHalfFov * Math.max(0.35, aspect));
    return Math.max(zH, zW) * pad + frontZ;
  };

  const renderInRect = (rect, vh, drawFn, bleed = 0, clipTop = 0, clipBounds = null) => {
    const vw = window.innerWidth || 1;
    if (rect.width < 2 || rect.height < 2) return;
    const left = rect.left - bleed;
    const right = rect.right + bleed;
    const top = rect.top - bleed;
    const bottom = rect.bottom + bleed;

    const minX = clipBounds ? Math.max(0, Math.floor(clipBounds.left - bleed)) : 0;
    const maxX = clipBounds ? Math.min(vw, Math.ceil(clipBounds.right + bleed)) : vw;
    if (bottom <= clipTop || top >= vh || right <= minX || left >= maxX) return;

    const vx = Math.round(left);
    const vy = Math.round(vh - bottom);
    const vwSlot = Math.max(1, Math.round(right - left));
    const vhSlot = Math.max(1, Math.round(bottom - top));

    const sx0 = Math.max(minX, Math.round(left));
    const sx1 = Math.min(maxX, Math.round(right));
    const syTop = Math.max(clipTop, Math.round(top));
    const syBot = Math.min(vh, Math.round(bottom));
    const sw = sx1 - sx0;
    const sh = syBot - syTop;
    if (sw < 2 || sh < 2) return;

    renderer.setViewport(vx, vy, vwSlot, vhSlot);
    renderer.setScissor(sx0, vh - syBot, sw, sh);
    camera.aspect = vwSlot / vhSlot;
    camera.updateProjectionMatrix();
    drawFn(vwSlot, vhSlot);
  };

  const renderSingleCard = (
    id,
    t,
    rotX,
    rotY,
    hover,
    scale = 1.0,
    pad = 1.08,
    frontZ = 0.20,
    isLoupe = false,
    wavePos = 2.0,
    lensX = 0.5,
    lensY = 0.56,
    lensOpen = 0.0
  ) => {
    const obj = cardMeshes.get(id);
    if (!obj) return;
    obj.group.visible = true;
    obj.group.position.set(0, 0, 0);
    obj.group.rotation.set(rotX, rotY, 0);
    obj.group.scale.setScalar(scale);

    const u = obj.faceMat.uniforms;
    u.uTime.value = t;
    u.uHover.value = hover;
    const rawYaw = isLoupe ? (rotY - loupeState.flipAngle) : rotY;
    u.uTilt.value.set(
      Math.max(-1.45, Math.min(1.45, rawYaw * 2.15)),
      Math.max(-1.45, Math.min(1.45, rotX * 2.15))
    );
    u.uIsLoupe.value = isLoupe ? 1.0 : 0.0;
    u.uWavePos.value = wavePos;
    u.uReveal.value = 2.0;
    u.uLoupe.value.set(lensX, lensY, lensOpen);
    applyMotion(obj);

    if (obj.auraMat) {
      obj.auraMat.uniforms.uTime.value = t;
      obj.auraMat.uniforms.uTilt.value = rawYaw * 1.45 + rotX * 0.7;
    }
    const camZ = fitDistance(0.67 * scale, 0.90 * scale, camera.aspect, pad, frontZ * scale);
    camera.position.set(0, 0, camZ);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    obj.group.visible = false;
  };

  const renderFanIds = (ids, t, tiltX, tiltY, dealProg, compact, focusWeights = null) => {
    if (!ids || !ids.length) return;
    const count = ids.length;
    const mid = (count - 1) / 2;
    const objs = [];
    const spreadX = compact
      ? (count > 5 ? 0.30 : 0.36)
      : (count > 5 ? 0.56 : count <= 2 ? 0.86 : 0.64);
    const fanAngle = compact
      ? (count > 5 ? -0.105 : -0.13)
      : (count > 5 ? -0.088 : count <= 2 ? -0.065 : -0.105);
    const arcDrop = compact ? 0.048 : 0.056;

    // Cohesive 3D hand rotation: entire fan tilts together so cards stay parallel in Z and NEVER clip each other!
    const idleY = reduce ? 0 : Math.sin(t * 0.85) * (compact ? 0.075 : 0.11);
    const idleX = reduce ? 0 : Math.cos(t * 0.62) * (compact ? 0.025 : 0.04);
    fanRig.position.set(0, 0, 0);
    fanRig.rotation.set(
      tiltY * (compact ? 0.42 : 0.82) + idleX,
      tiltX * (compact ? 0.52 : 0.92) + idleY,
      0
    );

    const dealing = !compact && dealProg < 0.999;
    let maxFrontZ = 0.08;

    for (let i = 0; i < count; i += 1) {
      const id = ids[i];
      const obj = cardMeshes.get(id);
      if (!obj) continue;
      const offset = i - mid;
      const absOff = Math.abs(offset);
      const focusAmt = compact
        ? (i === Math.floor(count / 2) ? 1 : 0)
        : (count === 1 ? 1 : (focusWeights ? (focusWeights[i] || 0) : 0));

      const cardStart = compact ? 0 : 0.08 + i * 0.08;
      const localP = compact ? 1 : Math.max(0, Math.min(1, (dealProg - cardStart) / 0.52));
      if (localP <= 0.001) continue;
      const ease = 1 - Math.pow(1 - localP, 3);
      const spreadEase = 1 - Math.pow(1 - localP, 4);

      const x = offset * spreadX * spreadEase;
      const baseY = -absOff * absOff * arcDrop;
      const y = (baseY + focusAmt * (compact ? 0.05 : 0.13)) * ease - (1 - ease) * 0.30;

      const baseZ = -absOff * 0.095 + i * 0.012;
      const targetZ = compact
        ? baseZ + (i === Math.floor(count / 2) ? 0.12 : 0)
        : THREE.MathUtils.lerp(baseZ, 0.28, focusAmt);
      const dealArcZ = dealing ? Math.sin(ease * Math.PI) * (0.22 + i * 0.12) : 0;
      const z = targetZ * ease + dealArcZ;
      if (z > maxFrontZ) maxFrontZ = z;

      const flipRot = (1 - ease) * Math.PI;
      const focusPeak = count === 1 ? 1.16 : 1.13;
      const cardScale = (compact ? 0.86 : THREE.MathUtils.lerp(0.96, focusPeak, focusAmt)) * (0.58 + 0.42 * ease);

      obj.group.visible = true;
      obj.group.position.set(x, y, z);
      obj.group.rotation.set(0, flipRot, offset * fanAngle * ease);
      obj.group.scale.setScalar(cardScale);

      const u = obj.faceMat.uniforms;
      u.uTime.value = t;
      u.uHover.value = compact ? 0.3 : THREE.MathUtils.lerp(0.28, 0.95, focusAmt);
      u.uTilt.value.set(
        Math.max(-1.45, Math.min(1.45, (fanRig.rotation.y + offset * 0.09) * 2.1)),
        Math.max(-1.45, Math.min(1.45, fanRig.rotation.x * 2.1))
      );
      u.uIsLoupe.value = 0.0;
      u.uWavePos.value = 2.0;
      const reveal = (!compact && dealing && !reduce)
        ? (-0.12 + ease * 1.42)
        : 2.0;
      u.uReveal.value = reveal;
      u.uLoupe.value.set(0.5, 0.56, 0.0);
      applyMotion(obj);

      if (obj.auraMat) {
        obj.auraMat.uniforms.uTime.value = t;
        obj.auraMat.uniforms.uTilt.value = fanRig.rotation.y * 1.45 + fanRig.rotation.x * 0.6 + offset * 0.12;
      }

      fanRig.add(obj.group);
      objs.push(obj);
    }

    if (!objs.length) return;

    const outerAngle = Math.abs(mid * fanAngle);
    const rotCardHalfW = 0.62 * Math.cos(outerAngle) + 0.82 * Math.sin(outerAngle);
    const halfW = mid * spreadX + rotCardHalfW + (compact ? 0.12 : 0.14);
    const halfH = compact ? 0.96 : 1.06;
    const frontMargin = maxFrontZ + Math.sin(Math.abs(fanRig.rotation.y)) * halfW * 0.38 + 0.10;
    const camZ = fitDistance(halfW, halfH, camera.aspect, compact ? 1.08 : 1.05, frontMargin);

    camera.position.set(0, compact ? -0.01 : 0.03, camZ);
    camera.lookAt(0, compact ? -0.02 : 0.02, 0);
    renderer.render(scene, camera);

    for (const obj of objs) {
      obj.group.visible = false;
      scene.add(obj.group);
    }
  };

  let paused = document.hidden;

  const tick = (now) => {
    if (!activeTable || paused) return;
    activeTable.raf = requestAnimationFrame(tick);

    const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001)) : 0.00833;
    lastNow = now;
    elapsed += dt;
    const t = elapsed;

    const vh = window.innerHeight || 1;
    const vw = window.innerWidth || 1;
    if (canvas.clientWidth !== vw || canvas.clientHeight !== vh) syncSize();

    const navRect = navEl?.isConnected ? navEl.getBoundingClientRect() : null;
    const navClip = navRect && navRect.top <= 16 ? Math.max(0, Math.round(navRect.bottom)) : 0;

    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);

    // Full-viewport 3D Relight Loupe: larger hero framing + silky 1x-3x pinch-zoom & pan with ZERO box cutoff!
    if (loupeState.id && slotEls.loupeEl) {
      const wantY = loupeState.targetY + (loupeState.gyroOn ? loupeState.gyroY : 0);
      const wantX = loupeState.targetX + (loupeState.gyroOn ? loupeState.gyroX : 0);
      loupeState.rotY = damp(loupeState.rotY, Math.max(-1.05, Math.min(1.05, wantY)), 11, dt);
      loupeState.rotX = damp(loupeState.rotX, Math.max(-0.58, Math.min(0.58, wantX)), 11, dt);
      loupeState.flipAngle = damp(loupeState.flipAngle, loupeState.flipped ? Math.PI : 0, 8.5, dt);
      loupeState.zoom = damp(loupeState.zoom, loupeState.targetZoom, 14, dt);
      loupeState.panX = damp(loupeState.panX, loupeState.targetPanX, 14, dt);
      loupeState.panY = damp(loupeState.panY, loupeState.targetPanY, 14, dt);
      loupeState.lensOpen = damp(loupeState.lensOpen, loupeState.magnify && !loupeState.flipped ? 1 : 0, 14, dt);
      loupeState.lensX = damp(loupeState.lensX, loupeState.lensTargetX, 16, dt);
      loupeState.lensY = damp(loupeState.lensY, loupeState.lensTargetY, 16, dt);

      const reportedZoom = loupeState.zoom < 1.02 && loupeState.targetZoom <= 1.01 ? 1 : loupeState.zoom;
      if (Math.abs(reportedZoom - loupeState.lastReportedZoom) > 0.025 || (reportedZoom === 1 && loupeState.lastReportedZoom !== 1)) {
        loupeState.lastReportedZoom = reportedZoom;
        loupeState.onZoomChange?.(reportedZoom);
      }

      const loupeCard = rosterMap.get(loupeState.id);
      const waveDur = loupeCard?.rarity === "elder" ? 1.05 : 0.78;
      const waveElapsed = reduce ? 10 : (now - loupeState.awakenStart) * 0.001;
      const wavePos = waveElapsed < waveDur ? (-0.30 + (waveElapsed / waveDur) * 1.78) : 2.0;
      tuneStudioLights(studioLights, loupeCard, true);

      // Calm idle breathing gently tapers down as you zoom in for crisp detail inspection
      const idleScale = Math.max(0.15, 1 - (loupeState.zoom - 1) * 0.55);
      const idleY = reduce || loupeState.gyroOn ? 0 : Math.sin(t * 0.72) * 0.085 * idleScale;
      const idleX = reduce || loupeState.gyroOn ? 0 : Math.cos(t * 0.55) * 0.038 * idleScale;

      const obj = cardMeshes.get(loupeState.id);
      if (obj) {
        const rect = slotEls.loupeEl.getBoundingClientRect();
        const aspect = vw / vh;
        const fracH = Math.max(0.28, rect.height / vh);
        const fracW = Math.max(0.42, rect.width / vw);
        const zH = 0.76 / (tanHalfFov * fracH);
        const zW = 0.55 / (tanHalfFov * aspect * fracW);
        const baseCamZ = Math.max(zH, zW) * 1.03 + 0.18;
        const camZ = Math.max(0.95, baseCamZ / Math.max(1, loupeState.zoom));

        // Center card inside the Loupe slot at 1x, gliding smoothly toward full-screen center as you pinch-zoom in
        const slotCy = (rect.top + rect.bottom) * 0.5;
        const zoomBlend = Math.min(1, Math.max(0, (loupeState.zoom - 1) / 0.85));
        const targetScreenCy = slotCy * (1 - zoomBlend) + (vh * 0.5) * zoomBlend;
        const worldVisH = 2 * camZ * tanHalfFov;
        const shiftWorldY = ((vh * 0.5 - targetScreenCy) / vh) * worldVisH;

        const rotX = loupeState.rotX + idleX;
        const rotY = loupeState.rotY + idleY + loupeState.flipAngle;
        const rawYaw = rotY - loupeState.flipAngle;

        obj.group.visible = true;
        obj.group.position.set(loupeState.panX, shiftWorldY + loupeState.panY, 0);
        obj.group.rotation.set(rotX, rotY, 0);
        obj.group.scale.setScalar(1.0);

        pedestal.visible = loupeState.zoom < 1.35;
        pedestal.position.set(loupeState.panX, shiftWorldY + loupeState.panY - 0.82, -0.08);
        const pedCol = loupeCard?.rarity === "elder"
          ? 0xffc85a
          : loupeCard?.rarity === "rare"
            ? 0x3dbe86
            : loupeCard?.colour || "#e2b43a";
        pedestalMat.color.set(pedCol);
        pedestalMat.opacity = reduce ? 0.10 : 0.12 + 0.05 * Math.sin(t * 1.1);

        const u = obj.faceMat.uniforms;
        u.uTime.value = t;
        u.uHover.value = 1.0;
        u.uTilt.value.set(
          Math.max(-1.45, Math.min(1.45, rawYaw * 2.15)),
          Math.max(-1.45, Math.min(1.45, rotX * 2.15))
        );
        u.uIsLoupe.value = 1.0;
        u.uWavePos.value = wavePos;
        u.uLoupe.value.set(loupeState.lensX, loupeState.lensY, loupeState.lensOpen);
        applyMotion(obj);
        if (obj.auraMat) {
          obj.auraMat.uniforms.uTime.value = t;
          obj.auraMat.uniforms.uTilt.value = rawYaw * 1.45 + rotX * 0.7;
        }

        // Store exact projected card screen bounds so 2.4x Lens & pinch anchor track accurately at any zoom!
        const pxPerUnit = vh / worldVisH;
        loupeState.projH = CARD_H * pxPerUnit;
        loupeState.projW = CARD_W * pxPerUnit;
        loupeState.projCx = vw * 0.5 + loupeState.panX * pxPerUnit;
        loupeState.projCy = targetScreenCy - loupeState.panY * pxPerUnit;

        renderer.setViewport(0, 0, vw, vh);
        renderer.setScissor(0, 0, vw, vh);
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        camera.position.set(0, 0, camZ);
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
        obj.group.visible = false;
        pedestal.visible = false;
      }
      return;
    }

    tuneStudioLights(studioLights, null, false);
    pedestal.visible = false;

    // 1. Live Draft / Team Fan Stage
    if (slotEls.stage && stageState.mode !== "empty") {
      stageState.dragX = damp(stageState.dragX, stageState.targetX, 11, dt);
      stageState.dragY = damp(stageState.dragY, stageState.targetY, 11, dt);
      for (let i = 0; i < stageState.focusWeights.length; i += 1) {
        const want = i === stageState.focusIndex ? 1 : 0;
        stageState.focusWeights[i] = reduce ? want : damp(stageState.focusWeights[i], want, 14, dt);
      }

      const rect = slotEls.stage.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        if (stageState.mode === "sealed" || stageState.mode === "tearing") {
          sealedPack.reset();
          sealedPack.setHouseColour(stageState.houseColour);
          sealedPack.setStamp(stageState.stamp);
          sealedPack.group.visible = true;
          const tearing = stageState.mode === "tearing";
          const tearP = tearing
            ? (reduce ? 1 : Math.max(0, Math.min(1, (now - stageState.tearStarted) / 720)))
            : 0;
          if (tearing) sealedPack.setTear(tearP);
          if (tearing && tearP >= 1 && stageState.ids.length) {
            stageState.mode = "dealing";
            stageState.dealStarted = now;
          }
          const idleY = reduce || tearing ? 0 : Math.sin(t * 0.68) * 0.30;
          const idleX = reduce || tearing ? 0 : Math.sin(t * 0.44) * 0.06;
          const bob = reduce || tearing ? 0 : Math.sin(t * 1.15) * 0.028;
          sealedPack.group.position.set(0, bob - tearP * 0.08, 0);
          sealedPack.group.rotation.set(idleX + stageState.dragY * 0.55, idleY + stageState.dragX * 1.0, 0);
          const camZ = fitDistance(0.72, 1.02, camera.aspect, 1.16, 0.25);
          camera.position.set(0, 0.01, camZ);
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
          sealedPack.group.visible = false;
        } else {
          const p = stageState.mode === "dealing"
            ? (reduce ? 1 : Math.max(0, Math.min(1, (now - stageState.dealStarted) / 760)))
            : 1;
          if (stageState.mode === "dealing" && p >= 1) stageState.mode = "fan";

          renderFanIds(
            stageState.ids,
            t,
            stageState.dragX,
            stageState.dragY,
            p,
            false,
            stageState.focusWeights
          );
        }
      }, 0, navClip);
    }

    // 1b. Live 3D mini-fan for the tapped Everyone's Decks envelope
    if (slotEls.miniFan?.el && miniState.ids.length) {
      miniState.dragX = damp(miniState.dragX, miniState.targetX, 11, dt);
      miniState.dragY = damp(miniState.dragY, miniState.targetY, 11, dt);
      const rect = slotEls.miniFan.el.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        renderFanIds(miniState.ids, t, miniState.dragX, miniState.dragY, 1, true, null);
      }, 8, navClip);
    }

    // 2. Locked-in Hand ("Your side") — 5 or 6 real 3D cards with live auras + POM, clipped cleanly to scroll rail
    const handRailRect = slotEls.handCards[0]?.rail?.getBoundingClientRect() || null;
    for (const slot of slotEls.handCards) {
      slot.cx = damp(slot.cx, slot.tx, 12, dt);
      slot.cy = damp(slot.cy, slot.ty, 12, dt);
      slot.hover = damp(slot.hover, slot.th, 12, dt);
      const rect = slot.el.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        const card = rosterMap.get(slot.id);
        const rCode = RARITY_CODE[card?.rarity] ?? 0;
        const amp = rCode >= 5 ? 0.18 : rCode >= 4 ? 0.15 : rCode >= 2 ? 0.11 : 0.06;
        const idleY = reduce ? 0 : Math.sin(t * 0.85 + slot.phase) * amp;
        const idleX = reduce ? 0 : Math.cos(t * 0.62 + slot.phase) * (amp * 0.45);
        renderSingleCard(slot.id, t, slot.cy + idleX, slot.cx + idleY, slot.hover, 1.0 + slot.hover * 0.05, 1.07, 0.20, false);
      }, 10, navClip, handRailRect);
    }

    // 3. Twenty Champions Draft Market (scissor-culled to visible slots & their house rail)
    let lastRail = null;
    let railRect = null;
    for (const slot of slotEls.tableCards) {
      slot.cx = damp(slot.cx, slot.tx, 12, dt);
      slot.cy = damp(slot.cy, slot.ty, 12, dt);
      slot.hover = damp(slot.hover, slot.th, 12, dt);
      if (slot.rail !== lastRail) {
        lastRail = slot.rail;
        railRect = lastRail ? lastRail.getBoundingClientRect() : null;
      }
      const rect = slot.el.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        const card = rosterMap.get(slot.id);
        const rCode = RARITY_CODE[card?.rarity] ?? 0;
        const amp = rCode >= 5 ? 0.18 : rCode >= 4 ? 0.14 : rCode >= 2 ? 0.095 : 0.055;
        const idleY = reduce ? 0 : Math.sin(t * 0.75 + slot.phase) * amp;
        const idleX = reduce ? 0 : Math.cos(t * 0.55 + slot.phase) * (amp * 0.4);
        renderSingleCard(slot.id, t, slot.cy + idleX, slot.cx + idleY, slot.hover, 1.0 + slot.hover * 0.05, 1.07, 0.20, false);
      }, 8, navClip, railRect);
    }
  };

  const onVis = () => {
    paused = document.hidden;
    if (!paused && activeTable) {
      lastNow = 0;
      activeTable.raf = requestAnimationFrame(tick);
    } else if (activeTable) {
      cancelAnimationFrame(activeTable.raf);
    }
  };
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("resize", syncSize);

  const cleanupSlots = () => {
    while (pointerCleanup.length) pointerCleanup.pop()();
    for (const o of cardMeshes.values()) {
      scene.remove(o.group);
      fanRig.remove(o.group);
      o.dispose();
    }
    cardMeshes.clear();
  };

  const api = {
    bindSlots(root, onStageTap = null) {
      while (pointerCleanup.length) pointerCleanup.pop()();
      slotEls.stage = root.querySelector("#pack-stage-slot");
      slotEls.loupeEl = root.querySelector("#loupe-card-slot");
      slotEls.onStageTap = onStageTap;
      slotEls.miniFan = null;
      slotEls.handCards = [];
      slotEls.tableCards = [];
      miniState.ids = [];

      // Drag/move tilt + direct tap-to-focus on the 3D Team Draft Stage
      if (slotEls.stage) {
        let dragging = false;
        let moved = 0;
        let startX = 0;
        let startY = 0;
        const onDown = (e) => {
          dragging = true;
          moved = 0;
          startX = e.clientX;
          startY = e.clientY;
        };
        const onMove = (e) => {
          const r = slotEls.stage.getBoundingClientRect();
          if (!r.width || !r.height) return;
          if (dragging) {
            const dxPx = e.clientX - startX;
            const dyPx = e.clientY - startY;
            moved = Math.max(moved, Math.hypot(dxPx, dyPx));
            const dx = dxPx / Math.max(120, r.width * 0.5);
            const dy = dyPx / Math.max(120, r.height * 0.5);
            stageState.targetX = Math.max(-0.46, Math.min(0.46, dx * 0.45));
            stageState.targetY = Math.max(-0.26, Math.min(0.26, dy * 0.30));
          } else if (e.pointerType === "mouse") {
            const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
            const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
            stageState.targetX = nx * 0.24;
            stageState.targetY = ny * 0.14;
          }
        };
        const onUp = (e) => {
          if (dragging && moved < 9 && stageState.mode === "fan" && stageState.ids.length && slotEls.onStageTap) {
            const r = slotEls.stage.getBoundingClientRect();
            const nx = Math.max(0, Math.min(0.999, (e.clientX - r.left) / Math.max(1, r.width)));
            const idx = Math.floor(nx * stageState.ids.length);
            slotEls.onStageTap(idx, stageState.ids[idx]);
          }
          dragging = false;
          stageState.targetX = 0;
          stageState.targetY = 0;
        };
        const onStageLeave = () => {
          dragging = false;
          stageState.targetX = 0;
          stageState.targetY = 0;
        };
        slotEls.stage.addEventListener("pointerdown", onDown);
        slotEls.stage.addEventListener("pointermove", onMove, { passive: true });
        slotEls.stage.addEventListener("pointerup", onUp);
        slotEls.stage.addEventListener("pointercancel", onStageLeave);
        slotEls.stage.addEventListener("pointerleave", onStageLeave);
        pointerCleanup.push(() => {
          slotEls.stage?.removeEventListener("pointerdown", onDown);
          slotEls.stage?.removeEventListener("pointermove", onMove);
          slotEls.stage?.removeEventListener("pointerup", onUp);
          slotEls.stage?.removeEventListener("pointercancel", onStageLeave);
          slotEls.stage?.removeEventListener("pointerleave", onStageLeave);
        });
      }

      // Multi-touch Pinch-to-Zoom (1x-3x), Pan, Double-Tap Zoom, Wheel Zoom, Tilt & 2.4x Optical Lens
      if (slotEls.loupeEl) {
        const activePointers = new Map();
        let pinchStartDist = 0;
        let pinchStartZoom = 1;
        let pinchPrevMidX = 0;
        let pinchPrevMidY = 0;
        let singleDownX = 0;
        let singleDownY = 0;
        let singleMoved = 0;
        let lastX = 0;
        let lastY = 0;
        let lastTapTime = 0;
        let lastTapX = 0;
        let lastTapY = 0;
        let lastZoomToggleAt = 0;
        let wasPinching = false;

        const updateLens = (e) => {
          const w = Math.max(80, loupeState.projW);
          const h = Math.max(110, loupeState.projH);
          const u = (e.clientX - (loupeState.projCx - w * 0.5)) / w;
          const v = 1 - (e.clientY - (loupeState.projCy - h * 0.5)) / h;
          loupeState.lensTargetX = Math.max(0.06, Math.min(0.94, u));
          loupeState.lensTargetY = Math.max(0.06, Math.min(0.94, v));
        };

        const setZoom = (nextZoom) => {
          loupeState.targetZoom = Math.max(1, Math.min(3.0, nextZoom));
          if (loupeState.targetZoom <= 1.02) {
            loupeState.targetZoom = 1;
            loupeState.targetPanX = 0;
            loupeState.targetPanY = 0;
          } else {
            clampLoupePan();
          }
          loupeState.onZoomChange?.(loupeState.targetZoom);
        };

        const zoomAround = (nextZoom, focusX, focusY, dragDx = 0, dragDy = 0) => {
          const prevZoom = loupeState.targetZoom;
          const clamped = Math.max(1, Math.min(3.0, nextZoom));
          if (clamped > 1.02) {
            const curZ = Math.max(1, loupeState.zoom);
            const pxScale1 = Math.max(120, loupeState.projH / curZ) / CARD_H;
            const baseCx = (window.innerWidth || 1) * 0.5;
            const baseCy = loupeState.projCy + loupeState.panY * (pxScale1 * curZ);
            const invDelta = (1 / clamped) - (1 / prevZoom);
            loupeState.targetPanX += ((focusX - baseCx) / pxScale1) * invDelta + dragDx / (pxScale1 * clamped);
            loupeState.targetPanY -= ((focusY - baseCy) / pxScale1) * invDelta + dragDy / (pxScale1 * clamped);
          }
          setZoom(clamped);
        };

        const toggleDoubleTapZoom = (clientX, clientY) => {
          const nowMs = performance.now();
          if (nowMs - lastZoomToggleAt < 380 || loupeState.magnify) return;
          lastZoomToggleAt = nowMs;
          lastTapTime = 0;
          if (loupeState.targetZoom > 1.15) {
            setZoom(1);
          } else {
            zoomAround(2.1, clientX, clientY);
          }
        };

        const startPinch = () => {
          const pts = [...activePointers.values()];
          if (pts.length < 2) return;
          pinchStartDist = Math.max(20, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
          pinchStartZoom = loupeState.targetZoom;
          pinchPrevMidX = (pts[0].x + pts[1].x) * 0.5;
          pinchPrevMidY = (pts[0].y + pts[1].y) * 0.5;
          wasPinching = true;
        };

        const onDown = (e) => {
          activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          try { slotEls.loupeEl.setPointerCapture?.(e.pointerId); } catch {}
          if (activePointers.size >= 2) {
            startPinch();
            return;
          }
          wasPinching = false;
          singleDownX = e.clientX;
          singleDownY = e.clientY;
          singleMoved = 0;
          lastX = e.clientX;
          lastY = e.clientY;
          if (loupeState.magnify) updateLens(e);
        };

        const onMove = (e) => {
          if (activePointers.has(e.pointerId)) {
            activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }

          // 2-finger pinch-to-zoom anchored on finger midpoint + simultaneous pan
          if (activePointers.size >= 2) {
            const pts = [...activePointers.values()];
            const dist = Math.max(20, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
            const midX = (pts[0].x + pts[1].x) * 0.5;
            const midY = (pts[0].y + pts[1].y) * 0.5;
            const nextZ = pinchStartDist > 0 ? pinchStartZoom * (dist / pinchStartDist) : loupeState.targetZoom;
            zoomAround(nextZ, midX, midY, midX - pinchPrevMidX, midY - pinchPrevMidY);
            pinchPrevMidX = midX;
            pinchPrevMidY = midY;
            return;
          }

          const dragging = activePointers.size === 1;
          if (loupeState.magnify) {
            if (dragging || e.pointerType === "mouse") {
              updateLens(e);
              const r = slotEls.loupeEl.getBoundingClientRect();
              const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
              const ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
              loupeState.targetY = nx * 0.24;
              loupeState.targetX = ny * 0.16;
            }
            return;
          }

          if (dragging && !wasPinching) {
            const dxPx = e.clientX - lastX;
            const dyPx = e.clientY - lastY;
            singleMoved = Math.max(singleMoved, Math.hypot(e.clientX - singleDownX, e.clientY - singleDownY));
            lastX = e.clientX;
            lastY = e.clientY;
            if (loupeState.targetZoom > 1.12) {
              // While zoomed in, 1-finger drag pans smoothly across details AND gently shifts 3D light/tilt!
              const pxScale = Math.max(180, loupeState.projH) / CARD_H;
              loupeState.targetPanX += dxPx / pxScale;
              loupeState.targetPanY -= dyPx / pxScale;
              clampLoupePan();
              loupeState.targetY = Math.max(-0.55, Math.min(0.55, loupeState.targetY + dxPx / 280));
              loupeState.targetX = Math.max(-0.34, Math.min(0.34, loupeState.targetX + dyPx / 320));
            } else {
              loupeState.targetY = Math.max(-1.05, Math.min(1.05, loupeState.targetY + dxPx / 110));
              loupeState.targetX = Math.max(-0.58, Math.min(0.58, loupeState.targetX + dyPx / 130));
            }
          } else if (!dragging && e.pointerType === "mouse") {
            const r = slotEls.loupeEl.getBoundingClientRect();
            const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
            const ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
            loupeState.targetY = nx * 0.40;
            loupeState.targetX = ny * 0.24;
          }
        };

        const onUp = (e) => {
          const hadOne = activePointers.size === 1 && !wasPinching;
          activePointers.delete(e.pointerId);
          if (activePointers.size === 1) {
            const rem = [...activePointers.values()][0];
            lastX = rem.x;
            lastY = rem.y;
          } else if (activePointers.size === 0) {
            // Double-tap anywhere on the card toggles 2.1x zoom focused where you tapped!
            if (hadOne && singleMoved < 14 && !loupeState.magnify) {
              const nowMs = performance.now();
              if (nowMs - lastTapTime < 420 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 44) {
                toggleDoubleTapZoom(e.clientX, e.clientY);
              } else {
                lastTapTime = nowMs;
                lastTapX = e.clientX;
                lastTapY = e.clientY;
              }
            }
            wasPinching = false;
          }
        };

        const onLostCapture = (e) => {
          activePointers.delete(e.pointerId);
          if (activePointers.size === 0) wasPinching = false;
        };

        const onDblClick = (e) => {
          toggleDoubleTapZoom(e.clientX, e.clientY);
        };

        const onLeave = () => {
          if (activePointers.size === 0 && loupeState.targetZoom <= 1.05) {
            loupeState.targetX = 0;
            loupeState.targetY = 0;
          }
        };

        // Desktop scroll-wheel & MacBook trackpad pinch-zoom anchored under cursor
        const onWheel = (e) => {
          e.preventDefault();
          const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0024));
          zoomAround(loupeState.targetZoom * factor, e.clientX, e.clientY);
        };

        // Prevent iOS Safari / Android Chrome native page pinch from hijacking card pinch-to-zoom
        const preventGesture = (e) => e.preventDefault();
        const onTouchMove = (e) => {
          if (e.touches && e.touches.length >= 2) e.preventDefault();
        };

        slotEls.loupeEl.addEventListener("pointerdown", onDown);
        slotEls.loupeEl.addEventListener("pointermove", onMove, { passive: true });
        slotEls.loupeEl.addEventListener("pointerup", onUp);
        slotEls.loupeEl.addEventListener("pointercancel", onUp);
        slotEls.loupeEl.addEventListener("lostpointercapture", onLostCapture);
        slotEls.loupeEl.addEventListener("dblclick", onDblClick);
        slotEls.loupeEl.addEventListener("pointerleave", onLeave);
        slotEls.loupeEl.addEventListener("wheel", onWheel, { passive: false });
        slotEls.loupeEl.addEventListener("touchmove", onTouchMove, { passive: false });
        slotEls.loupeEl.addEventListener("gesturestart", preventGesture, { passive: false });
        slotEls.loupeEl.addEventListener("gesturechange", preventGesture, { passive: false });
        pointerCleanup.push(() => {
          slotEls.loupeEl?.removeEventListener("pointerdown", onDown);
          slotEls.loupeEl?.removeEventListener("pointermove", onMove);
          slotEls.loupeEl?.removeEventListener("pointerup", onUp);
          slotEls.loupeEl?.removeEventListener("pointercancel", onUp);
          slotEls.loupeEl?.removeEventListener("lostpointercapture", onLostCapture);
          slotEls.loupeEl?.removeEventListener("dblclick", onDblClick);
          slotEls.loupeEl?.removeEventListener("pointerleave", onLeave);
          slotEls.loupeEl?.removeEventListener("wheel", onWheel);
          slotEls.loupeEl?.removeEventListener("touchmove", onTouchMove);
          slotEls.loupeEl?.removeEventListener("gesturestart", preventGesture);
          slotEls.loupeEl?.removeEventListener("gesturechange", preventGesture);
        });
      }

      root.querySelectorAll("[data-hand-card]").forEach((el, idx) => {
        const rail = el.closest(".hand-stage");
        const slot = { el, rail, id: el.dataset.handCard, phase: idx * 1.25, tx: 0, ty: 0, cx: 0, cy: 0, th: 0, hover: 0 };
        attachTilt(el, slot, 0.30, 0.20);
        slotEls.handCards.push(slot);
      });

      root.querySelectorAll("[data-table-card]").forEach((el, idx) => {
        const rail = el.closest(".mint-rail");
        const slot = { el, rail, id: el.dataset.tableCard, phase: idx * 0.72, tx: 0, ty: 0, cx: 0, cy: 0, th: 0, hover: 0 };
        attachTilt(el, slot, 0.28, 0.18);
        slotEls.tableCards.push(slot);
      });
    },

    setSealPress(amount) {
      stageState.stamp = Math.max(0, Math.min(1, Number(amount) || 0));
    },

    beginTear(ids) {
      stageState.ids = ids && ids.length ? [...ids] : stageState.ids;
      if (reduce) {
        stageState.mode = stageState.ids.length ? "fan" : "empty";
        stageState.focusIndex = Math.floor(stageState.ids.length / 2);
        stageState.focusWeights = Array.from({ length: Math.max(6, stageState.ids.length) }, (_, idx) => (idx === stageState.focusIndex ? 1 : 0));
        return;
      }
      stageState.mode = "tearing";
      stageState.tearStarted = performance.now();
      stageState.stamp = 1;
    },

    showEmpty() {
      stageState.mode = "empty";
      stageState.ids = [];
      stageState.focusIndex = 0;
      stageState.stamp = 0;
    },

    showSealed(opts = {}) {
      stageState.mode = "sealed";
      stageState.ids = Array.isArray(opts.ids) ? [...opts.ids] : [];
      stageState.focusIndex = 2;
      stageState.stamp = 0;
      stageState.houseColour = opts.colour || "#e2b43a";
      sealedPack.setHouseColour(stageState.houseColour);
    },

    showPackFan(ids, animateDeal = false) {
      if (!ids || !ids.length) {
        stageState.mode = "empty";
        stageState.ids = [];
        return;
      }
      stageState.ids = [...ids];
      stageState.focusIndex = Math.floor(ids.length / 2);
      stageState.focusWeights = Array.from({ length: Math.max(6, ids.length) }, (_, idx) => (idx === stageState.focusIndex ? 1 : 0));
      stageState.mode = animateDeal && !reduce ? "dealing" : "fan";
      stageState.dealStarted = performance.now();
    },

    stageMode() {
      return stageState.mode;
    },

    captureFanSnapshot(ids, width = 420, height = 280) {
      if (!ids || !ids.length) return "";
      const w = Math.max(160, Math.round(width));
      const h = Math.max(120, Math.round(height));
      if (snapTarget.width !== w || snapTarget.height !== h) snapTarget.setSize(w, h);

      const prevTarget = renderer.getRenderTarget();
      const prevViewport = new THREE.Vector4();
      const prevScissor = new THREE.Vector4();
      renderer.getViewport(prevViewport);
      renderer.getScissor(prevScissor);
      const prevScissorTest = renderer.getScissorTest();

      renderer.setRenderTarget(snapTarget);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, w, h);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderFanIds(ids, 0.8, 0.04, 0.02, 1, true, null);

      const pixels = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(snapTarget, 0, 0, w, h, pixels);
      renderer.setRenderTarget(prevTarget);
      renderer.setViewport(prevViewport);
      renderer.setScissor(prevScissor);
      renderer.setScissorTest(prevScissorTest);
      renderer.setClearColor(0x000000, 0);

      const canvas2d = document.createElement("canvas");
      canvas2d.width = w;
      canvas2d.height = h;
      const ctx = canvas2d.getContext("2d");
      const image = ctx.createImageData(w, h);
      for (let y = 0; y < h; y += 1) {
        const src = (h - 1 - y) * w * 4;
        const dst = y * w * 4;
        image.data.set(pixels.subarray(src, src + w * 4), dst);
      }
      ctx.putImageData(image, 0, 0);
      return canvas2d.toDataURL("image/png");
    },

    bindMiniFan(el, ids, onTap = null) {
      slotEls.miniFan = el ? { el } : null;
      slotEls.onMiniTap = onTap;
      miniState.ids = ids && ids.length ? [...ids] : [];
      miniState.dragX = 0;
      miniState.dragY = 0;
      miniState.targetX = 0;
      miniState.targetY = 0;
      if (!el) return;

      let dragging = false;
      let moved = 0;
      let startX = 0;
      let startY = 0;
      const onDown = (e) => {
        dragging = true;
        moved = 0;
        startX = e.clientX;
        startY = e.clientY;
      };
      const onMove = (e) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        if (dragging) {
          const dxPx = e.clientX - startX;
          const dyPx = e.clientY - startY;
          moved = Math.max(moved, Math.hypot(dxPx, dyPx));
          miniState.targetX = Math.max(-0.42, Math.min(0.42, (dxPx / Math.max(90, r.width * 0.5)) * 0.42));
          miniState.targetY = Math.max(-0.24, Math.min(0.24, (dyPx / Math.max(90, r.height * 0.5)) * 0.28));
        } else if (e.pointerType === "mouse") {
          const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
          const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
          miniState.targetX = nx * 0.22;
          miniState.targetY = ny * 0.12;
        }
      };
      const onUp = (e) => {
        if (dragging && moved < 10 && miniState.ids.length && slotEls.onMiniTap) {
          const r = el.getBoundingClientRect();
          const nx = Math.max(0, Math.min(0.999, (e.clientX - r.left) / Math.max(1, r.width)));
          const idx = Math.floor(nx * miniState.ids.length);
          slotEls.onMiniTap(idx, miniState.ids[idx]);
        }
        dragging = false;
        miniState.targetX = 0;
        miniState.targetY = 0;
      };
      const onLeave = () => {
        dragging = false;
        miniState.targetX = 0;
        miniState.targetY = 0;
      };
      el.addEventListener("pointerdown", onDown);
      el.addEventListener("pointermove", onMove, { passive: true });
      el.addEventListener("pointerup", onUp);
      el.addEventListener("pointercancel", onLeave);
      el.addEventListener("pointerleave", onLeave);
      pointerCleanup.push(() => {
        el.removeEventListener("pointerdown", onDown);
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onLeave);
        el.removeEventListener("pointerleave", onLeave);
      });
    },

    focusFanCard(index) {
      stageState.focusIndex = index;
    },

    onLoupeZoom(cb) {
      loupeState.onZoomChange = cb;
    },

    openLoupe(id) {
      loupeState.id = id;
      loupeState.rotX = 0;
      loupeState.rotY = -0.35;
      loupeState.targetX = 0;
      loupeState.targetY = 0;
      loupeState.flipAngle = 0;
      loupeState.flipped = false;
      loupeState.zoom = 1;
      loupeState.targetZoom = 1;
      loupeState.panX = 0;
      loupeState.panY = 0;
      loupeState.targetPanX = 0;
      loupeState.targetPanY = 0;
      loupeState.lastReportedZoom = 1;
      loupeState.magnify = false;
      loupeState.lensOpen = 0;
      loupeState.lensX = 0.5;
      loupeState.lensY = 0.56;
      loupeState.lensTargetX = 0.5;
      loupeState.lensTargetY = 0.56;
      loupeState.awakenStart = performance.now();
      loupeState.onZoomChange?.(1);
    },

    resetLoupeZoom() {
      loupeState.targetZoom = 1;
      loupeState.targetPanX = 0;
      loupeState.targetPanY = 0;
      loupeState.targetX = 0;
      loupeState.targetY = 0;
      loupeState.onZoomChange?.(1);
    },

    setLoupeZoom(z) {
      loupeState.targetZoom = Math.max(1, Math.min(3.0, Number(z) || 1));
      if (loupeState.targetZoom <= 1.02) {
        loupeState.targetZoom = 1;
        loupeState.targetPanX = 0;
        loupeState.targetPanY = 0;
      } else {
        clampLoupePan();
      }
      loupeState.onZoomChange?.(loupeState.targetZoom);
    },

    flipLoupe() {
      loupeState.flipped = !loupeState.flipped;
      if (loupeState.flipped) loupeState.magnify = false;
    },

    setLoupeMagnify(on) {
      loupeState.magnify = Boolean(on);
      if (loupeState.magnify) {
        loupeState.flipped = false;
        loupeState.lensTargetX = 0.5;
        loupeState.lensTargetY = 0.56;
      }
      return loupeState.magnify;
    },

    async toggleGyro() {
      if (loupeState.gyroOn) {
        stopGyro();
        return "off";
      }
      if (typeof window.DeviceOrientationEvent === "undefined") return "unsupported";
      try {
        if (typeof window.DeviceOrientationEvent.requestPermission === "function") {
          const res = await window.DeviceOrientationEvent.requestPermission();
          if (res !== "granted") return "denied";
        }
        loupeState.gyroOn = true;
        loupeState.gyroBaseBeta = null;
        loupeState.gyroBaseGamma = null;
        window.addEventListener("deviceorientation", onDeviceOrientation, { passive: true });
        return "on";
      } catch {
        return "denied";
      }
    },

    closeLoupe() {
      loupeState.id = null;
      loupeState.flipped = false;
      loupeState.magnify = false;
      loupeState.lensOpen = 0;
      loupeState.zoom = 1;
      loupeState.targetZoom = 1;
      loupeState.panX = 0;
      loupeState.panY = 0;
      loupeState.targetPanX = 0;
      loupeState.targetPanY = 0;
      stopGyro();
    }
  };

  activeTable = {
    renderer,
    scene,
    geos,
    backTex,
    packTex,
    defaultGBuf,
    faceTextures,
    gbufTextures,
    cardMeshes,
    sealedPack,
    snapTarget,
    pedestalGeo,
    pedestalMat,
    stopGyro,
    cleanupSlots,
    onVis,
    onResize: syncSize,
    raf: 0
  };

  if (!paused) activeTable.raf = requestAnimationFrame(tick);
  return api;
}
