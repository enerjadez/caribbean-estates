import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { stopBetsTable } from "./cards.js?v=1";

const HOUSES = [
  { color: 0xe2b43a, crest: "assets/jamaica.jpg" },
  { color: 0x3d7ec4, crest: "assets/barbados.jpg" },
  { color: 0xd4534c, crest: "assets/trinidad.jpg" },
  { color: 0x1f9a90, crest: "assets/bahamas.jpg" }
];

let hall = null;
let pack = null;

function canWebGL() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    return false;
  }
}

function applyRoom(renderer, scene) {
  const room = new THREE.Scene();
  const geo = new THREE.BoxGeometry(16, 16, 16);
  const mats = [0xf6e2b0, 0x9ec4ea, 0xf6e2b0, 0x1a100c, 0xfff8ea, 0xd0893a].map((color) => (
    new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  ));
  room.add(new THREE.Mesh(geo, mats));
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  geo.dispose();
  mats.forEach((mat) => mat.dispose());
}

function fit(renderer, camera, canvas) {
  const width = canvas.clientWidth || 1;
  const height = canvas.clientHeight || 1;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(ratio);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function dispose(live) {
  if (!live) return;
  cancelAnimationFrame(live.frame);
  if (live.onVis) document.removeEventListener("visibilitychange", live.onVis);
  live.watch?.disconnect();
  live.scene.traverse((obj) => {
    obj.geometry?.dispose?.();
    const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
    for (const mat of mats) {
      mat.map?.dispose?.();
      mat.dispose?.();
    }
  });
  live.scene.environment?.dispose?.();
  live.renderer.dispose();
}

function whenType(run) {
  const fonts = document.fonts;
  if (!fonts?.load) {
    run();
    return;
  }
  fonts.load("650 72px Fraunces").then(run).catch(run);
}

function cover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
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
  ctx.fillStyle = "#2a1810";
  ctx.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 90; i += 1) {
    const y = (i / 90) * 256;
    ctx.strokeStyle = i % 4 === 0 ? "rgba(120, 74, 40, 0.35)" : "rgba(18, 10, 6, 0.28)";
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

function packTexture() {
  const paint = document.createElement("canvas");
  paint.width = 640;
  paint.height = 900;
  const ctx = paint.getContext("2d");
  const draw = () => {
    ctx.fillStyle = "#10281c";
    ctx.fillRect(0, 0, 640, 900);
    const bands = ["#e2b43a", "#3d7ec4", "#d4534c", "#1f9a90"];
    bands.forEach((color, index) => {
      ctx.fillStyle = color;
      ctx.fillRect(46, 78 + index * 16, 548, 8);
      ctx.fillRect(46, 760 - index * 16, 548, 8);
    });
    ctx.strokeStyle = "#f3d98a";
    ctx.lineWidth = 10;
    ctx.strokeRect(36, 36, 568, 828);
    ctx.fillStyle = "#f7f1df";
    ctx.textAlign = "center";
    ctx.font = "650 92px Fraunces, Georgia, serif";
    ctx.fillText("The", 320, 390);
    ctx.fillText("table", 320, 490);
    ctx.font = "600 28px Outfit, sans-serif";
    ctx.fillStyle = "#e2b43a";
    ctx.fillText("Port Edward", 320, 560);
    texture.needsUpdate = true;
  };
  const texture = new THREE.CanvasTexture(paint);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  whenType(draw);
  draw();
  return texture;
}

function paintCard(color, rarity, name, crestUrl) {
  const paint = document.createElement("canvas");
  paint.width = 640;
  paint.height = 900;
  const ctx = paint.getContext("2d");
  const hex = `#${Number(color).toString(16).padStart(6, "0")}`;
  const texture = new THREE.CanvasTexture(paint);
  texture.colorSpace = THREE.SRGBColorSpace;
  const letter = () => {
    ctx.fillStyle = "#1a1404";
    ctx.textAlign = "center";
    ctx.font = "650 78px Fraunces, Georgia, serif";
    ctx.fillText(name, 320, 760);
    ctx.font = "600 28px Outfit, sans-serif";
    ctx.fillStyle = hex;
    ctx.fillText(rarity, 320, 820);
    texture.needsUpdate = true;
  };
  ctx.fillStyle = "#f4ead2";
  ctx.fillRect(0, 0, 640, 900);
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 640, 22);
  ctx.fillRect(0, 878, 640, 22);
  letter();
  if (crestUrl) {
    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(28, 48, 584, 620);
      ctx.clip();
      cover(ctx, img, 28, 48, 584, 620);
      ctx.restore();
      const fade = ctx.createLinearGradient(0, 560, 0, 700);
      fade.addColorStop(0, "rgba(244, 234, 210, 0)");
      fade.addColorStop(1, "#f4ead2");
      ctx.fillStyle = fade;
      ctx.fillRect(28, 560, 584, 150);
      letter();
    };
    img.src = crestUrl;
  }
  return texture;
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  applyRoom(renderer, scene);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
  camera.position.set(0, 0.7, 7.15);
  camera.lookAt(0, -0.08, 0);
  scene.add(new THREE.AmbientLight(0xfff4e0, 0.28));
  const key = new THREE.DirectionalLight(0xfff6df, 3.1);
  key.position.set(-2.2, 4.2, 3.1);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9ec4ea, 1.35);
  rim.position.set(3.4, 1.6, -1.4);
  scene.add(rim);
  const warm = new THREE.PointLight(0xe2b43a, 4, 8);
  warm.position.set(0, 1.2, 2.2);
  scene.add(warm);

  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xf3d98a,
    metalness: 1,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.4
  });
  const coins = HOUSES.map((house, index) => {
    const group = new THREE.Group();
    const faceMat = new THREE.MeshPhysicalMaterial({
      map: crestTexture(house.crest),
      color: 0xffffff,
      metalness: 0.04,
      roughness: 0.45,
      clearcoat: 0.7,
      clearcoatRoughness: 0.2
    });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.09, 80), gold);
    const enamel = new THREE.Mesh(new THREE.CircleGeometry(0.36, 64), faceMat);
    // Circle faces +Z. -PI/2 lays it on the drum's +Y cap.
    enamel.rotation.x = -Math.PI / 2;
    enamel.position.y = 0.058;
    const reed = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 12, 72), gold);
    reed.rotation.x = Math.PI / 2;
    group.add(drum, enamel, reed);
    // Positive X tips the +Y face toward the camera on +Z.
    group.rotation.x = 0.72;
    group.position.set((index - 1.5) * 1.08, 0.02, 0);
    scene.add(group);
    return group;
  });

  const wood = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.16, 0.85),
    new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0x8a6244, roughness: 0.86, metalness: 0 })
  );
  wood.position.y = -0.62;
  scene.add(wood);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  const watch = new ResizeObserver(() => fit(renderer, camera, canvas));
  watch.observe(canvas);
  fit(renderer, camera, canvas);
  let paused = document.hidden;
  const tick = () => {
    if (!hall || paused) return;
    hall.frame = requestAnimationFrame(tick);
    if (!reduce) {
      const t = clock.getElapsedTime();
      coins.forEach((coin, index) => {
        coin.rotation.y = Math.sin(t * 0.45 + index) * 0.28;
      });
    }
    renderer.render(scene, camera);
  };
  const onVis = () => {
    paused = document.hidden;
    if (!paused && hall) {
      clock.getDelta();
      hall.frame = requestAnimationFrame(tick);
    } else if (hall) {
      cancelAnimationFrame(hall.frame);
    }
  };
  document.addEventListener("visibilitychange", onVis);
  hall = { renderer, scene, frame: 0, watch, onVis };
  if (!paused) tick();
}

export function stopPack() {
  stopBetsTable();
  dispose(pack);
  pack = null;
}

export function mountPack(canvas) {
  stopPack();
  if (!canvas || !canWebGL()) {
    if (canvas) canvas.hidden = true;
    return null;
  }
  canvas.hidden = false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  applyRoom(renderer, scene);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0.15, 3.35);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xfff6e8, 0.34));
  const key = new THREE.DirectionalLight(0xfff1cf, 2.8);
  key.position.set(-1.4, 2.8, 2.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9ec4ea, 1.1);
  rim.position.set(2.4, 0.6, -1.6);
  scene.add(rim);

  const edge = new THREE.MeshPhysicalMaterial({
    color: 0xf3d98a,
    metalness: 1,
    roughness: 0.2,
    clearcoat: 0.8,
    envMapIntensity: 1.3
  });
  const printed = new THREE.MeshPhysicalMaterial({
    map: packTexture(),
    color: 0xffffff,
    metalness: 0.42,
    roughness: 0.32,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1
  });
  const packet = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.02, 0.26), [edge, edge, edge, edge, printed, printed]);
  const seal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.04, 32),
    new THREE.MeshPhysicalMaterial({ color: 0xe2b43a, metalness: 1, roughness: 0.18 })
  );
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0, -0.62, 0.15);
  const packGroup = new THREE.Group();
  packGroup.add(packet, seal);
  scene.add(packGroup);

  const cardMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.12,
    roughness: 0.4,
    clearcoat: 0.4,
    side: THREE.DoubleSide
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.72), cardMat);
  card.position.set(0, -0.05, -0.2);
  card.scale.setScalar(0.2);
  card.visible = false;
  scene.add(card);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  let opening = null;
  const home = { y: 0, rot: 0 };
  const watch = new ResizeObserver(() => fit(renderer, camera, canvas));
  watch.observe(canvas);
  fit(renderer, camera, canvas);
  const tick = () => {
    pack.frame = requestAnimationFrame(tick);
    const t = clock.getElapsedTime();
    if (!opening && !reduce) {
      packGroup.rotation.y = Math.sin(t * 0.55) * 0.42;
      packGroup.rotation.x = Math.sin(t * 0.35) * 0.06;
    }
    if (opening) {
      const p = reduce ? 1 : Math.min(1, (performance.now() - opening.started) / 1100);
      const ease = 1 - Math.pow(1 - p, 3);
      packGroup.rotation.y = (1 - ease) * home.rot;
      packGroup.rotation.x = -ease * 0.95;
      packGroup.position.z = -ease * 0.55;
      packGroup.position.y = ease * 0.15;
      card.visible = true;
      card.scale.setScalar(0.2 + ease * 0.8);
      card.position.z = -0.15 + ease * 0.85;
      card.position.y = -0.05 + ease * 0.08;
      if (p >= 1 && !opening.done) {
        opening.done = true;
        opening.finish?.();
      }
    }
    renderer.render(scene, camera);
  };
  pack = {
    renderer,
    scene,
    frame: 0,
    watch,
    open(color, label, crestOrFinish, maybeFinish) {
      const crest = typeof crestOrFinish === "string" ? crestOrFinish : "";
      const finish = typeof crestOrFinish === "function" ? crestOrFinish : maybeFinish;
      const lines = String(label || "").split("\n");
      const rarity = lines[0] || "";
      const name = lines[1] || lines[0] || "";
      if (card.material.map) card.material.map.dispose();
      card.material.map = paintCard(color, rarity, name, crest);
      card.material.needsUpdate = true;
      home.rot = packGroup.rotation.y;
      opening = { started: performance.now(), finish, done: reduce };
      if (reduce) finish?.();
    },
    reset() {
      opening = null;
      packGroup.position.set(0, 0, 0);
      packGroup.rotation.set(0, 0, 0);
      card.visible = false;
      card.scale.setScalar(0.2);
      card.position.set(0, -0.05, -0.2);
    }
  };
  tick();
  return pack;
}
