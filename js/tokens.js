import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const COLOURS = [0xe2b43a, 0x3d7ec4, 0xd4534c, 0x1f9a90];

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
  const geo = new THREE.BoxGeometry(14, 14, 14);
  const mats = [0xf6e2b0, 0x9ec4ea, 0xf6e2b0, 0x24180f, 0xfff8ea, 0xd0893a].map((color) => (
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
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function dispose(live) {
  if (!live) return;
  cancelAnimationFrame(live.frame);
  live.watch?.disconnect();
  live.scene.traverse((obj) => {
    obj.geometry?.dispose?.();
    const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
    for (const mat of mats) {
      mat.map?.dispose?.();
      mat.dispose?.();
    }
  });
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  applyRoom(renderer, scene);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
  camera.position.set(0, 2.15, 5.4);
  camera.lookAt(0, 0.05, 0);
  scene.add(new THREE.AmbientLight(0xfff4e0, 0.42));
  const key = new THREE.DirectionalLight(0xfff6df, 2.6);
  key.position.set(-2.4, 3.6, 2.8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xb7d7ff, 0.9);
  rim.position.set(3.2, 1.4, -2.2);
  scene.add(rim);

  const coins = COLOURS.map((color, index) => {
    const group = new THREE.Group();
    const metal = new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.72,
      roughness: 0.32,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
      emissive: color,
      emissiveIntensity: 0.22
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.07, 64), metal);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.028, 12, 64),
      new THREE.MeshPhysicalMaterial({ color: 0xf7f1df, metalness: 1, roughness: 0.14 })
    );
    // Cylinder cap faces +Y. Negative X rotation tips that cap toward the camera on +Z.
    // Cylinder cap faces +Y. -PI/2 turns that cap toward the camera on +Z.
    // The torus already faces +Z, so it only takes the extra tilt.
    body.rotation.x = -Math.PI / 2 + 0.42;
    ring.rotation.x = 0.42;
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 32),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.72;
    group.add(body, ring, shadow);
    group.position.set((index - 1.5) * 1.15, 0.42, 0);
    scene.add(group);
    return group;
  });

  const wood = new THREE.Mesh(
    new THREE.BoxGeometry(7.4, 0.14, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x1c130e, roughness: 0.74, metalness: 0.06 })
  );
  wood.position.y = -0.42;
  scene.add(wood);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  const watch = new ResizeObserver(() => fit(renderer, camera, canvas));
  watch.observe(canvas);
  fit(renderer, camera, canvas);
  const tick = () => {
    hall.frame = requestAnimationFrame(tick);
    if (!reduce) {
      const t = clock.getElapsedTime();
      coins.forEach((coin, index) => {
        coin.rotation.y = Math.sin(t * 0.32 + index * 0.6) * 0.22;
      });
    }
    renderer.render(scene, camera);
  };
  hall = { renderer, scene, frame: 0, watch };
  tick();
}

export function stopPack() {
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  applyRoom(renderer, scene);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0, 0.2, 4.4);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xfff6e8, 0.5));
  const key = new THREE.DirectionalLight(0xfff1cf, 2.4);
  key.position.set(-1.6, 2.4, 2.2);
  scene.add(key);
  const foil = new THREE.MeshPhysicalMaterial({
    color: 0xf4e2b0,
    metalness: 0.92,
    roughness: 0.24,
    clearcoat: 0.7,
    clearcoatRoughness: 0.2
  });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.86, 0.2), foil);
  top.position.y = 0.43;
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.86, 0.2), foil);
  bottom.position.y = -0.43;
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.08, 0.22),
    new THREE.MeshPhysicalMaterial({ color: 0x1f9a90, metalness: 0.7, roughness: 0.3 })
  );
  const packGroup = new THREE.Group();
  packGroup.add(top, bottom, stripe);
  scene.add(packGroup);
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.48),
    new THREE.MeshPhysicalMaterial({ color: 0xf7f1df, metalness: 0.15, roughness: 0.42, side: THREE.DoubleSide })
  );
  card.position.set(0, -0.2, -0.05);
  card.scale.setScalar(0.2);
  card.visible = false;
  scene.add(card);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  let opening = null;
  const watch = new ResizeObserver(() => fit(renderer, camera, canvas));
  watch.observe(canvas);
  fit(renderer, camera, canvas);
  const tick = () => {
    pack.frame = requestAnimationFrame(tick);
    const t = clock.getElapsedTime();
    if (!opening && !reduce) packGroup.rotation.y = Math.sin(t * 0.7) * 0.18;
    if (opening) {
      const p = reduce ? 1 : Math.min(1, (performance.now() - opening.started) / 900);
      const ease = 1 - Math.pow(1 - p, 3);
      top.position.y = 0.43 + ease * 0.72;
      top.rotation.x = -ease * 1.15;
      bottom.position.y = -0.43 - ease * 0.15;
      stripe.visible = ease < 0.35;
      card.visible = true;
      card.scale.setScalar(0.15 + ease * 0.62);
      card.position.y = -0.05 + ease * 0.08;
      card.position.z = 0.15 + ease * 0.45;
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
    open(color, label, finish) {
      const paint = document.createElement("canvas");
      paint.width = 512;
      paint.height = 720;
      const ctx = paint.getContext("2d");
      ctx.fillStyle = "#f7f1df";
      ctx.fillRect(0, 0, 512, 720);
      ctx.fillStyle = `#${Number(color).toString(16).padStart(6, "0")}`;
      ctx.fillRect(0, 0, 512, 28);
      ctx.fillRect(0, 692, 512, 28);
      ctx.fillStyle = "#1a1404";
      ctx.textAlign = "center";
      ctx.font = "600 64px Fraunces, Georgia, serif";
      const lines = String(label || "").split("\\n");
      lines.forEach((line, index) => ctx.fillText(line, 256, 340 + index * 78));
      const map = new THREE.CanvasTexture(paint);
      map.colorSpace = THREE.SRGBColorSpace;
      card.material.map = map;
      card.material.color.set(0xffffff);
      card.material.needsUpdate = true;
      opening = { started: performance.now(), color, finish, done: reduce };
      if (reduce) finish?.();
    },
    reset() {
      opening = null;
      top.position.y = 0.43;
      top.rotation.x = 0;
      bottom.position.y = -0.43;
      stripe.visible = true;
      card.visible = false;
      card.scale.setScalar(0.2);
      packGroup.rotation.set(0, 0, 0);
    }
  };
  tick();
  return pack;
}
