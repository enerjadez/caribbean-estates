import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const HEROES = {
  jamaica: { title: "Hummingbird", line: "Gold over the palms." },
  barbados: { title: "Flying fish", line: "Blue off the wave." },
  trinidad: { title: "Scarlet ibis", line: "Red in the shallows." },
  bahamas: { title: "Conch", line: "Teal on still water." }
};

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let stage = null;
let stagePaused = false;
let gift = null;

function canWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function makeRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  return renderer;
}

function sizeTo(renderer, camera) {
  const canvas = renderer.domElement;
  const width = canvas.clientWidth || 1;
  const height = canvas.clientHeight || 1;
  renderer.setSize(width, height, false);
  if (camera) {
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
}

function circleTexture(image) {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(image, 0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function discTexture(inner, outer) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const glow = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  glow.addColorStop(0, inner);
  glow.addColorStop(1, outer);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function beamTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const fade = ctx.createLinearGradient(32, 0, 32, 512);
  fade.addColorStop(0, "rgba(255,255,255,0)");
  fade.addColorStop(0.42, "rgba(255,255,255,0.9)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(22, 0, 20, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function burstVelocity(id, index, count) {
  const theta = (index / count) * Math.PI * 2 + Math.random() * 0.5;
  if (id === "barbados") {
    return [Math.cos(theta) * (1.4 + Math.random() * 2.4), 0.15 + Math.random() * 1.8, Math.sin(theta) * 0.45];
  }
  if (id === "trinidad") {
    return [(Math.random() - 0.4) * 1.6, 0.2 + Math.random() * 1.15, (Math.random() - 0.5) * 0.7];
  }
  if (id === "bahamas") {
    return [(Math.random() - 0.5) * 0.55, 0.55 + Math.random() * 1.9, (Math.random() - 0.5) * 0.55];
  }
  const speed = 0.55 + Math.random() * 2.1;
  return [Math.cos(theta) * speed * 0.5, 0.9 + Math.random() * 2.5, Math.sin(theta) * speed * 0.5];
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

export function heroOf(team) {
  return HEROES[team.id] || { title: team.name, line: "" };
}

export function mountStage(canvas) {
  stopStage();
  if (!canvas || !canWebGL() || reduceMotion()) return;
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
  camera.position.z = 6;
  const count = 160;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 9;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 6;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 3;
    speeds[i] = 0.08 + Math.random() * 0.22;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const gold = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0xe2b43a,
    size: 0.09,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  const tealGeo = geometry.clone();
  const tealPos = tealGeo.attributes.position.array;
  for (let i = 0; i < count; i += 1) tealPos[i * 3] += 0.4;
  const teal = new THREE.Points(tealGeo, gold.material.clone());
  teal.material.color.set(0x1f9a90);
  teal.material.opacity = 0.45;
  scene.add(gold, teal);
  let frame = 0;
  let lastNow = 0;
  let stopped = false;
  const loop = (now) => {
    if (stopped) return;
    frame = requestAnimationFrame(loop);
    if (stagePaused || document.hidden) {
      lastNow = now;
      return;
    }
    const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001)) : 0.016;
    lastNow = now;
    const t = now * 0.001;
    const pos = geometry.attributes.position.array;
    const alt = tealGeo.attributes.position.array;
    for (let i = 0; i < count; i += 1) {
      pos[i * 3 + 1] += speeds[i] * dt;
      alt[i * 3 + 1] += speeds[i] * dt * 0.75;
      if (pos[i * 3 + 1] > 3.2) pos[i * 3 + 1] = -3.2;
      if (alt[i * 3 + 1] > 3.2) alt[i * 3 + 1] = -3.2;
    }
    geometry.attributes.position.needsUpdate = true;
    tealGeo.attributes.position.needsUpdate = true;
    camera.position.x = Math.sin(t * 0.15) * 0.18;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  };
  const onResize = () => sizeTo(renderer, camera);
  onResize();
  window.addEventListener("resize", onResize);
  frame = requestAnimationFrame(loop);
  stage = {
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      geometry.dispose();
      tealGeo.dispose();
      gold.material.dispose();
      teal.material.dispose();
      renderer.dispose();
    }
  };
}

export function stopStage() {
  stage?.stop();
  stage = null;
}

export function toggleStage() {
  stagePaused = !stagePaused;
  return stagePaused;
}

export function stageIsPaused() {
  return stagePaused;
}

export async function playGift(team, canvas, sparksOnly = false) {
  stopGift();
  if (!canvas || !canWebGL() || reduceMotion()) return false;
  const token = {};
  gift = { token, stop() {} };
  let image;
  try {
    image = await loadImage(team.crest);
  } catch {
    if (gift?.token === token) gift = null;
    return false;
  }
  if (gift?.token !== token) return false;
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 30);
  camera.position.z = 5;
  const fit = () => {
    const aspect = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
    const want = aspect < 1 ? 0.58 : 0.7;
    const visible = 2.4 / want;
    camera.fov = (2 * Math.atan(visible / 10) * 180) / Math.PI;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
  };
  fit();
  const crest = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: circleTexture(image), transparent: true })
  );
  crest.position.y = 0.28;
  crest.visible = !sparksOnly;
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({
      map: discTexture(team.colour, "rgba(0,0,0,0)"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.9
    })
  );
  glow.position.y = 0.28;
  glow.position.z = -0.05;
  const count = 640;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const goldPositions = new Float32Array(count * 3);
  const goldVelocities = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const burst = burstVelocity(team.id, i, count);
    velocities.set(burst, i * 3);
    goldVelocities[i * 3] = burst[0] * 0.45;
    goldVelocities[i * 3 + 1] = burst[1] * 0.35 + 0.2;
    goldVelocities[i * 3 + 2] = burst[2] * 0.45;
    positions[i * 3 + 1] = 0.28;
    goldPositions[i * 3 + 1] = 0.28;
  }
  const sparks = new THREE.BufferGeometry();
  sparks.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(sparks, new THREE.PointsMaterial({
    color: team.colour,
    size: 0.13,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  const goldSparks = new THREE.BufferGeometry();
  goldSparks.setAttribute("position", new THREE.BufferAttribute(goldPositions, 3));
  const goldPoints = new THREE.Points(goldSparks, new THREE.PointsMaterial({
    color: 0xf2d48a,
    size: 0.07,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  const ringMaterial = () => new THREE.MeshBasicMaterial({
    color: team.colour,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.76, 96), ringMaterial());
  const ringTwo = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.74, 96), ringMaterial());
  ring.position.y = 0.28;
  ringTwo.position.y = 0.28;
  const rayMaterial = new THREE.MeshBasicMaterial({
    map: beamTexture(),
    color: team.colour,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const rayGeometry = new THREE.PlaneGeometry(0.16, 3.4);
  const rays = [];
  for (let i = 0; i < 8; i += 1) {
    const ray = new THREE.Mesh(rayGeometry, rayMaterial);
    ray.position.y = 0.28;
    ray.rotation.z = (i / 8) * Math.PI;
    rays.push(ray);
  }
  scene.add(glow, ...rays, ring, ringTwo, goldPoints, points, crest);
  const started = performance.now();
  let lastNow = started;
  let frame = 0;
  let stopped = false;
  const stepCloud = (pos, vel, lift, dt) => {
    const scale60 = dt * 60;
    const drag = Math.pow(0.988, scale60);
    const dragY = Math.pow(0.99, scale60);
    for (let i = 0; i < count; i += 1) {
      const o = i * 3;
      vel[o] *= drag;
      vel[o + 1] = vel[o + 1] * dragY + lift * scale60;
      vel[o + 2] *= drag;
      pos[o] += vel[o] * dt;
      pos[o + 1] += vel[o + 1] * dt;
      pos[o + 2] += vel[o + 2] * dt;
      if (team.id === "jamaica") {
        const spin = 0.012 * scale60;
        const x = pos[o];
        const z = pos[o + 2];
        pos[o] = x - z * spin;
        pos[o + 2] = z + x * spin;
      } else if (team.id === "bahamas") {
        pos[o] += Math.sin(pos[o + 1] * 3 + i) * 0.004 * scale60;
      }
      const x = pos[o];
      const y = pos[o + 1] - 0.28;
      const z = pos[o + 2];
      const radius = Math.hypot(x, y, z);
      if (radius > 3.1) {
        vel[o] -= x * 0.012 * scale60;
        vel[o + 1] -= y * 0.012 * scale60;
        vel[o + 2] -= z * 0.012 * scale60;
      }
    }
  };
  const loop = (now) => {
    if (stopped) return;
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
    lastNow = now;
    const t = (now - started) / 1000;
    const k = Math.min(1, t / 1.05);
    const ease = 1 - (1 - k) ** 3;
    const arrived = t > 1.05;
    const breathe = arrived ? 1 + Math.sin(t * 1.25) * 0.02 : ease + Math.sin(ease * Math.PI) * 0.07;
    if (!sparksOnly) crest.scale.setScalar(arrived ? breathe : 0.05 + breathe * 0.95);
    crest.rotation.z = arrived ? Math.sin(t * 0.35) * 0.012 : (1 - ease) * 0.08;
    camera.position.z = 7.6 - ease * 2.55;
    glow.scale.setScalar(0.15 + ease * 1.25);
    glow.material.opacity = 0.35 + Math.sin(t * 1.4) * 0.08;
    const ringK = Math.min(1, t / 1.15);
    ring.scale.setScalar(0.15 + ringK * 2.8);
    ring.material.opacity = Math.max(0, 0.85 * (1 - t / 1.35));
    const ringK2 = Math.max(0, Math.min(1, (t - 0.28) / 1.2));
    ringTwo.scale.setScalar(0.15 + ringK2 * 3.6);
    ringTwo.material.opacity = Math.max(0, 0.55 * (1 - Math.max(0, t - 0.28) / 1.5));
    const rayBloom = Math.sin(Math.min(1, t / 1.5) * Math.PI);
    rayMaterial.opacity = rayBloom * 0.42 + (arrived ? 0.1 : 0);
    for (let i = 0; i < rays.length; i += 1) {
      rays[i].scale.set(1, 0.25 + Math.min(1, t / 0.95) * (1.15 + (i % 3) * 0.12), 1);
      rays[i].rotation.z += 0.09 * dt;
    }
    stepCloud(positions, velocities, team.id === "bahamas" ? 0.006 : 0.002, dt);
    stepCloud(goldPositions, goldVelocities, 0.003, dt);
    sparks.attributes.position.needsUpdate = true;
    goldSparks.attributes.position.needsUpdate = true;
    points.material.opacity = t < 1.6 ? 1 : 0.72;
    goldPoints.material.opacity = 0.8;
    renderer.render(scene, camera);
  };
  const onResize = () => fit();
  window.addEventListener("resize", onResize);
  gift = {
    token,
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      crest.geometry.dispose();
      crest.material.map?.dispose();
      crest.material.dispose();
      glow.geometry.dispose();
      glow.material.map?.dispose();
      glow.material.dispose();
      ring.geometry.dispose();
      ring.material.dispose();
      ringTwo.geometry.dispose();
      ringTwo.material.dispose();
      rayGeometry.dispose();
      rayMaterial.map?.dispose();
      rayMaterial.dispose();
      sparks.dispose();
      points.material.dispose();
      goldSparks.dispose();
      goldPoints.material.dispose();
      renderer.dispose();
    }
  };
  frame = requestAnimationFrame(loop);
  return true;
}

export function stopGift() {
  gift?.stop();
  gift = null;
}
