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

const FACE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform float uRarity;
  uniform float uTime;
  uniform vec3 uTeamColor;
  uniform float uHover;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewTangent;
  varying vec3 vViewBitangent;
  varying vec3 vViewPos;

  const float PI = 3.14159265;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Physically inspired Airy thin-film optical interference across RGB wavelengths (650nm, 510nm, 440nm)
  vec3 thinFilmSpectrum(float opd) {
    vec3 phase = (6.28318 * opd) / vec3(0.65, 0.51, 0.44);
    vec3 irid = 0.5 + 0.5 * cos(phase + vec3(0.0, 0.35, 0.75));
    // Boost chromatic purity slightly while keeping highlights luminous champagne-white
    return mix(vec3(dot(irid, vec3(0.3, 0.59, 0.11))), irid, 1.28);
  }

  // GGX / Trowbridge-Reitz microfacet specular distribution for authentic studio foil & clearcoat
  float D_GGX(float ndoth, float roughness) {
    float a = roughness * roughness;
    float a2 = a * a;
    float d = (ndoth * ndoth) * (a2 - 1.0) + 1.0;
    return a2 / max(PI * d * d, 0.0008);
  }

  float F_Schlick(float cosTheta, float f0) {
    return f0 + (1.0 - f0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
  }

  // Analytical studio softbox lightformer reflection (mimics overhead & diagonal HDR gallery strip lights!)
  vec3 sampleStudioSoftboxes(vec3 R, float sharpness) {
    // 1. Primary overhead warm champagne gallery softbox (creates sweeping liquid sheen on tilt)
    float s1 = exp(-pow(R.x * 1.15 - R.y * 0.42 + 0.18, 2.0) * sharpness)
             * smoothstep(-0.35, 0.55, R.y + 0.25)
             * smoothstep(-0.1, 0.55, R.z);
    // 2. Narrow diagonal gold accent key strip (razor glint when turning card through light)
    float s2 = exp(-pow(R.x * 0.65 + R.y * 1.25 - 0.55, 2.0) * (sharpness * 1.65))
             * smoothstep(-0.2, 0.5, R.z);
    // 3. Cool Port Edward coastal moon rim softbox from upper-right
    float s3 = exp(-pow(R.x * 0.95 - R.y * 0.82 - 0.58, 2.0) * (sharpness * 1.15))
             * smoothstep(-0.2, 0.5, R.z);
    return vec3(1.0, 0.95, 0.84) * s1 * 1.15
         + vec3(1.0, 0.87, 0.58) * s2 * 0.95
         + vec3(0.68, 0.84, 1.0) * s3 * 0.58;
  }

  // Procedural emboss / deboss relief heightfield matching paintCardFaceTexture borders & cost seal!
  float reliefHeight(vec2 uv) {
    // Outer hot-stamped border frame (x/y near 0.03..0.065)
    float outerBox = max(abs(uv.x - 0.5) * 2.0, abs(uv.y - 0.5) * 2.0);
    float outerRidge = exp(-pow((outerBox - 0.935) * 42.0, 2.0));

    // Inner recessed portrait window mat bevel (artX=32/512=0.0625, artY=[34..550]/716 -> v=[0.232..0.952])
    float dxArt = max(0.0625 - uv.x, uv.x - 0.9375);
    float dyArt = max(0.232 - uv.y, uv.y - 0.952);
    float artDist = max(dxArt, dyArt);
    float artBevel = -exp(-pow(artDist * 70.0, 2.0)) * 0.85;

    // Embossed circular cost seal top-right (canvas 450, 64 -> uv 0.879, 0.911)
    vec2 sealDelta = (uv - vec2(0.879, 0.911)) * vec2(1.0, 1.4);
    float sealDist = length(sealDelta);
    float sealDome = smoothstep(0.056, 0.036, sealDist) * 0.9 + exp(-pow((sealDist - 0.046) * 85.0, 2.0)) * 0.7;

    // House jewel cabochon top-left (canvas 56, 58 -> uv 0.109, 0.919)
    vec2 gemDelta = (uv - vec2(0.109, 0.919)) * vec2(1.0, 1.4);
    float gemDome = smoothstep(0.025, 0.008, length(gemDelta)) * 0.8;

    return outerRidge * 0.75 + artBevel + sealDome + gemDome;
  }

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 albedo = tex.rgb;
    vec3 N0 = normalize(vViewNormal);
    vec3 T = normalize(vViewTangent);
    vec3 B = normalize(vViewBitangent);
    vec3 V = normalize(vViewPos);

    // Region masks matching paintCardFaceTexture UV layout
    float artX = smoothstep(0.056, 0.074, vUv.x) * (1.0 - smoothstep(0.926, 0.944, vUv.x));
    float artY = smoothstep(0.224, 0.242, vUv.y) * (1.0 - smoothstep(0.944, 0.960, vUv.y));
    float inArt = artX * artY;
    float inFrame = clamp(1.0 - inArt, 0.0, 1.0);
    float inNameplate = (1.0 - smoothstep(0.205, 0.23, vUv.y)) * smoothstep(0.045, 0.075, vUv.y)
                      * smoothstep(0.08, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 0.92, vUv.x));
    float borderEdge = clamp(inFrame - inNameplate * 0.86, 0.0, 1.0);

    // Compute procedural micro-embossed surface normal (gives raised foil frames & seals real 3D light catch!)
    float eps = 0.0032;
    float hC = reliefHeight(vUv);
    float dHx = (reliefHeight(vUv + vec2(eps, 0.0)) - hC) / eps;
    float dHy = (reliefHeight(vUv + vec2(0.0, eps)) - hC) / eps;
    float reliefStrength = uRarity > 0.5 ? 0.022 : 0.010;
    vec3 N = normalize(N0 - (T * dHx + B * dHy) * reliefStrength);

    // Tangent-space view vector for subtle physical holographic parallax depth beneath the lacquer
    vec2 viewTan = vec2(dot(V, T), dot(V, B));
    float ndotv = clamp(dot(N, V), 0.001, 1.0);
    float fresnel = F_Schlick(ndotv, 0.04);
    vec3 R = reflect(-V, N);
    float tiltX = R.x;
    float tiltY = R.y;
    float luma = dot(albedo, vec3(0.299, 0.587, 0.114));

    // Three-point luxury museum lighting rig (warm key, cool coastal fill, grazing rim, subtle living lantern drift)
    vec3 keyDir = normalize(vec3(-0.42 + sin(uTime * 0.45) * 0.08, 0.58 + cos(uTime * 0.35) * 0.05, 0.69));
    vec3 fillDir = normalize(vec3(0.62, -0.18, 0.76));
    vec3 rimDir = normalize(vec3(0.54, 0.42, -0.45));

    float ndotlKey = clamp(dot(N, keyDir), 0.0, 1.0);
    float ndotlFill = clamp(dot(N, fillDir), 0.0, 1.0);

    // Real directional sculpting (warm key + cool shadow fill -> card physically catches light & shadow as it turns!)
    vec3 diffuseLight = vec3(0.46, 0.47, 0.49)
                      + vec3(0.68, 0.63, 0.54) * ndotlKey
                      + vec3(0.14, 0.19, 0.25) * ndotlFill;

    // Subtle velvet shadow vignette along edges when steeply angled
    float angleSculpt = mix(0.84, 1.04, pow(ndotv, 0.45));
    vec3 col = albedo * diffuseLight * angleSculpt;

    // GGX specular lobes (key light + fill light + analytical studio softboxes)
    vec3 Hkey = normalize(keyDir + V);
    float ndothKey = clamp(dot(N, Hkey), 0.0, 1.0);
    float clearcoatSpec = D_GGX(ndothKey, 0.15) * F_Schlick(clamp(dot(Hkey, V), 0.0, 1.0), 0.05) * 0.16;

    if (uRarity < 0.5) {
      // COMMON (0): Fine cotton-rag matte collector cardstock with authentic tactile paper grain. Zero hologram/glow.
      float tooth = (hash21(floor(vUv * vec2(260.0, 360.0))) - 0.5) * 0.036;
      float paperSheen = D_GGX(ndothKey, 0.68) * 0.06;
      col += vec3(tooth) + vec3(1.0, 0.96, 0.88) * paperSheen;
    } else if (uRarity < 1.5) {
      // WILD (1): Living emerald/house-tinted metallic rim + satin lacquer softbox sweep. Not prismatic.
      vec3 softbox = sampleStudioSoftboxes(R, 9.5);
      float angle = atan(vUv.y - 0.5, vUv.x - 0.5);
      float pulse = 0.58 + 0.42 * sin(angle * 2.0 - uTime * 2.1 + tiltX * 4.5);
      float outerRim = 1.0 - (smoothstep(0.02, 0.068, vUv.x) * (1.0 - smoothstep(0.932, 0.98, vUv.x))
                            * smoothstep(0.018, 0.056, vUv.y) * (1.0 - smoothstep(0.944, 0.982, vUv.y)));
      float edgeBand = clamp(outerRim * 1.15 + borderEdge * 0.38, 0.0, 1.0);
      col += uTeamColor * edgeBand * (0.34 * pulse + 0.55 * fresnel + dot(softbox, vec3(0.33)) * 0.62);
      col += mix(uTeamColor, vec3(1.0, 0.96, 0.86), 0.55) * inArt * softbox * (0.14 + 0.22 * luma);
      col += vec3(1.0, 0.97, 0.90) * clearcoatSpec * (0.55 + 0.8 * borderEdge);
    } else if (uRarity < 2.5) {
      // ELDER (2): Antique museum-varnish brushed brass & cedar-box patina with warm softbox sheen
      vec3 softbox = sampleStudioSoftboxes(R, 6.2);
      float patina = 0.80 + 0.20 * sin(vUv.x * 46.0 + vUv.y * 28.0);
      vec3 oldGold = vec3(0.96, 0.79, 0.42);
      float brassSpec = D_GGX(ndothKey, 0.30) * 0.12;
      col += oldGold * softbox * patina * (0.20 * inArt * (0.35 + 0.65 * luma) + 0.52 * borderEdge);
      col += oldGold * (brassSpec + fresnel * 0.30) * (0.35 + 0.65 * borderEdge);
    } else if (uRarity < 3.5) {
      // RARE (3): Crystalline jewel lacquer — crisp faceted sapphire-gold specular reflections & pinpoint sparkle
      vec3 softbox = sampleStudioSoftboxes(R, 14.0);
      vec2 pUv = vUv + viewTan * 0.016;
      float facet = 0.5 + 0.5 * sin((pUv.x * 52.0 - pUv.y * 52.0) + tiltX * 9.5 + tiltY * 5.0);
      vec3 jewelTint = mix(vec3(0.76, 0.93, 1.0), vec3(1.0, 0.91, 0.70), facet);
      float sharpGlint = D_GGX(ndothKey, 0.14) * 0.22;
      col += jewelTint * softbox * inArt * (0.22 + 0.42 * luma) * (0.88 + 0.32 * uHover);
      col += mix(vec3(0.95, 0.98, 1.0), jewelTint, 0.45) * borderEdge * (softbox * 0.65 + fresnel * 0.45 + sharpGlint);
      col += vec3(1.0, 0.98, 0.94) * clearcoatSpec * 0.95;
    } else if (uRarity < 4.5) {
      // S RANK (4): Heavy 24k molten gold leaf — anisotropic brushed metallic GGX + warm HDR gallery lightformers
      vec3 softbox = sampleStudioSoftboxes(R, 11.0);
      vec2 pUv = vUv + viewTan * 0.018;
      // Anisotropic micro-brushed gold grain catching light along diagonal sweep
      float brush = 0.72 + 0.28 * sin((pUv.x * 110.0 + pUv.y * 44.0) + tiltX * 14.0);
      float flake = pow(hash21(floor(pUv * vec2(126.0, 176.0))), 16.0) * (0.25 + 1.55 * dot(softbox, vec3(0.33)));
      vec3 goldRich = mix(vec3(0.92, 0.64, 0.14), vec3(1.0, 0.95, 0.68), clamp(dot(softbox, vec3(0.4)) + fresnel * 0.55, 0.0, 1.0));
      float goldSpec = D_GGX(ndothKey, 0.18) * 0.24;

      // Heavy hot-stamped 24k gold frame gleaming dramatically with studio softboxes
      col += goldRich * borderEdge * (0.16 + softbox * 0.78 + fresnel * 0.48 + goldSpec * 0.8) * brush;
      // Molten gilded foil lifting portrait highlights while preserving deep oil shadows
      col += goldRich * inArt * (softbox * (0.18 + 0.62 * luma) * brush + flake * 0.65);
      col += vec3(1.0, 0.96, 0.80) * clearcoatSpec * 1.1;
    } else {
      // ULTRA RARE (5): True optical thin-film parallax hologram (old Yu-Gi-Oh Ultra/Secret foil + HDR studio softboxes!)
      vec3 softbox = sampleStudioSoftboxes(R, 12.5);
      // Parallax-shifted foil plane sitting microscopically beneath the gloss lacquer
      vec2 holoUv = vUv + viewTan * 0.026;
      vec2 sparkUv = vUv + viewTan * 0.040;

      // Dual crossed micro-diffraction grating (authentic Secret/Ultra diagonal etched pattern)
      float diagA = 0.5 + 0.5 * sin((holoUv.x * 124.0 + holoUv.y * 96.0) + tiltX * 18.0 + tiltY * 8.0);
      float diagB = 0.5 + 0.5 * sin((holoUv.x * 88.0 - holoUv.y * 112.0) - tiltX * 14.0 + tiltY * 12.0);
      float grating = mix(diagA, diagA * diagB, 0.54);

      // True angle-dependent thin-film optical path difference (OPD shifts smoothly across full prism on tilt!)
      float opd = 0.82 * ndotv + (holoUv.x * 0.58 - holoUv.y * 0.42) + tiltX * 1.35 + tiltY * 0.78 + sin(uTime * 0.55) * 0.03;
      vec3 prism1 = thinFilmSpectrum(opd);
      vec3 prism2 = thinFilmSpectrum(opd + 0.22 + diagB * 0.14);
      vec3 prism = mix(prism1, prism2, 0.45);

      // Pinpoint holographic starlight micro-flakes embedded at deeper parallax layer
      vec2 cell = floor(sparkUv * vec2(84.0, 118.0));
      float rnd = hash21(cell);
      float sparkWave = sin(rnd * 32.0 + tiltX * 19.0 + tiltY * 13.0 + uTime * 1.4);
      float sparkle = step(0.94, rnd) * smoothstep(0.65, 1.0, sparkWave);

      float softLuma = dot(softbox, vec3(0.34, 0.34, 0.32));
      float anglePower = clamp(0.22 + abs(tiltX) * 1.35 + abs(tiltY) * 1.05 + softLuma * 0.65 + uHover * 0.22, 0.22, 1.35);

      // Deep oil shadows stay rich obsidian; midtones & highlights ignite with moving thin-film prism + HDR studio beams
      float artFoil = inArt * (0.14 + 0.86 * luma);
      col += prism * artFoil * ((0.11 + 0.34 * grating) * anglePower + softbox * 0.52);
      col += mix(prism, vec3(1.0, 0.97, 0.88), 0.48) * inArt * sparkle * (0.62 + 0.65 * anglePower);

      // Raised embossed prism-gold outer border + seal catching razor-sharp HDR studio light
      col += mix(vec3(1.0, 0.88, 0.48), prism, 0.50) * borderEdge * (0.20 + softbox * 0.85 + fresnel * 0.52);
      col += vec3(1.0, 0.98, 0.92) * clearcoatSpec * 1.25;
    }

    // Grazing Fresnel studio rim light kissing the card's raised edges
    float rimCatch = pow(clamp(dot(N, normalize(rimDir + V)), 0.0, 1.0), 5.0) * fresnel;
    col += mix(vec3(1.0, 0.94, 0.82), uTeamColor, 0.55) * rimCatch * (uRarity > 0.5 ? 0.58 : 0.14);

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
      // RARE: Clear cool jewel halo
      float pulse = 0.82 + 0.18 * sin(angle * 2.0 + uTime * 1.5);
      float glow = exp(-outside * 18.5) * pulse;
      col = mix(vec3(0.76, 0.92, 1.0), vec3(1.0, 0.91, 0.68), 0.32);
      alpha = glow * 0.54 * smoothstep(-0.045, 0.014, d);
    } else if (uRarity >= 1.5) {
      // ELDER: Soft antique gold whisper
      float glow = exp(-outside * 19.5) * (0.85 + 0.15 * sin(uTime * 1.1));
      col = vec3(0.84, 0.68, 0.36);
      alpha = glow * 0.42 * smoothstep(-0.045, 0.014, d);
    } else {
      // WILD: Tight living edge hugging the rim in team colour
      float flow = 0.58 + 0.42 * sin(angle * 2.0 - uTime * 2.4 + uTilt * 3.5);
      float glow = exp(-outside * 24.0) * flow;
      col = uTeamColor;
      alpha = glow * 0.55 * smoothstep(-0.038, 0.012, d);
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
  scene.add(new THREE.HemisphereLight(0xfff1d4, 0x0b1c18, 0.55));
  const key = new THREE.DirectionalLight(0xfff1d0, 3.4);
  key.position.set(-2.2, 3.4, 3.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x90c4f4, 2.1);
  rim.position.set(3.2, 1.4, -2.0);
  scene.add(rim);
  const gold = new THREE.PointLight(0xf0c24b, 3.8, 11);
  gold.position.set(-0.4, 1.5, 3.0);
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

  // Cohesive hand rig so tilted fanned cards stay parallel in local Z and NEVER slice into each other
  const fanRig = new THREE.Group();
  scene.add(fanRig);

  const sealedPack = buildSealedPack(packTex);
  sealedPack.group.visible = false;
  scene.add(sealedPack.group);

  const slotEls = {
    stage: null,
    miniFans: [], // [{ el, ids }]
    sealedMinis: [], // [el]
    handCards: [], // [{ el, rail, id, phase, tx, ty, cx, cy, th, hover }]
    tableCards: [], // [{ el, rail, id, phase, tx, ty, cx, cy, th, hover }]
    loupeEl: null,
    onStageTap: null
  };

  const stageState = {
    mode: "sealed", // "sealed" | "dealing" | "fan"
    ids: [],
    dealStarted: 0,
    dragX: 0,
    dragY: 0,
    targetX: 0,
    targetY: 0,
    focusIndex: 2,
    focusWeights: [0, 0, 1, 0, 0, 0]
  };

  const loupeState = {
    id: null,
    rotY: 0,
    rotX: 0,
    targetY: 0,
    targetX: 0,
    flipAngle: 0,
    flipped: false
  };

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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

  const renderSingleCard = (id, t, rotX, rotY, hover, scale = 1.0, pad = 1.12, frontZ = 0.24) => {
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
    const camZ = fitDistance(0.73 * scale, 0.96 * scale, camera.aspect, pad, frontZ * scale);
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
    const spreadX = compact ? (count > 5 ? 0.30 : 0.36) : (count > 5 ? 0.56 : 0.64);
    const fanAngle = compact ? (count > 5 ? -0.105 : -0.13) : (count > 5 ? -0.088 : -0.105);
    const arcDrop = compact ? 0.048 : 0.058;

    // Cohesive 3D hand rotation: entire fan tilts together so cards stay parallel in Z and NEVER clip each other!
    const idleY = reduce ? 0 : Math.sin(t * 0.85) * (compact ? 0.075 : 0.09);
    const idleX = reduce ? 0 : Math.cos(t * 0.62) * (compact ? 0.025 : 0.032);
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
        : (focusWeights ? (focusWeights[i] || 0) : 0);

      // Cards emerge cleanly after tear strip begins ripping (from p = 0.22 -> 1.0)
      const cardStart = compact ? 0 : 0.20 + i * 0.088;
      const localP = compact ? 1 : Math.max(0, Math.min(1, (dealProg - cardStart) / 0.56));
      if (localP <= 0.001) continue;
      const ease = 1 - Math.pow(1 - localP, 3);
      const spreadEase = 1 - Math.pow(1 - localP, 4);

      const x = offset * spreadX * spreadEase;
      const baseY = -absOff * absOff * arcDrop;
      const y = (baseY + focusAmt * (compact ? 0.05 : 0.14)) * ease - (1 - ease) * 0.36;

      // Strict non-intersecting Z layers (> 2.4x card thickness apart); focused card glides cleanly to +0.24 front plane
      const baseZ = -absOff * 0.095 + i * 0.012;
      const targetZ = compact ? baseZ + (i === Math.floor(count / 2) ? 0.12 : 0) : THREE.MathUtils.lerp(baseZ, 0.24, focusAmt);
      // During deal flip, lift each flipping card into its own clear Z lane so edges never slice neighbors
      const dealArcZ = dealing ? Math.sin(ease * Math.PI) * (0.24 + i * 0.14) : 0;
      const z = targetZ * ease + dealArcZ;
      if (z > maxFrontZ) maxFrontZ = z;

      const flipRot = (1 - ease) * Math.PI;
      const cardScale = (compact ? 0.86 : THREE.MathUtils.lerp(0.94, 1.05, focusAmt)) * (0.58 + 0.42 * ease);

      obj.group.visible = true;
      obj.group.position.set(x, y, z);
      obj.group.rotation.set(0, flipRot, offset * fanAngle * ease);
      obj.group.scale.setScalar(cardScale);

      obj.faceMat.uniforms.uTime.value = t;
      obj.faceMat.uniforms.uHover.value = compact ? 0.3 : THREE.MathUtils.lerp(0.28, 0.95, focusAmt);
      if (obj.auraMat) {
        obj.auraMat.uniforms.uTime.value = t;
        obj.auraMat.uniforms.uTilt.value = fanRig.rotation.y * 1.45 + fanRig.rotation.x * 0.6 + offset * 0.12;
      }

      fanRig.add(obj.group);
      objs.push(obj);
    }

    if (!objs.length) return;

    // Account for outer cards rotated by fanAngle + aura halo margin + perspective enlargement of frontZ
    const outerAngle = Math.abs(mid * fanAngle);
    const rotCardHalfW = 0.64 * Math.cos(outerAngle) + 0.84 * Math.sin(outerAngle);
    const halfW = mid * spreadX + rotCardHalfW + (compact ? 0.12 : 0.18);
    const halfH = compact ? 0.96 : 1.12;
    const frontMargin = maxFrontZ + Math.sin(Math.abs(fanRig.rotation.y)) * halfW * 0.42 + 0.12;
    const camZ = fitDistance(halfW, halfH, camera.aspect, compact ? 1.10 : 1.10, frontMargin);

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

    // Measure sticky nav bottom so cards scrolling beneath nav clip cleanly
    const navRect = navEl?.isConnected ? navEl.getBoundingClientRect() : null;
    const navClip = navRect && navRect.top <= 16 ? Math.max(0, Math.round(navRect.bottom)) : 0;

    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);

    // If Loupe modal is open, dedicate 100% of GPU budget to the hero inspected card at 120Hz
    if (loupeState.id && slotEls.loupeEl) {
      loupeState.rotY = damp(loupeState.rotY, loupeState.targetY, 12, dt);
      loupeState.rotX = damp(loupeState.rotX, loupeState.targetX, 12, dt);
      loupeState.flipAngle = damp(loupeState.flipAngle, loupeState.flipped ? Math.PI : 0, 10, dt);
      const idleY = reduce ? 0 : Math.sin(t * 0.72) * 0.08;
      const idleX = reduce ? 0 : Math.cos(t * 0.55) * 0.038;
      const rect = slotEls.loupeEl.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        renderSingleCard(
          loupeState.id,
          t,
          loupeState.rotX + idleX,
          loupeState.rotY + idleY + loupeState.flipAngle,
          1.0,
          1.0,
          1.12,
          0.48
        );
      }, 14, 0);
      return;
    }

    // 1. Hero Pack Stage
    if (slotEls.stage) {
      stageState.dragX = damp(stageState.dragX, stageState.targetX, 11, dt);
      stageState.dragY = damp(stageState.dragY, stageState.targetY, 11, dt);
      for (let i = 0; i < stageState.focusWeights.length; i += 1) {
        const want = i === stageState.focusIndex ? 1 : 0;
        stageState.focusWeights[i] = reduce ? want : damp(stageState.focusWeights[i], want, 14, dt);
      }

      const rect = slotEls.stage.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        if (stageState.mode === "sealed") {
          sealedPack.reset();
          sealedPack.group.visible = true;
          const idleY = reduce ? 0 : Math.sin(t * 0.68) * 0.30;
          const idleX = reduce ? 0 : Math.sin(t * 0.44) * 0.06;
          const bob = reduce ? 0 : Math.sin(t * 1.15) * 0.028;
          sealedPack.group.position.set(0, bob, 0);
          sealedPack.group.rotation.set(idleX + stageState.dragY * 0.55, idleY + stageState.dragX * 1.0, 0);
          const camZ = fitDistance(0.72, 1.02, camera.aspect, 1.16, 0.25);
          camera.position.set(0, 0.01, camZ);
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
          sealedPack.group.visible = false;
        } else {
          const p = stageState.mode === "dealing"
            ? (reduce ? 1 : Math.max(0, Math.min(1, (now - stageState.dealStarted) / 1080)))
            : 1;
          if (stageState.mode === "dealing" && p >= 1) stageState.mode = "fan";

          // Phase 1 (0 -> 0.45): Slim foil wrapper rips top tear strip cleanly inside frustum & drops away
          if (p < 0.45) {
            sealedPack.reset();
            sealedPack.group.visible = true;
            const ripP = Math.min(1, p / 0.28);
            const ripEase = 1 - Math.pow(1 - ripP, 3);
            sealedPack.tearStrip.position.set(ripEase * 0.68, 0.725 + ripEase * 0.16, ripEase * 0.16);
            sealedPack.tearStrip.rotation.set(ripEase * 0.35, ripEase * 0.45, -ripEase * 0.85);
            sealedPack.tearStrip.scale.setScalar(Math.max(0.05, 1 - ripEase * 0.72));
            if (p > 0.30) sealedPack.tearStrip.visible = false;

            const dropP = Math.max(0, (p - 0.16) / 0.29);
            const dropEase = dropP * dropP;
            sealedPack.pouch.position.set(0, -dropEase * 1.15, -dropEase * 0.9);
            sealedPack.pouch.rotation.set(dropEase * 0.32, (1 - ripEase) * 0.14, 0);
            sealedPack.pouch.scale.setScalar(Math.max(0.05, 1 - dropEase * 0.75));

            const camZ = fitDistance(0.74, 1.06, camera.aspect, 1.18, 0.25);
            camera.position.set(0, 0.01, camZ);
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
            stageState.focusWeights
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
        const wave = reduce ? 0 : Math.sin(t * 0.8 + i * 1.9) * 0.13;
        renderFanIds(mini.ids, t, wave, 0.04, 1, true, null);
      }, 0, navClip);
    }

    for (let i = 0; i < slotEls.sealedMinis.length; i += 1) {
      const el = slotEls.sealedMinis[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        sealedPack.reset();
        sealedPack.group.visible = true;
        sealedPack.group.rotation.set(0.05, reduce ? 0.15 : Math.sin(t * 0.75 + i * 1.6) * 0.26, 0);
        const camZ = fitDistance(0.70, 0.98, camera.aspect, 1.16, 0.20);
        camera.position.set(0, 0, camZ);
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
        sealedPack.group.visible = false;
      }, 0, navClip);
    }

    // 3. Locked-in Hand ("Your side") — 5 or 6 real 3D cards with live auras, clipped cleanly to scroll rail
    const handRailRect = slotEls.handCards[0]?.rail?.getBoundingClientRect() || null;
    for (const slot of slotEls.handCards) {
      slot.cx = damp(slot.cx, slot.tx, 12, dt);
      slot.cy = damp(slot.cy, slot.ty, 12, dt);
      slot.hover = damp(slot.hover, slot.th, 12, dt);
      const rect = slot.el.getBoundingClientRect();
      renderInRect(rect, vh, () => {
        const card = rosterMap.get(slot.id);
        const rCode = RARITY_CODE[card?.rarity] ?? 0;
        const amp = rCode >= 5 ? 0.17 : rCode >= 4 ? 0.14 : rCode >= 2 ? 0.095 : 0.05;
        const idleY = reduce ? 0 : Math.sin(t * 0.85 + slot.phase) * amp;
        const idleX = reduce ? 0 : Math.cos(t * 0.62 + slot.phase) * (amp * 0.45);
        renderSingleCard(slot.id, t, slot.cy + idleX, slot.cx + idleY, slot.hover, 1.0, 1.12, 0.24);
      }, 6, navClip, handRailRect);
    }

    // 4. Twenty Champions on the Table (scissor-culled to visible slots & their house rail)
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
        const amp = rCode >= 5 ? 0.17 : rCode >= 4 ? 0.13 : rCode >= 2 ? 0.085 : 0.045;
        const idleY = reduce ? 0 : Math.sin(t * 0.75 + slot.phase) * amp;
        const idleX = reduce ? 0 : Math.cos(t * 0.55 + slot.phase) * (amp * 0.4);
        renderSingleCard(slot.id, t, slot.cy + idleX, slot.cx + idleY, slot.hover, 1.0, 1.12, 0.24);
      }, 4, navClip, railRect);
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
      slotEls.miniFans = [];
      slotEls.sealedMinis = [];
      slotEls.handCards = [];
      slotEls.tableCards = [];

      // Drag/move tilt + direct tap-to-focus on the Hero Pack Stage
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
            loupeState.targetX = Math.max(-0.52, Math.min(0.52, loupeState.targetX + dy));
          } else if (e.pointerType === "mouse") {
            const r = slotEls.loupeEl.getBoundingClientRect();
            const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
            const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
            loupeState.targetY = nx * 0.40;
            loupeState.targetX = ny * 0.24;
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
        slotEls.loupeEl.addEventListener("pointermove", onMove, { passive: true });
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
      stageState.focusWeights = Array.from({ length: Math.max(6, ids.length) }, (_, idx) => (idx === stageState.focusIndex ? 1 : 0));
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
      loupeState.flipAngle = 0;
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
