import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { stopBetsTable } from "./cards.js?v=8";

const HOUSES = [
  { id: "jamaica", color: 0xe2b43a, crest: "assets/jamaica.jpg" },
  { id: "barbados", color: 0x3d7ec4, crest: "assets/barbados.jpg" },
  { id: "trinidad", color: 0xd4534c, crest: "assets/trinidad.jpg" },
  { id: "bahamas", color: 0x1f9a90, crest: "assets/bahamas.jpg" }
];

let hall = null;

function canWebGL() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    return false;
  }
}

function applyGalleryStudio(renderer, scene) {
  const room = new THREE.Scene();
  // Rich warm-gold lantern ceiling & side softboxes for luxury brushed-metal reflections
  const boxGeo = new THREE.BoxGeometry(20, 20, 20);
  const wallMats = [
    0xf8e5b4, // +X warm lantern bounce
    0x7ea6c8, // -X cool coastal moon rim
    0xfff3cf, // +Y bright warm gallery softbox
    0x120c08, // -Y dark mahogany floor
    0xffeec2, // +Z warm front key bounce
    0x1e2c26  // -Z deep sea emerald backdrop
  ].map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
  room.add(new THREE.Mesh(boxGeo, wallMats));

  // Add crisp specular gallery strip lights inside the reflection cube for razor-sharp gold highlights
  const stripGeo = new THREE.PlaneGeometry(2.2, 12);
  const warmStripMat = new THREE.MeshBasicMaterial({ color: 0xfff8e2, side: THREE.DoubleSide });
  const coolStripMat = new THREE.MeshBasicMaterial({ color: 0xcbe4ff, side: THREE.DoubleSide });
  const s1 = new THREE.Mesh(stripGeo, warmStripMat);
  s1.position.set(-5.8, 3.2, 4.5);
  s1.lookAt(0, 0, 0);
  const s2 = new THREE.Mesh(stripGeo, warmStripMat);
  s2.position.set(5.4, 2.5, 5.2);
  s2.lookAt(0, 0, 0);
  const s3 = new THREE.Mesh(stripGeo, coolStripMat);
  s3.position.set(4.5, 4.0, -6.2);
  s3.lookAt(0, 0, 0);
  room.add(s1, s2, s3);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();
  boxGeo.dispose();
  stripGeo.dispose();
  wallMats.forEach((m) => m.dispose());
  warmStripMat.dispose();
  coolStripMat.dispose();
}

function whenType(run) {
  const fonts = document.fonts;
  if (!fonts?.load) {
    run();
    return;
  }
  Promise.allSettled([
    fonts.load("650 48px Fraunces"),
    fonts.load("600 22px Outfit")
  ]).then(run).catch(run);
}

function cover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function brushedGoldTextures() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#888888";
  ctx.fillRect(0, 0, 512, 512);
  // Horizontal lathe-turned micro-brush grain
  for (let y = 0; y < 512; y += 1) {
    const v = 112 + Math.round(Math.sin(y * 1.9) * 16 + Math.sin(y * 7.3) * 12 + (Math.sin(y * 43.1) * 10));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 512, 1);
  }
  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 4);
  return bump;
}

function marbleTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, "#0b1713");
  bg.addColorStop(0.5, "#11221b");
  bg.addColorStop(1, "#08120e");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Delicate Nero Marquina antique-gold mineral veins
  for (let i = 0; i < 18; i += 1) {
    ctx.save();
    ctx.beginPath();
    let x = (i * 47) % 512;
    let y = 0;
    ctx.moveTo(x, y);
    for (let s = 1; s <= 12; s += 1) {
      x += Math.sin(s * 1.4 + i * 2.1) * 34;
      y = (s / 12) * 512;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 3 === 0 ? "rgba(226, 180, 58, 0.24)" : "rgba(180, 210, 196, 0.09)";
    ctx.lineWidth = i % 4 === 0 ? 1.8 : 0.9;
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function plaqueTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const draw = () => {
    const g = ctx.createLinearGradient(0, 0, 512, 192);
    g.addColorStop(0, "#f5db8c");
    g.addColorStop(0.45, "#d8a42d");
    g.addColorStop(0.78, "#f0cf72");
    g.addColorStop(1, "#9b6d16");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 192);

    ctx.strokeStyle = "rgba(32, 22, 6, 0.55)";
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, 488, 168);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 20, 472, 152);

    ctx.fillStyle = "#1c1304";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "650 38px Fraunces, Georgia, serif";
    ctx.fillText("Caribbean Estates", 256, 76);
    ctx.font = "600 22px Outfit, sans-serif";
    ctx.fillText("PORT EDWARD  MMXXVI", 256, 128);
    tex.needsUpdate = true;
  };
  whenType(draw);
  draw();
  return tex;
}

function crestTexture(url) {
  const paint = document.createElement("canvas");
  paint.width = 512;
  paint.height = 512;
  const ctx = paint.getContext("2d");
  ctx.fillStyle = "#1a1404";
  ctx.fillRect(0, 0, 512, 512);
  const texture = new THREE.CanvasTexture(paint);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 248, 0, Math.PI * 2);
    ctx.clip();
    cover(ctx, img, 0, 0, 512, 512);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(256, 256, 214, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(247, 241, 223, 0.9)";
    ctx.lineWidth = 14;
    ctx.stroke();
    texture.needsUpdate = true;
  };
  img.src = url;
  return texture;
}

function woodTexture() {
  const paint = document.createElement("canvas");
  paint.width = 1024;
  paint.height = 256;
  const ctx = paint.getContext("2d");
  ctx.fillStyle = "#22130c";
  ctx.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 96; i += 1) {
    const y = (i / 96) * 256;
    ctx.strokeStyle = i % 4 === 0 ? "rgba(116, 70, 36, 0.34)" : "rgba(12, 7, 4, 0.34)";
    ctx.lineWidth = i % 7 === 0 ? 3 : 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(280, y + 6, 720, y - 5, 1024, y + 2);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(paint);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

function buildSculptedCup(goldMat, burnishedMat, darkGoldMat, marbleMat, plaqueMat) {
  const cupGroup = new THREE.Group();

  // 1. Tiered Architectural Nero Marquina Marble Plinth (Octagonal chamfered facets)
  const plinthLower = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.98, 0.24, 8), marbleMat);
  plinthLower.rotation.y = Math.PI / 8;
  plinthLower.position.y = -0.34;

  const plinthTrimA = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 0.96, 0.036, 8), darkGoldMat);
  plinthTrimA.rotation.y = Math.PI / 8;
  plinthTrimA.position.y = -0.21;

  const plinthUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.30, 8), marbleMat);
  plinthUpper.rotation.y = Math.PI / 8;
  plinthUpper.position.y = -0.04;

  const plinthTrimB = new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.73, 0.04, 8), goldMat);
  plinthTrimB.rotation.y = Math.PI / 8;
  plinthTrimB.position.y = 0.125;

  // Engraved brass plaque mounted flush on front face of upper octagonal marble plinth
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.185, 0.018), plaqueMat);
  plaque.position.set(0, -0.04, 0.668);
  plaque.rotation.x = -0.12;

  cupGroup.add(plinthLower, plinthTrimA, plinthUpper, plinthTrimB, plaque);

  // 2. Hand-Plotted Classical-Modern Championship Vessel Silhouette (LatheGeometry, 96 segs)
  // Coordinates: [radius, y] from plinth crown (y=0.145) up to rolled lip (y=2.08) and inside bowl
  const profile = [
    [0.01, 0.145],
    [0.58, 0.145],
    [0.58, 0.195],
    [0.52, 0.235],
    [0.44, 0.28],
    [0.32, 0.34],
    [0.21, 0.42],
    [0.155, 0.52],
    [0.145, 0.60],
    // Central sculptural knop collar
    [0.25, 0.68],
    [0.285, 0.74],
    [0.25, 0.80],
    [0.165, 0.87],
    [0.19, 0.95],
    // Calyx base of the championship bowl
    [0.34, 1.04],
    [0.50, 1.16],
    [0.61, 1.32],
    [0.67, 1.50],
    [0.71, 1.68],
    [0.75, 1.86],
    [0.81, 2.02],
    [0.835, 2.08],
    // Rolled lip rim descending into satin-gold bowl interior
    [0.785, 2.11],
    [0.745, 2.07],
    [0.695, 1.92],
    [0.62, 1.66],
    [0.50, 1.36],
    [0.28, 1.15],
    [0.01, 1.11]
  ].map(([r, y]) => new THREE.Vector2(r, y));

  const vesselGeo = new THREE.LatheGeometry(profile, 96);

  // Sculpt 24 true architectural flutes directly into the exterior chalice body!
  const pos = vesselGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    // Apply fluting cleanly on outer bowl (y between 1.06 and 1.92, outer wall r > 0.34)
    if (y > 1.04 && y < 1.96 && r > 0.32) {
      const fadeLow = Math.min(1, Math.max(0, (y - 1.04) / 0.18));
      const fadeHigh = Math.min(1, Math.max(0, (1.96 - y) / 0.16));
      const mask = fadeLow * fadeHigh;
      const theta = Math.atan2(z, x);
      const flute = Math.sin(theta * 24) * 0.017 * mask;
      const nextR = r + flute;
      const scale = nextR / r;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  vesselGeo.computeVertexNormals();
  const vessel = new THREE.Mesh(vesselGeo, goldMat);
  cupGroup.add(vessel);

  // 3. Turned Architectural Molding Rings (Rim Lip, Calyx Collar, Foot Fillet)
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.805, 0.028, 18, 96), burnishedMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 2.09;

  const waistRing = new THREE.Mesh(new THREE.TorusGeometry(0.495, 0.022, 14, 72), burnishedMat);
  waistRing.rotation.x = Math.PI / 2;
  waistRing.position.y = 1.145;

  const knopRingTop = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.016, 12, 64), darkGoldMat);
  knopRingTop.rotation.x = Math.PI / 2;
  knopRingTop.position.y = 0.80;

  const knopRingBot = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.016, 12, 64), darkGoldMat);
  knopRingBot.rotation.x = Math.PI / 2;
  knopRingBot.position.y = 0.68;

  const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.022, 14, 72), burnishedMat);
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = 0.21;

  cupGroup.add(rimRing, waistRing, knopRingTop, knopRingBot, footRing);

  // 4. Four House Cabochon Jewels Set Around the Central Knop (Jamaica, Barbados, Trinidad, Bahamas)
  HOUSES.forEach((house, idx) => {
    const angle = (idx * Math.PI) / 2;
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 10, 28), darkGoldMat);
    const jewelMat = new THREE.MeshPhysicalMaterial({
      color: house.color,
      metalness: 0.15,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.8
    });
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.044, 24, 16), jewelMat);
    gem.scale.set(1, 1, 0.55);

    const mount = new THREE.Group();
    mount.add(bezel, gem);
    mount.position.set(Math.sin(angle) * 0.285, 0.74, Math.cos(angle) * 0.285);
    mount.rotation.y = angle;
    cupGroup.add(mount);
  });

  // 5. Twin Sculpted S-Scroll Architectural Handles (Mirrored Left & Right)
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.74, 1.93, 0),
      new THREE.Vector3(side * 1.06, 2.02, 0),
      new THREE.Vector3(side * 1.18, 1.76, 0),
      new THREE.Vector3(side * 1.02, 1.42, 0),
      new THREE.Vector3(side * 0.80, 1.24, 0),
      new THREE.Vector3(side * 0.52, 1.15, 0)
    ]);
    const handleGeo = new THREE.TubeGeometry(curve, 52, 0.044, 16, false);
    const handle = new THREE.Mesh(handleGeo, burnishedMat);

    // Subtle inner decorative rib accent along handle spine
    const innerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.76, 1.88, 0),
      new THREE.Vector3(side * 1.01, 1.94, 0),
      new THREE.Vector3(side * 1.09, 1.73, 0),
      new THREE.Vector3(side * 0.94, 1.44, 0),
      new THREE.Vector3(side * 0.62, 1.21, 0)
    ]);
    const ribGeo = new THREE.TubeGeometry(innerCurve, 40, 0.018, 10, false);
    const rib = new THREE.Mesh(ribGeo, darkGoldMat);

    // Turned joinery rosette collars where handle meets vessel
    const topBoss = new THREE.Mesh(new THREE.SphereGeometry(0.064, 20, 16), darkGoldMat);
    topBoss.position.set(side * 0.74, 1.93, 0);
    const botBoss = new THREE.Mesh(new THREE.SphereGeometry(0.058, 20, 16), darkGoldMat);
    botBoss.position.set(side * 0.52, 1.15, 0);

    cupGroup.add(handle, rib, topBoss, botBoss);
  });

  return cupGroup;
}

function fit(renderer, camera, canvas, tanHalfFov) {
  const width = canvas.clientWidth || 1;
  const height = canvas.clientHeight || 1;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(ratio);
  renderer.setSize(width, height, false);
  const aspect = width / height;
  camera.aspect = aspect;

  // Frame the entire unified shrine (sculpted cup + marble plinth + 4 medals + mahogany shelf) with zero clipping!
  const halfW = 2.28;
  const halfH = 1.78;
  const zH = halfH / tanHalfFov;
  const zW = halfW / (tanHalfFov * Math.max(0.55, aspect));
  const camZ = Math.max(zH, zW) * 1.03;

  camera.position.set(0, 0.52, camZ);
  camera.lookAt(0, 0.08, 0);
  camera.updateProjectionMatrix();
}

function dispose(live) {
  if (!live) return;
  cancelAnimationFrame(live.frame);
  if (live.onVis) document.removeEventListener("visibilitychange", live.onVis);
  live.cleanup?.();
  live.watch?.disconnect();
  live.scene.traverse((obj) => {
    obj.geometry?.dispose?.();
    const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
    for (const mat of mats) {
      mat.map?.dispose?.();
      mat.bumpMap?.dispose?.();
      mat.dispose?.();
    }
  });
  live.scene.environment?.dispose?.();
  live.renderer.dispose();
}

export function stopTokens() {
  dispose(hall);
  hall = null;
}

export function mountTokens(canvas) {
  stopTokens();
  const fallback = canvas?.parentElement?.querySelector(".token-fallback");
  if (!canvas || !canWebGL()) {
    if (canvas) canvas.hidden = true;
    if (fallback) fallback.hidden = false;
    return;
  }
  canvas.hidden = false;
  if (fallback) fallback.hidden = true;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  applyGalleryStudio(renderer, scene);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));

  // Museum Gallery Lighting Rig
  scene.add(new THREE.AmbientLight(0xfff4df, 0.30));
  const key = new THREE.DirectionalLight(0xfff3d0, 3.4);
  key.position.set(-2.6, 5.2, 4.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x98c4eb, 1.65);
  rim.position.set(4.2, 2.4, -2.6);
  scene.add(rim);
  const lantern = new THREE.PointLight(0xe6b843, 5.0, 12);
  lantern.position.set(0.6, 2.2, 3.2);
  scene.add(lantern);
  const warmFloor = new THREE.PointLight(0xc48b28, 2.2, 9);
  warmFloor.position.set(0, -1.6, 2.4);
  scene.add(warmFloor);

  const goldBump = brushedGoldTextures();
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4d47c,
    metalness: 1.0,
    roughness: 0.18,
    bumpMap: goldBump,
    bumpScale: 0.008,
    clearcoat: 0.9,
    clearcoatRoughness: 0.09,
    envMapIntensity: 1.65
  });
  const burnishedMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8e2a0,
    metalness: 1.0,
    roughness: 0.13,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.75
  });
  const darkGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xc69632,
    metalness: 0.96,
    roughness: 0.25,
    clearcoat: 0.65,
    envMapIntensity: 1.35
  });
  const marbleMat = new THREE.MeshPhysicalMaterial({
    map: marbleTexture(),
    color: 0xffffff,
    metalness: 0.06,
    roughness: 0.22,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.15
  });
  const plaqueMat = new THREE.MeshPhysicalMaterial({
    map: plaqueTexture(),
    metalness: 0.85,
    roughness: 0.22,
    clearcoat: 0.65
  });

  // 1. Centerpiece Sculpted 2026 Championship Cup (rock-steady on its plinth, ZERO bobbing!)
  const cup = buildSculptedCup(goldMat, burnishedMat, darkGoldMat, marbleMat, plaqueMat);
  cup.position.set(0, -0.14, -0.15);
  scene.add(cup);

  // 2. Stepped Carved Mahogany Gallery Shelf with Inlaid Brass Trim Strip
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTexture(),
    color: 0x7c5338,
    roughness: 0.78,
    metalness: 0.04
  });
  const upperAltar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.12, 1.55), woodMat);
  upperAltar.position.set(0, -0.66, -0.15);
  const altarBrass = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.024, 1.58), darkGoldMat);
  altarBrass.position.set(0, -0.60, -0.15);

  const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.16, 1.2), woodMat);
  lowerShelf.position.set(0, -1.68, 0.55);
  const shelfBrass = new THREE.Mesh(new THREE.BoxGeometry(4.68, 0.026, 1.22), darkGoldMat);
  shelfBrass.position.set(0, -1.60, 0.55);
  scene.add(upperAltar, altarBrass, lowerShelf, shelfBrass);

  // 3. The Four Real Enamel Crest Medals on the Lower Gallery Ledge (Exact proven orientation!)
  const medalGold = new THREE.MeshPhysicalMaterial({
    color: 0xf3d98a,
    metalness: 1,
    roughness: 0.15,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.5
  });

  const coins = HOUSES.map((house, index) => {
    const group = new THREE.Group();
    const faceMat = new THREE.MeshPhysicalMaterial({
      map: crestTexture(house.crest),
      color: 0xffffff,
      metalness: 0.04,
      roughness: 0.42,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18
    });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.085, 72), medalGold);
    const enamel = new THREE.Mesh(new THREE.CircleGeometry(0.325, 64), faceMat);
    // Circle faces +Z. -PI/2 lays it cleanly on the drum's +Y cap.
    enamel.rotation.x = -Math.PI / 2;
    enamel.position.y = 0.052;
    const reed = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.02, 12, 64), medalGold);
    reed.rotation.x = Math.PI / 2;
    group.add(drum, enamel, reed);
    // Positive X tips the +Y enamel face cleanly toward the camera on +Z.
    group.rotation.x = 0.72;
    group.position.set((index - 1.5) * 1.04, -1.16, 0.62);
    scene.add(group);
    return group;
  });

  // Interactive smooth 120Hz drag-to-turn with weighted flick-spin inertia on the sculpted gold cup
  let dragging = false;
  let lastX = 0;
  let lastDragTime = 0;
  let userYaw = 0;
  let targetYaw = 0;
  let spinVel = 0;
  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastDragTime = performance.now();
    spinVel = 0;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!dragging) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    const moveDt = Math.max(0.004, (now - lastDragTime) * 0.001);
    lastX = e.clientX;
    lastDragTime = now;
    const deltaYaw = dx * 0.011;
    targetYaw += deltaYaw;
    spinVel = Math.max(-7, Math.min(7, deltaYaw / moveDt));
  };
  const onUp = () => {
    dragging = false;
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove, { passive: true });
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const watch = new ResizeObserver(() => fit(renderer, camera, canvas, tanHalfFov));
  watch.observe(canvas);
  fit(renderer, camera, canvas, tanHalfFov);

  let lastNow = 0;
  let elapsed = 0;
  let paused = document.hidden;
  const tick = (now) => {
    if (!hall || paused) return;
    hall.frame = requestAnimationFrame(tick);
    const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001)) : 0.00833;
    lastNow = now;
    elapsed += dt;
    const t = elapsed;

    if (!dragging && Math.abs(spinVel) > 0.005) {
      targetYaw += spinVel * dt;
      spinVel *= Math.exp(-3.4 * dt);
    }
    userYaw += (targetYaw - userYaw) * (1 - Math.exp(-12 * dt));
    const idleTurn = reduce ? 0 : Math.sin(t * 0.28) * 0.20;
    // Steady vertical axis turn only — ZERO bobbing!
    cup.rotation.y = userYaw + idleTurn;

    if (!reduce) {
      coins.forEach((coin, index) => {
        coin.rotation.y = Math.sin(t * 0.45 + index) * 0.24;
      });
    }
    renderer.render(scene, camera);
  };

  const onVis = () => {
    paused = document.hidden;
    if (!paused && hall) {
      lastNow = 0;
      hall.frame = requestAnimationFrame(tick);
    } else if (hall) {
      cancelAnimationFrame(hall.frame);
    }
  };
  document.addEventListener("visibilitychange", onVis);

  hall = {
    renderer,
    scene,
    frame: 0,
    watch,
    onVis,
    cleanup() {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    }
  };
  if (!paused) hall.frame = requestAnimationFrame(tick);
}

export function stopPack() {
  stopBetsTable();
}
