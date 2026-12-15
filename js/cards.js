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
  common: ""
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

  const aura = new THREE.PlaneGeometry(CARD_W * 1.36, CARD_H * 1.30);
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
    fonts.load("600 22px Outfit")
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

function paintCardFaceTexture(card) {
  const W = 512;
  const H = 716;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const rarity = card.rarity || "common";
  const isDarkStock = rarity === "ultra" || rarity === "s" || rarity === "wild" || rarity === "rare";
  const hex = card.colour || "#e2b43a";

  let loadedImg = null;

  const draw = () => {
    ctx.clearRect(0, 0, W, H);

    // 1. Card stock background per rarity tier
    if (rarity === "ultra") {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#120c10");
      bg.addColorStop(0.5, "#191114");
      bg.addColorStop(1, "#0b090c");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } else if (rarity === "s") {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#241b0a");
      bg.addColorStop(0.45, "#151109");
      bg.addColorStop(1, "#2a1e0b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } else if (rarity === "rare") {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#132226");
      bg.addColorStop(0.5, "#0d171a");
      bg.addColorStop(1, "#18272b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } else if (rarity === "elder") {
      const bg = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H / 2, 440);
      bg.addColorStop(0, "#f0e1be");
      bg.addColorStop(0.75, "#e0cb9e");
      bg.addColorStop(1, "#c8ad79");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } else if (rarity === "wild") {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0d1f18");
      bg.addColorStop(1, "#07130f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    } else {
      // Common: real matte warm ivory collector stock
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#f5ecd6");
      bg.addColorStop(1, "#eae0c5");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    }

    paintPaperTooth(ctx, W, H, rarity === "common" ? 0.065 : 0.035, isDarkStock);

    // 2. Outer collector border frame
    const outerPad = 14;
    if (rarity === "s") {
      // Heavy warm gold foil border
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
    } else if (rarity === "ultra") {
      // Ornate etched museum gold + crimson/team fillet
      const prismGold = ctx.createLinearGradient(0, 0, W, H);
      prismGold.addColorStop(0, "#fff5d2");
      prismGold.addColorStop(0.35, "#f0c85c");
      prismGold.addColorStop(0.65, hex);
      prismGold.addColorStop(1, "#f7e097");
      ctx.strokeStyle = prismGold;
      ctx.lineWidth = 8;
      roundPath(ctx, outerPad, outerPad, W - outerPad * 2, H - outerPad * 2, 22);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 241, 200, 0.72)";
      ctx.lineWidth = 1.8;
      roundPath(ctx, outerPad + 10, outerPad + 10, W - (outerPad + 10) * 2, H - (outerPad + 10) * 2, 16);
      ctx.stroke();
    } else if (rarity === "rare") {
      const jewel = ctx.createLinearGradient(0, 0, W, H);
      jewel.addColorStop(0, "#f2f8ff");
      jewel.addColorStop(0.45, "#a9d4e8");
      jewel.addColorStop(0.75, "#f4d786");
      jewel.addColorStop(1, "#e2eef8");
      ctx.strokeStyle = jewel;
      ctx.lineWidth = 6;
      roundPath(ctx, outerPad, outerPad, W - outerPad * 2, H - outerPad * 2, 20);
      ctx.stroke();
    } else if (rarity === "elder") {
      ctx.strokeStyle = "#8a682a";
      ctx.lineWidth = 7;
      roundPath(ctx, outerPad, outerPad, W - outerPad * 2, H - outerPad * 2, 20);
      ctx.stroke();
      ctx.strokeStyle = "rgba(138, 104, 42, 0.45)";
      ctx.lineWidth = 2;
      roundPath(ctx, outerPad + 9, outerPad + 9, W - (outerPad + 9) * 2, H - (outerPad + 9) * 2, 14);
      ctx.stroke();
    } else if (rarity === "wild") {
      ctx.strokeStyle = hex;
      ctx.lineWidth = 7;
      roundPath(ctx, outerPad, outerPad, W - outerPad * 2, H - outerPad * 2, 20);
      ctx.stroke();
      ctx.strokeStyle = "rgba(244, 234, 210, 0.28)";
      ctx.lineWidth = 1.5;
      roundPath(ctx, outerPad + 9, outerPad + 9, W - (outerPad + 9) * 2, H - (outerPad + 9) * 2, 14);
      ctx.stroke();
    } else {
      // Common: crisp printed team border
      ctx.strokeStyle = hex;
      ctx.lineWidth = 5;
      roundPath(ctx, outerPad + 2, outerPad + 2, W - (outerPad + 2) * 2, H - (outerPad + 2) * 2, 18);
      ctx.stroke();
      ctx.strokeStyle = "rgba(26, 20, 4, 0.14)";
      ctx.lineWidth = 1.5;
      roundPath(ctx, outerPad + 9, outerPad + 9, W - (outerPad + 9) * 2, H - (outerPad + 9) * 2, 13);
      ctx.stroke();
    }

    // 3. Champion Artwork Window (~74% of card height for real presence)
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

    // Subtle painterly vignette strictly along very bottom edge of art for frame depth
    const edgeShade = ctx.createLinearGradient(0, artY + artH - 68, 0, artY + artH);
    edgeShade.addColorStop(0, "rgba(6, 12, 10, 0)");
    edgeShade.addColorStop(1, "rgba(6, 12, 10, 0.42)");
    ctx.fillStyle = edgeShade;
    ctx.fillRect(artX, artY + artH - 68, artW, 68);
    ctx.restore();

    // Engraved inner art frame stroke
    ctx.strokeStyle = rarity === "ultra" || rarity === "s"
      ? "rgba(247, 224, 150, 0.85)"
      : rarity === "rare"
        ? "rgba(218, 240, 255, 0.78)"
        : rarity === "elder"
          ? "rgba(138, 104, 42, 0.75)"
          : rarity === "wild"
            ? hex
            : "rgba(26, 20, 4, 0.22)";
    ctx.lineWidth = rarity === "s" || rarity === "ultra" ? 3 : 2;
    roundPath(ctx, artX, artY, artW, artH, artR);
    ctx.stroke();

    // Corner filigree diamonds for Ultra, S, Rare, Elder
    if (rarity === "ultra" || rarity === "s" || rarity === "rare" || rarity === "elder") {
      const cColor = rarity === "rare" ? "#dceeff" : rarity === "elder" ? "#9d7933" : "#f4d378";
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

    // 4. Engraved circular cost seal stamped in top-right corner of art frame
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
    if (rarity === "ultra" || rarity === "s") {
      sealGrad.addColorStop(0, "#fff5c8");
      sealGrad.addColorStop(0.55, "#e2b43a");
      sealGrad.addColorStop(1, "#8c5c12");
    } else if (rarity === "rare") {
      sealGrad.addColorStop(0, "#f2fbff");
      sealGrad.addColorStop(0.55, "#9ecce3");
      sealGrad.addColorStop(1, "#436e87");
    } else if (rarity === "elder") {
      sealGrad.addColorStop(0, "#f2dfb0");
      sealGrad.addColorStop(0.6, "#bfa062");
      sealGrad.addColorStop(1, "#745926");
    } else {
      sealGrad.addColorStop(0, "#21362d");
      sealGrad.addColorStop(1, "#0a1712");
    }
    ctx.fillStyle = sealGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isDarkStock || rarity === "elder" ? "rgba(255, 245, 212, 0.85)" : hex;
    ctx.stroke();

    ctx.fillStyle = (rarity === "ultra" || rarity === "s" || rarity === "rare" || rarity === "elder")
      ? "#1a1306"
      : "#f4ead2";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "650 25px Fraunces, Georgia, serif";
    ctx.fillText(String(card.price), sealX, sealY + 1);
    ctx.restore();

    // Small house-colour jewel pip top-left
    ctx.save();
    ctx.beginPath();
    ctx.arc(artX + 24, artY + 24, 9, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255, 248, 226, 0.82)";
    ctx.stroke();
    ctx.restore();

    // 5. Printed Nameplate (Fraunces + Print Rarity, ZERO middle dots)
    const nameY = 610;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    // Hairline decorative rule separating portrait and footer print
    ctx.strokeStyle = isDarkStock
      ? "rgba(244, 224, 168, 0.25)"
      : "rgba(26, 20, 4, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(46, 566);
    ctx.lineTo(W - 46, 566);
    ctx.stroke();

    // Champion Name in Fraunces
    ctx.fillStyle = isDarkStock ? "#f7efe0" : "#181208";
    ctx.font = "650 56px Fraunces, Georgia, serif";
    ctx.fillText(card.name, W / 2, nameY);

    // Printed Rarity & House Footer — high contrast, crisp letterpress
    const rarityText = RARITY_LABEL[rarity];
    ctx.font = "600 18px Outfit, system-ui, sans-serif";
    if (rarityText) {
      ctx.fillStyle = rarity === "ultra"
        ? "#f7d978"
        : rarity === "s"
          ? "#f2cb5e"
          : rarity === "rare"
            ? "#b8e2f5"
            : rarity === "elder"
              ? "#6b4e1c"
              : hex;
      // Draw tracked print letters cleanly
      drawTrackedText(ctx, rarityText, W / 2, 650, 3.6);

      ctx.font = "500 14px Outfit, system-ui, sans-serif";
      ctx.fillStyle = isDarkStock ? "rgba(244, 234, 210, 0.56)" : "rgba(26, 20, 4, 0.56)";
      drawTrackedText(ctx, card.teamName.toUpperCase(), W / 2, 676, 2.4);
    } else {
      // Common prints house cleanly with high contrast
      ctx.fillStyle = "#5c4d35";
      drawTrackedText(ctx, card.teamName.toUpperCase(), W / 2, 654, 3.2);
    }
    ctx.restore();

    texture.needsUpdate = true;
  };

  whenFontsReady(draw);
  draw();

  if (card.art) {
    loadArtQueued(card.art, (img) => {
      loadedImg = img;
      draw();
    });
  }

  return texture;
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
    const bg = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, 460);
    bg.addColorStop(0, "#123225");
    bg.addColorStop(0.65, "#091b14");
    bg.addColorStop(1, "#040d09");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    paintPaperTooth(ctx, W, H, 0.04, true);

    // Ornate double gold frame
    ctx.strokeStyle = "#e2b43a";
    ctx.lineWidth = 6;
    roundPath(ctx, 22, 22, W - 44, H - 44, 20);
    ctx.stroke();
    ctx.strokeStyle = "rgba(243, 217, 138, 0.45)";
    ctx.lineWidth = 2;
    roundPath(ctx, 36, 36, W - 72, H - 72, 14);
    ctx.stroke();

    // Compass rose & guilloche rings
    const cx = W / 2;
    const cy = H / 2;
    ctx.strokeStyle = "rgba(226, 180, 58, 0.32)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const r1 = 92;
      const r2 = i % 2 === 0 ? 190 : 148;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, 94, 0, Math.PI * 2);
    ctx.fillStyle = "#081711";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#e2b43a";
    ctx.stroke();

    // Four house colour jewels at cardinal compass tips
    const houses = ["#e2b43a", "#3d7ec4", "#d4534c", "#1f9a90"];
    houses.forEach((col, i) => {
      const a = (i * Math.PI) / 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * 150;
      const y = cy + Math.sin(a) * 150;
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x + 8, y);
      ctx.lineTo(x, y + 10);
      ctx.lineTo(x - 8, y);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
    });

    ctx.fillStyle = "#f4e2b2";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "650 68px Fraunces, Georgia, serif";
    ctx.fillText("CE", cx, cy + 2);

    ctx.font = "600 15px Outfit, system-ui, sans-serif";
    ctx.fillStyle = "rgba(226, 180, 58, 0.8)";
    drawTrackedText(ctx, "PORT EDWARD", cx, H - 68, 3.6);
    drawTrackedText(ctx, "MMXXVI", cx, 78, 4.2);

    texture.needsUpdate = true;
  };

  whenFontsReady(draw);
  draw();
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
    drawTrackedText(ctx, "THREE PACKS OF FIVE", cx, 558, 4.2);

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
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FACE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform float uRarity;
  uniform float uTime;
  uniform vec3 uTeamColor;
  uniform float uHover;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec3 prismSpectrum(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 col = tex.rgb;
    vec3 N = normalize(vViewNormal);
    vec3 V = normalize(vViewPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.2);

    // View-dependent reflection vector tied directly to 3D tilt angle
    vec3 R = reflect(-V, N);
    float tiltX = R.x;
    float tiltY = R.y;

    // Region masks matching paintCardFaceTexture UV layout
    // Canvas y=0 is top -> UV y=1 is top. Art window y=[34..550]/716 => v=[0.232..0.952]
    float artX = smoothstep(0.052, 0.075, vUv.x) * (1.0 - smoothstep(0.925, 0.948, vUv.x));
    float artY = smoothstep(0.222, 0.244, vUv.y) * (1.0 - smoothstep(0.944, 0.962, vUv.y));
    float inArt = artX * artY;
    float inFrame = clamp(1.0 - inArt, 0.0, 1.0);
    // Keep Fraunces name band cleanly legible
    float inNameplate = (1.0 - smoothstep(0.20, 0.23, vUv.y)) * smoothstep(0.04, 0.07, vUv.y)
                      * smoothstep(0.08, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 0.92, vUv.x));
    float borderEdge = clamp(inFrame - inNameplate * 0.85, 0.0, 1.0);

    // Directional physical studio lighting on every card
    vec3 keyDir = normalize(vec3(-0.35, 0.55, 0.76));
    vec3 rimDir = normalize(vec3(0.55, -0.25, 0.55));
    float diff = 0.78 + 0.26 * clamp(dot(N, keyDir), 0.0, 1.0);
    vec3 H = normalize(keyDir + V);
    float specBase = pow(clamp(dot(N, H), 0.0, 1.0), 34.0);
    float luma = dot(col, vec3(0.299, 0.587, 0.114));

    if (uRarity < 0.5) {
      // COMMON (0): Matte collector stock with fine paper tooth. No hologram, no glow.
      float tooth = (hash21(floor(vUv * vec2(260.0, 360.0))) - 0.5) * 0.032;
      col = col * diff + vec3(tooth) + vec3(0.045, 0.04, 0.032) * pow(clamp(dot(N, H), 0.0, 1.0), 12.0) * 0.35;
    } else if (uRarity < 1.5) {
      // WILD (1): Living edge. Luminous team-coloured edge current + metallic trim glint. Not prismatic.
      float angle = atan(vUv.y - 0.5, vUv.x - 0.5);
      float pulse = 0.55 + 0.45 * sin(angle * 2.0 - uTime * 2.1 + tiltX * 4.5);
      float outerRim = 1.0 - (smoothstep(0.02, 0.068, vUv.x) * (1.0 - smoothstep(0.932, 0.98, vUv.x))
                            * smoothstep(0.018, 0.056, vUv.y) * (1.0 - smoothstep(0.944, 0.982, vUv.y)));
      float edgeBand = clamp(outerRim * 1.15 + borderEdge * 0.35, 0.0, 1.0);
      float sweep = exp(-pow((vUv.x * 0.8 + vUv.y * 0.45 - 0.62) + tiltX * 1.35 + tiltY * 0.55, 2.0) * 16.0);
      col = col * diff;
      col += uTeamColor * edgeBand * (0.38 * pulse + 0.55 * sweep + 0.35 * fresnel);
      col += mix(uTeamColor, vec3(1.0, 0.96, 0.86), 0.45) * inArt * sweep * luma * 0.16;
    } else if (uRarity < 2.5) {
      // ELDER (2): Old gold. Soft antique brass luster, warm velvet sheen like a card kept in a cedar box.
      float warmSweep = exp(-pow((vUv.x * 0.72 + vUv.y * 0.52 - 0.62) + tiltX * 1.25 + tiltY * 0.75, 2.0) * 8.5);
      float patina = 0.78 + 0.22 * sin(vUv.x * 38.0 + vUv.y * 24.0);
      vec3 oldGold = vec3(0.94, 0.78, 0.44);
      col = col * (diff + 0.04);
      col += oldGold * (warmSweep * 0.28 * patina + fresnel * 0.22) * (0.55 * inArt + 0.9 * borderEdge);
      col += oldGold * specBase * 0.26 * (0.45 + 0.55 * borderEdge);
    } else if (uRarity < 3.5) {
      // RARE (3): Clear jewel shine. Crisp crystalline refraction across art & silver-gold bevel, quieter than Ultra.
      float band = exp(-pow((vUv.x * 0.9 - vUv.y * 0.55 - 0.16) + tiltX * 1.85 + tiltY * 0.85, 2.0) * 24.0);
      float glint = exp(-pow((vUv.x * 0.6 + vUv.y * 0.8 - 0.72) - tiltX * 1.4 + tiltY * 0.9, 2.0) * 32.0);
      float facet = 0.5 + 0.5 * sin((vUv.x * 42.0 - vUv.y * 42.0) + tiltX * 9.0);
      vec3 jewelTint = mix(vec3(0.86, 0.95, 1.0), vec3(1.0, 0.92, 0.74), facet);
      col = col * diff;
      col += jewelTint * inArt * (band * (0.28 + 0.34 * luma) + glint * 0.18) * (0.8 + 0.35 * uHover);
      col += vec3(0.95, 0.97, 1.0) * borderEdge * (band * 0.52 + fresnel * 0.35 + specBase * 0.42);
    } else if (uRarity < 4.5) {
      // S RANK (4): Heavy warm molten gold foil & rich anisotropic specular sweep.
      float sweep1 = exp(-pow((vUv.x * 0.85 + vUv.y * 0.45 - 0.65) + tiltX * 1.85 + tiltY * 0.85, 2.0) * 15.0);
      float sweep2 = exp(-pow((vUv.x * 0.75 - vUv.y * 0.55 - 0.12) - tiltX * 1.45 + tiltY * 0.7, 2.0) * 24.0);
      float microGrain = 0.68 + 0.32 * sin((vUv.x * 84.0 + vUv.y * 36.0) + tiltX * 11.0);
      float flake = pow(hash21(floor(vUv * vec2(120.0, 168.0))), 16.0) * (0.25 + 1.35 * sweep1);
      vec3 goldWarm = mix(vec3(0.88, 0.63, 0.16), vec3(1.0, 0.93, 0.64), clamp(sweep1 + fresnel * 0.5, 0.0, 1.0));
      col = col * (diff + 0.04);
      // Heavy metallic sheen on frame
      col += goldWarm * borderEdge * (0.24 + 0.62 * sweep1 + 0.32 * sweep2 + 0.42 * fresnel) * microGrain;
      // Warm gilded foil lifting highlights inside the painting without washing darks
      col += goldWarm * inArt * ((sweep1 * 0.34 + sweep2 * 0.16) * (0.18 + 0.88 * luma) + flake * 0.55);
      col += vec3(1.0, 0.95, 0.75) * specBase * 0.36;
    } else {
      // ULTRA RARE (5): Authentic old Yu-Gi-Oh Ultra/Secret Rare view-dependent prismatic hologram!
      float diagA = 0.5 + 0.5 * sin((vUv.x * 118.0 + vUv.y * 92.0) + tiltX * 18.0 + tiltY * 7.0);
      float diagB = 0.5 + 0.5 * sin((vUv.x * 82.0 - vUv.y * 106.0) - tiltX * 14.0 + tiltY * 12.0);
      float grating = mix(diagA, diagA * diagB, 0.52);

      // View-dependent rainbow dispersion shifts dramatically as card tilts under light
      float phase = (vUv.x * 1.12 - vUv.y * 0.76) + tiltX * 2.75 + tiltY * 1.55 + sin(uTime * 0.65) * 0.055;
      vec3 holo = prismSpectrum(phase);
      vec3 holo2 = prismSpectrum(phase + 0.28 + diagB * 0.16);
      vec3 prism = mix(holo, holo2, 0.42);

      // Sweeping mirror specular beam tied to camera angle
      float beam1 = exp(-pow((vUv.x * 0.85 - vUv.y * 0.58 - 0.15) + tiltX * 2.15 + tiltY * 1.05, 2.0) * 18.0);
      float beam2 = exp(-pow((vUv.x * 0.65 + vUv.y * 0.72 - 0.68) - tiltX * 1.75 + tiltY * 0.95, 2.0) * 22.0);

      // Secret-rare micro-starlight foil sparkles activated by tilt
      vec2 cell = floor(vUv * vec2(78.0, 110.0));
      float rnd = hash21(cell);
      float sparkPhase = sin(rnd * 28.0 + tiltX * 16.0 + tiltY * 11.0 + uTime * 1.3);
      float sparkle = step(0.945, rnd) * smoothstep(0.68, 1.0, sparkPhase);

      float anglePower = clamp(0.24 + abs(tiltX) * 1.45 + abs(tiltY) * 1.15 + uHover * 0.24, 0.24, 1.15);

      col = col * (diff + 0.05);
      // Keep deep oil shadows rich while highlights ignite with prismatic hologram fire
      float artFoil = inArt * (0.14 + 0.86 * luma);
      col += prism * artFoil * ((0.12 + 0.34 * grating) * anglePower + beam1 * 0.44 + beam2 * 0.24);
      col += mix(prism, vec3(1.0, 0.96, 0.84), 0.45) * inArt * sparkle * (0.55 + 0.55 * anglePower);

      // Prismatic-gold etched outer border & cost seal
      col += mix(vec3(1.0, 0.88, 0.48), prism, 0.52) * borderEdge * (0.24 + 0.58 * beam1 + 0.42 * fresnel + 0.28 * beam2);
      col += vec3(1.0, 0.97, 0.9) * specBase * 0.45;
    }

    // Subtle rim light kiss along edge normal
    float rim = pow(clamp(dot(N, rimDir), 0.0, 1.0), 8.0) * fresnel;
    col += uTeamColor * rim * (uRarity > 0.5 ? 0.32 : 0.08);

    gl_FragColor = vec4(col, tex.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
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
  varying vec2 vUv;

  vec3 prismSpectrum(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    if (uRarity < 0.5) discard;
    vec2 p = (vUv - 0.5) * vec2(1.36, 1.30);
    float d = sdRoundedBox(p, vec2(0.50, 0.70), 0.075);
    float outside = max(d, 0.0);
    float angle = atan(p.y, p.x);

    // Smooth boundary feather so aura strictly reaches 0.0 before quad edge (never a hard box!)
    float edgeFade = smoothstep(0.0, 0.24, vUv.x)
                   * smoothstep(0.0, 0.24, 1.0 - vUv.x)
                   * smoothstep(0.0, 0.22, vUv.y)
                   * smoothstep(0.0, 0.22, 1.0 - vUv.y);

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    if (uRarity >= 4.5) {
      // ULTRA AURA: Liquid sovereign prism-gold corona with rising luminous waves
      float wave = 0.5 + 0.5 * sin(angle * 4.0 - uTime * 2.2 + uTilt * 4.0);
      float wave2 = 0.5 + 0.5 * sin(angle * 7.0 + uTime * 3.1 - p.y * 6.0);
      float glow = exp(-outside * 14.5) * (0.72 + 0.28 * wave) + exp(-outside * 30.0) * 0.68;
      vec3 spectrum = prismSpectrum(angle * 0.32 + uTime * 0.22 + uTilt * 0.85 + p.y * 0.4);
      col = mix(vec3(1.0, 0.84, 0.38), spectrum, 0.62) * (0.95 + 0.3 * wave2);
      alpha = glow * 0.82 * smoothstep(-0.06, 0.012, d);
    } else if (uRarity >= 3.5) {
      // S RANK: Heavy molten warm 24k gold aura
      float shimmer = 0.78 + 0.22 * sin(angle * 3.0 - uTime * 1.7 + uTilt * 3.0);
      float glow = exp(-outside * 16.5) * shimmer + exp(-outside * 32.0) * 0.58;
      col = mix(vec3(0.92, 0.64, 0.14), vec3(1.0, 0.90, 0.54), exp(-outside * 18.0));
      alpha = glow * 0.74 * smoothstep(-0.06, 0.012, d);
    } else if (uRarity >= 2.5) {
      // RARE: Clear cool jewel halo
      float pulse = 0.82 + 0.18 * sin(angle * 2.0 + uTime * 1.5);
      float glow = exp(-outside * 20.0) * pulse;
      col = mix(vec3(0.76, 0.92, 1.0), vec3(1.0, 0.91, 0.68), 0.32);
      alpha = glow * 0.52 * smoothstep(-0.05, 0.012, d);
    } else if (uRarity >= 1.5) {
      // ELDER: Soft antique gold whisper
      float glow = exp(-outside * 21.0) * (0.85 + 0.15 * sin(uTime * 1.1));
      col = vec3(0.84, 0.68, 0.36);
      alpha = glow * 0.40 * smoothstep(-0.05, 0.012, d);
    } else {
      // WILD: Tight living edge hugging the rim in team colour
      float flow = 0.58 + 0.42 * sin(angle * 2.0 - uTime * 2.4 + uTilt * 3.5);
      float glow = exp(-outside * 28.0) * flow;
      col = uTeamColor;
      alpha = glow * 0.52 * smoothstep(-0.04, 0.010, d);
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
      color: 0xd9ebf7,
      metalness: 0.92,
      roughness: 0.18,
      iridescence: 0.45,
      clearcoat: 0.9,
      envMapIntensity: 1.35
    });
  }
  if (rarity === "elder") {
    return new THREE.MeshPhysicalMaterial({
      color: 0xc29e56,
      metalness: 0.82,
      roughness: 0.36,
      clearcoat: 0.4,
      envMapIntensity: 1.0
    });
  }
  if (rarity === "wild") {
    return new THREE.MeshPhysicalMaterial({
      color: teamCol,
      metalness: 0.72,
      roughness: 0.28,
      clearcoat: 0.7,
      envMapIntensity: 1.15
    });
  }
  return new THREE.MeshStandardMaterial({
    color: 0xe7dbc0,
    metalness: 0.0,
    roughness: 0.88
  });
}

function createCardObject(card, geos, faceTex, backTex) {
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
      uRarity: { value: rCode },
      uTime: { value: 0 },
      uTeamColor: { value: teamCol },
      uHover: { value: 0 }
    }
  });
  const front = new THREE.Mesh(geos.face, faceMat);
  front.position.z = CARD_DEPTH / 2 + 0.0095;

  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTex,
    metalness: 0.28,
    roughness: 0.42,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2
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
        uTilt: { value: 0 }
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
  const room = new THREE.Scene();
  const geo = new THREE.BoxGeometry(16, 16, 16);
  const mats = [0xf7e3b2, 0x9ec4ea, 0xfff2cc, 0x16120c, 0xfff8ea, 0xd8933e].map(
    (color) => new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  );
  room.add(new THREE.Mesh(geo, mats));
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  geo.dispose();
  mats.forEach((m) => m.dispose());
}

function buildLights(scene) {
  scene.add(new THREE.AmbientLight(0xfff5e4, 0.42));
  const key = new THREE.DirectionalLight(0xfff2d2, 2.9);
  key.position.set(-1.8, 3.0, 2.8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9ec4ea, 1.35);
  rim.position.set(2.8, 0.9, -1.8);
  scene.add(rim);
  const gold = new THREE.PointLight(0xe2b43a, 3.0, 9);
  gold.position.set(0, 1.1, 2.6);
  scene.add(gold);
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

  group.add(pouch, tearStrip);

  return {
    group,
    pouch,
    tearStrip,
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
  live.cleanupSlots();
  live.sealedPack.dispose();
  live.packTex.dispose();
  live.backTex.dispose();
  for (const tex of live.faceTextures.values()) tex.dispose();
  live.geos.body.dispose();
  live.geos.face.dispose();
  live.geos.aura.dispose();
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
  buildLights(scene);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const geos = buildCardGeometries();
  const backTex = paintCardBackTexture();
  const packTex = paintSealedPackTexture();
  const faceTextures = new Map();

  const getFaceTex = (id) => {
    if (faceTextures.has(id)) return faceTextures.get(id);
    const card = rosterMap.get(id);
    if (!card) return backTex;
    const tex = paintCardFaceTexture(card);
    faceTextures.set(id, tex);
    return tex;
  };

  // Single reusable instance map for all 20 champions
  const cardMeshes = new Map();
  for (const [id, card] of rosterMap.entries()) {
    const obj = createCardObject(card, geos, getFaceTex(id), backTex);
    obj.group.visible = false;
    scene.add(obj.group);
    cardMeshes.set(id, obj);
  }

  const sealedPack = buildSealedPack(packTex);
  sealedPack.group.visible = false;
  scene.add(sealedPack.group);

  const slotEls = {
    stage: null,
    miniFans: [], // [{ el, ids }]
    sealedMinis: [], // [el]
    handCards: [], // [{ el, id, phase, tx, ty, cx, cy, hover }]
    tableCards: [], // [{ el, id, phase, tx, ty, cx, cy, hover }]
    loupeEl: null
  };

  const stageState = {
    mode: "sealed", // "sealed" | "dealing" | "fan"
    ids: [],
    dealStarted: 0,
    dragX: 0,
    dragY: 0,
    targetX: 0,
    targetY: 0,
    focusIndex: 2
  };

  const loupeState = {
    id: null,
    rotY: 0,
    rotX: 0,
    targetY: 0,
    targetX: 0,
    flipped: false
  };

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  const pointerCleanup = [];

  const syncSize = () => {
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(vw, vh, false);
  };
  syncSize();

  const attachTilt = (el, slotObj, maxY = 0.34, maxX = 0.24) => {
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      slotObj.tx = Math.max(-1, Math.min(1, nx)) * maxY;
      slotObj.ty = Math.max(-1, Math.min(1, ny)) * maxX;
      slotObj.hover = 1;
    };
    const onLeave = () => {
      slotObj.tx = 0;
      slotObj.ty = 0;
      slotObj.hover = 0;
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    pointerCleanup.push(() => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    });
  };

  const fitDistance = (halfW, halfH, aspect, pad = 1.08) => {
    const zH = halfH / tanHalfFov;
    const zW = halfW / (tanHalfFov * Math.max(0.35, aspect));
    return Math.max(zH, zW) * pad;
  };

  const renderInRect = (rect, vh, drawFn, bleed = 0, clipTop = 0) => {
    const vw = window.innerWidth || 1;
    if (rect.width < 2 || rect.height < 2) return;
    const left = rect.left - bleed;
    const right = rect.right + bleed;
    const top = rect.top - bleed;
    const bottom = rect.bottom + bleed;
    if (bottom <= clipTop || top >= vh || right <= 0 || left >= vw) return;

    const vx = Math.round(left);
    const vy = Math.round(vh - bottom);
    const vwSlot = Math.max(1, Math.round(right - left));
    const vhSlot = Math.max(1, Math.round(bottom - top));

    const sx0 = Math.max(0, Math.round(left));
    const sx1 = Math.min(vw, Math.round(right));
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

  const renderSingleCard = (id, t, rotX, rotY, hover, scale = 1.0, pad = 1.1) => {
    const obj = cardMeshes.get(id);
    if (!obj) return;
    obj.group.visible = true;
    obj.group.position.set(0, 0, 0);
    obj.group.rotation.set(rotX, rotY, 0);
    obj.group.scale.setScalar(scale);
    obj.faceMat.uniforms.uTime.value = t;
    obj.faceMat.uniforms.uHover.value = hover;
    if (obj.auraMat) {
      obj.auraMat.uniforms.uTime.value = t;
      obj.auraMat.uniforms.uTilt.value = rotY * 1.45 + rotX * 0.7;
    }
    const camZ = fitDistance(0.70 * scale, 0.94 * scale, camera.aspect, pad);
    camera.position.set(0, 0, camZ);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    obj.group.visible = false;
  };

  const renderFanIds = (ids, t, tiltX, tiltY, dealProg, compact, focusIndex = 2) => {
    if (!ids || !ids.length) return;
    const count = ids.length;
    const mid = (count - 1) / 2;
    const objs = [];
    const spreadX = compact ? 0.36 : 0.62;
    const fanAngle = compact ? -0.145 : -0.11;
    const arcDrop = compact ? 0.055 : 0.068;

    for (let i = 0; i < count; i += 1) {
      const id = ids[i];
      const obj = cardMeshes.get(id);
      if (!obj) continue;
      const offset = i - mid;
      const absOff = Math.abs(offset);
      const isFocused = !compact && i === focusIndex;

      // Cards emerge cleanly after tear strip begins ripping (from p = 0.24 -> 1.0)
      const cardStart = compact ? 0 : 0.22 + i * 0.095;
      const localP = compact ? 1 : Math.max(0, Math.min(1, (dealProg - cardStart) / Math.max(0.01, 0.62)));
      if (localP <= 0.001) continue;
      const ease = 1 - Math.pow(1 - localP, 3);

      const x = offset * spreadX * ease;
      const y = (-absOff * absOff * arcDrop + (isFocused ? 0.13 : 0)) * ease - (1 - ease) * 0.45;
      const z = (-absOff * 0.12 + (isFocused ? 0.28 : 0)) * ease;

      const flipRot = (1 - ease) * Math.PI;
      const idleWave = reduce ? 0 : Math.sin(t * 0.9 + i * 0.75) * (compact ? 0.075 : 0.095);

      obj.group.visible = true;
      obj.group.position.set(x, y, z);
      obj.group.rotation.set(
        tiltY * (compact ? 0.45 : 0.9) + (reduce ? 0 : Math.cos(t * 0.7 + i) * 0.03),
        tiltX * (compact ? 0.55 : 1.0) + idleWave + flipRot,
        offset * fanAngle * ease
      );
      obj.group.scale.setScalar((compact ? 0.88 : isFocused ? 1.05 : 0.95) * (0.52 + 0.48 * ease));

      obj.faceMat.uniforms.uTime.value = t;
      obj.faceMat.uniforms.uHover.value = isFocused ? 0.9 : 0.28;
      if (obj.auraMat) {
        obj.auraMat.uniforms.uTime.value = t;
        obj.auraMat.uniforms.uTilt.value = obj.group.rotation.y * 1.45;
      }
      objs.push(obj);
    }

    if (!objs.length) return;

    const halfW = mid * spreadX + (compact ? 0.56 : 0.64);
    const halfH = compact ? 0.88 : 0.98;
    const camZ = fitDistance(halfW, halfH, camera.aspect, compact ? 1.06 : 1.05);
    camera.position.set(0, compact ? -0.02 : 0.04, camZ);
    camera.lookAt(0, compact ? -0.04 : 0.02, 0);
    renderer.render(scene, camera);

    for (const obj of objs) obj.group.visible = false;
  };

  let paused = document.hidden;

  const tick = () => {
    if (!activeTable || paused) return;
    activeTable.raf = requestAnimationFrame(tick);

    const t = clock.getElapsedTime();
    const vh = window.innerHeight || 1;
    const vw = window.innerWidth || 1;
    if (canvas.clientWidth !== vw || canvas.clientHeight !== vh) syncSize();

    // Measure sticky nav bottom so cards scrolling beneath mobile/desktop nav clip smoothly
    const navEl = document.querySelector(".nav");
    const navRect = navEl ? navEl.getBoundingClientRect() : null;
    const navClip = navRect && navRect.top <= 16 ? Math.max(0, Math.round(navRect.bottom)) : 0;

    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);

    // If Loupe modal is open, dedicate 100% of GPU budget to the hero inspected card
    if (loupeState.id && slotEls.loupeEl) {
      loupeState.rotY += (loupeState.targetY - loupeState.rotY) * 0.14;
      loupeState.rotX += (loupeState.targetX - loupeState.rotX) * 0.14;
      const idleY = reduce ? 0 : Math.sin(t * 0.72) * 0.085;
      const idleX = reduce ? 0 : Math.cos(t * 0.55) * 0.04;
      const flipOffset = loupeState.flipped ? Math.PI : 0;
      const rect = slotEls.loupeEl.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        renderSingleCard(
          loupeState.id,
          t,
          loupeState.rotX + idleX,
          loupeState.rotY + idleY + flipOffset,
          1.0,
          1.0,
          1.12
        );
      }, 12, 0);
      return;
    }

    // 1. Hero Pack Stage
    if (slotEls.stage) {
      stageState.dragX += (stageState.targetX - stageState.dragX) * 0.12;
      stageState.dragY += (stageState.targetY - stageState.dragY) * 0.12;
      const rect = slotEls.stage.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        if (stageState.mode === "sealed") {
          sealedPack.reset();
          sealedPack.group.visible = true;
          const idleY = reduce ? 0 : Math.sin(t * 0.68) * 0.34;
          const idleX = reduce ? 0 : Math.sin(t * 0.44) * 0.065;
          const bob = reduce ? 0 : Math.sin(t * 1.15) * 0.032;
          sealedPack.group.position.set(0, bob, 0);
          sealedPack.group.rotation.set(idleX + stageState.dragY * 0.6, idleY + stageState.dragX * 1.1, 0);
          const camZ = fitDistance(0.68, 0.94, camera.aspect, 1.14);
          camera.position.set(0, 0.02, camZ);
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
          sealedPack.group.visible = false;
        } else {
          const p = stageState.mode === "dealing"
            ? (reduce ? 1 : Math.min(1, (performance.now() - stageState.dealStarted) / 1150))
            : 1;
          if (stageState.mode === "dealing" && p >= 1) stageState.mode = "fan";

          // Phase 1 (0 -> 0.48): Slim foil wrapper rips top tear strip off & slides away
          if (p < 0.48) {
            sealedPack.reset();
            sealedPack.group.visible = true;
            const ripP = Math.min(1, p / 0.28);
            const ripEase = 1 - Math.pow(1 - ripP, 3);
            sealedPack.tearStrip.position.set(ripEase * 1.15, 0.725 + ripEase * 0.45, ripEase * 0.25);
            sealedPack.tearStrip.rotation.set(ripEase * 0.4, ripEase * 0.5, -ripEase * 0.95);
            if (p > 0.32) sealedPack.tearStrip.visible = false;

            const dropP = Math.max(0, (p - 0.18) / 0.30);
            const dropEase = dropP * dropP;
            sealedPack.pouch.position.set(0, -dropEase * 1.65, -dropEase * 1.1);
            sealedPack.pouch.rotation.set(dropEase * 0.35, (1 - ripEase) * 0.15, 0);
            sealedPack.pouch.scale.setScalar(Math.max(0.1, 1 - dropEase * 0.45));

            const camZ = fitDistance(0.68, 0.94, camera.aspect, 1.14);
            camera.position.set(0, 0.02, camZ);
            camera.lookAt(0, 0, 0);
            renderer.render(scene, camera);
            sealedPack.group.visible = false;
          }

          renderFanIds(
            stageState.ids,
            t,
            stageState.dragX,
            stageState.dragY,
            p,
            false,
            stageState.focusIndex
          );
        }
      }, 0, navClip);
    }

    // 2. Three Pack Comparison Tray (opened live 3D fans + unopened slim sealed foil packs)
    for (let i = 0; i < slotEls.miniFans.length; i += 1) {
      const mini = slotEls.miniFans[i];
      if (!mini.el || !mini.ids?.length) continue;
      const rect = mini.el.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        const wave = reduce ? 0 : Math.sin(t * 0.8 + i * 1.9) * 0.14;
        renderFanIds(mini.ids, t, wave, 0.04, 1, true, 2);
      }, 0, navClip);
    }

    for (let i = 0; i < slotEls.sealedMinis.length; i += 1) {
      const el = slotEls.sealedMinis[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        sealedPack.reset();
        sealedPack.group.visible = true;
        sealedPack.group.rotation.set(0.05, reduce ? 0.15 : Math.sin(t * 0.75 + i * 1.6) * 0.28, 0);
        const camZ = fitDistance(0.66, 0.92, camera.aspect, 1.12);
        camera.position.set(0, 0, camZ);
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
        sealedPack.group.visible = false;
      }, 0, navClip);
    }

    // 3. Locked-in Hand ("Your side") — 5 real 3D cards with live auras
    for (const slot of slotEls.handCards) {
      slot.cx += (slot.tx - slot.cx) * 0.15;
      slot.cy += (slot.ty - slot.cy) * 0.15;
      const rect = slot.el.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        const card = rosterMap.get(slot.id);
        const rCode = RARITY_CODE[card?.rarity] ?? 0;
        const amp = rCode >= 5 ? 0.18 : rCode >= 4 ? 0.15 : rCode >= 2 ? 0.10 : 0.055;
        const idleY = reduce ? 0 : Math.sin(t * 0.85 + slot.phase) * amp;
        const idleX = reduce ? 0 : Math.cos(t * 0.62 + slot.phase) * (amp * 0.45);
        renderSingleCard(slot.id, t, slot.cy + idleX, slot.cx + idleY, slot.hover, 1.0, 1.08);
      }, 8, navClip);
    }

    // 4. Twenty Champions on the Table (scissor-culled to visible slots only)
    for (const slot of slotEls.tableCards) {
      slot.cx += (slot.tx - slot.cx) * 0.14;
      slot.cy += (slot.ty - slot.cy) * 0.14;
      const rect = slot.el.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        const card = rosterMap.get(slot.id);
        const rCode = RARITY_CODE[card?.rarity] ?? 0;
        const amp = rCode >= 5 ? 0.18 : rCode >= 4 ? 0.14 : rCode >= 2 ? 0.09 : 0.045;
        const idleY = reduce ? 0 : Math.sin(t * 0.75 + slot.phase) * amp;
        const idleX = reduce ? 0 : Math.cos(t * 0.55 + slot.phase) * (amp * 0.4);
        renderSingleCard(slot.id, t, slot.cy + idleX, slot.cx + idleY, slot.hover, 1.0, 1.08);
      }, 6, navClip);
    }
  };

  const onVis = () => {
    paused = document.hidden;
    if (!paused && activeTable) {
      clock.getDelta();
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
      o.dispose();
    }
    cardMeshes.clear();
  };

  const api = {
    bindSlots(root) {
      while (pointerCleanup.length) pointerCleanup.pop()();
      slotEls.stage = root.querySelector("#pack-stage-slot");
      slotEls.loupeEl = root.querySelector("#loupe-card-slot");
      slotEls.miniFans = [];
      slotEls.sealedMinis = [];
      slotEls.handCards = [];
      slotEls.tableCards = [];

      // Drag/move tilt on the Hero Pack Stage
      if (slotEls.stage) {
        let dragging = false;
        let startX = 0;
        let startY = 0;
        const onDown = (e) => {
          dragging = true;
          startX = e.clientX;
          startY = e.clientY;
        };
        const onMove = (e) => {
          const r = slotEls.stage.getBoundingClientRect();
          if (!r.width || !r.height) return;
          if (dragging) {
            const dx = (e.clientX - startX) / Math.max(120, r.width * 0.5);
            const dy = (e.clientY - startY) / Math.max(120, r.height * 0.5);
            stageState.targetX = Math.max(-0.55, Math.min(0.55, dx * 0.5));
            stageState.targetY = Math.max(-0.32, Math.min(0.32, dy * 0.35));
          } else if (e.pointerType === "mouse") {
            const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
            const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
            stageState.targetX = nx * 0.28;
            stageState.targetY = ny * 0.16;
          }
        };
        const onUp = () => {
          dragging = false;
          stageState.targetX = 0;
          stageState.targetY = 0;
        };
        slotEls.stage.addEventListener("pointerdown", onDown);
        slotEls.stage.addEventListener("pointermove", onMove);
        slotEls.stage.addEventListener("pointerup", onUp);
        slotEls.stage.addEventListener("pointercancel", onUp);
        slotEls.stage.addEventListener("pointerleave", onUp);
        pointerCleanup.push(() => {
          slotEls.stage?.removeEventListener("pointerdown", onDown);
          slotEls.stage?.removeEventListener("pointermove", onMove);
          slotEls.stage?.removeEventListener("pointerup", onUp);
          slotEls.stage?.removeEventListener("pointercancel", onUp);
          slotEls.stage?.removeEventListener("pointerleave", onUp);
        });
      }

      // Drag/move tilt on the 3D Collector Loupe
      if (slotEls.loupeEl) {
        let dragging = false;
        let lastX = 0;
        let lastY = 0;
        const onDown = (e) => {
          dragging = true;
          lastX = e.clientX;
          lastY = e.clientY;
          slotEls.loupeEl.setPointerCapture?.(e.pointerId);
        };
        const onMove = (e) => {
          if (dragging) {
            const dx = (e.clientX - lastX) / 110;
            const dy = (e.clientY - lastY) / 130;
            lastX = e.clientX;
            lastY = e.clientY;
            loupeState.targetY = Math.max(-0.85, Math.min(0.85, loupeState.targetY + dx));
            loupeState.targetX = Math.max(-0.55, Math.min(0.55, loupeState.targetX + dy));
          } else if (e.pointerType === "mouse") {
            const r = slotEls.loupeEl.getBoundingClientRect();
            const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
            const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
            loupeState.targetY = nx * 0.42;
            loupeState.targetX = ny * 0.26;
          }
        };
        const onUp = () => {
          dragging = false;
        };
        const onLeave = () => {
          if (!dragging) {
            loupeState.targetX = 0;
            loupeState.targetY = 0;
          }
        };
        slotEls.loupeEl.addEventListener("pointerdown", onDown);
        slotEls.loupeEl.addEventListener("pointermove", onMove);
        slotEls.loupeEl.addEventListener("pointerup", onUp);
        slotEls.loupeEl.addEventListener("pointercancel", onUp);
        slotEls.loupeEl.addEventListener("pointerleave", onLeave);
        pointerCleanup.push(() => {
          slotEls.loupeEl?.removeEventListener("pointerdown", onDown);
          slotEls.loupeEl?.removeEventListener("pointermove", onMove);
          slotEls.loupeEl?.removeEventListener("pointerup", onUp);
          slotEls.loupeEl?.removeEventListener("pointercancel", onUp);
          slotEls.loupeEl?.removeEventListener("pointerleave", onLeave);
        });
      }

      root.querySelectorAll("[data-hand-card]").forEach((el, idx) => {
        const slot = { el, id: el.dataset.handCard, phase: idx * 1.25, tx: 0, ty: 0, cx: 0, cy: 0, hover: 0 };
        attachTilt(el, slot, 0.36, 0.24);
        slotEls.handCards.push(slot);
      });

      root.querySelectorAll("[data-table-card]").forEach((el, idx) => {
        const slot = { el, id: el.dataset.tableCard, phase: idx * 0.72, tx: 0, ty: 0, cx: 0, cy: 0, hover: 0 };
        attachTilt(el, slot, 0.34, 0.22);
        slotEls.tableCards.push(slot);
      });
    },

    setMiniFans(root, packs) {
      slotEls.miniFans = [];
      slotEls.sealedMinis = [];
      if (!packs?.length) return;
      root.querySelectorAll("[data-pack-fan]").forEach((el) => {
        const idx = Number(el.dataset.packFan);
        if (packs[idx]?.length) {
          slotEls.miniFans.push({ el, ids: packs[idx] });
        }
      });
      root.querySelectorAll("[data-pack-sealed]").forEach((el) => {
        slotEls.sealedMinis.push(el);
      });
    },

    showSealed() {
      stageState.mode = "sealed";
      stageState.ids = [];
      stageState.focusIndex = 2;
      slotEls.miniFans = [];
      slotEls.sealedMinis = [];
    },

    showPackFan(ids, animateDeal = false) {
      stageState.ids = [...ids];
      stageState.focusIndex = Math.floor(ids.length / 2);
      stageState.mode = animateDeal ? "dealing" : "fan";
      stageState.dealStarted = performance.now();
    },

    focusFanCard(index) {
      stageState.focusIndex = index;
    },

    openLoupe(id) {
      loupeState.id = id;
      loupeState.rotX = 0;
      loupeState.rotY = -0.35;
      loupeState.targetX = 0;
      loupeState.targetY = 0;
      loupeState.flipped = false;
    },

    flipLoupe() {
      loupeState.flipped = !loupeState.flipped;
    },

    closeLoupe() {
      loupeState.id = null;
      loupeState.flipped = false;
    }
  };

  activeTable = {
    renderer,
    scene,
    geos,
    backTex,
    packTex,
    faceTextures,
    sealedPack,
    cleanupSlots,
    onVis,
    onResize: syncSize,
    raf: 0
  };

  if (!paused) activeTable.raf = requestAnimationFrame(tick);
  return api;
}
