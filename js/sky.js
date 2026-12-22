import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const MAX_DPR = 1.5;
const RES_SCALE = 0.5;
const FRAME_MS = 1000 / 30;
const TINT_TAU = 0.5;
const NEUTRAL_LANTERN = "#f0b45c";
const NEUTRAL_WATER = "#6f9fb0";

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime;
  uniform vec3 uLantern;
  uniform vec3 uWater;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float hash1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  float starLayer(vec2 px, float cell, float density, float size, float t) {
    vec2 q = px / cell;
    vec2 id = floor(q);
    vec2 f = fract(q) - 0.5;
    float r = hash(id);
    if (r > density) return 0.0;
    vec2 off = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
    float d = length(f - off * 0.6);
    float twinkle = 0.72 + 0.22 * sin(t * (0.35 + hash(id + 1.3) * 1.1) + r * 40.0);
    return smoothstep(size, 0.0, d) * twinkle * (0.28 + 0.42 * hash(id + 9.2));
  }

  void main() {
    vec2 p = gl_FragCoord.xy / uRes;
    float aspect = uRes.x / uRes.y;
    vec2 c = vec2(p.x * aspect, p.y);
    float horizon = mix(0.19, 0.24, clamp(1.0 - aspect, 0.0, 1.0));
    float y = clamp((p.y - horizon) / (1.0 - horizon), 0.0, 1.0);

    vec3 zenith = vec3(0.010, 0.018, 0.045);
    vec3 midSky = vec3(0.028, 0.062, 0.098);
    vec3 dusk = vec3(0.19, 0.10, 0.12);
    vec3 col = mix(midSky, zenith, smoothstep(0.0, 0.85, y));
    col = mix(col, dusk, pow(1.0 - y, 7.0) * 0.42);
    col += uLantern * pow(1.0 - y, 12.0) * 0.03;

    vec2 moon = vec2(aspect * mix(0.72, 0.78, step(1.0, aspect)), horizon + 0.13);
    float md = length(c - moon);
    float mr = 0.032;

    float stars = starLayer(gl_FragCoord.xy, 7.0, 0.034, 0.18, uTime) * 0.38
                + starLayer(gl_FragCoord.xy + 37.0, 19.0, 0.038, 0.10, uTime * 0.55) * 0.62;
    stars *= smoothstep(0.02, 0.4, y) * smoothstep(mr * 1.6, mr * 5.0, md);
    col += vec3(0.86, 0.90, 1.0) * stars;

    vec3 moonCol = vec3(1.0, 0.93, 0.78);
    float disc = smoothstep(mr, mr - 0.0035, md);
    float mare = vnoise((c - moon) * 70.0) * 0.18 + vnoise((c - moon) * 22.0) * 0.12;
    col = mix(col, moonCol * (0.92 - mare), disc);
    col += moonCol * (exp(-md * 18.0) * 0.11 + exp(-md * 58.0) * 0.16) * (1.0 - disc);

    if (p.y < horizon) {
      float t = (horizon - p.y) / horizon;
      vec3 sea = mix(vec3(0.020, 0.055, 0.065), vec3(0.004, 0.016, 0.020), pow(t, 0.7));
      sea = mix(sea, uWater * 0.3, 0.22 * (1.0 - t * 0.7));
      float z = 1.0 / (horizon - p.y + 0.012);
      vec2 wp = vec2((c.x - moon.x) * z * 0.55, z * 0.8 + uTime * 0.18);
      float w = vnoise(wp * vec2(3.0, 1.0)) * 0.6 + vnoise(wp * vec2(7.0, 2.3) - uTime * 0.12) * 0.4;
      float glint = smoothstep(0.64, 0.94, w);
      float column = exp(-pow((c.x - moon.x) / (0.035 + t * 0.22), 2.0));
      sea += moonCol * glint * column * 0.32;
      sea += mix(uWater, moonCol, 0.25) * glint * 0.06 * (1.0 - t * 0.6);
      sea += dusk * 0.25 * pow(1.0 - t, 10.0);
      col = mix(col, sea, smoothstep(0.0, 0.004, horizon - p.y));
    }

    vec3 lanternCol = mix(uLantern, vec3(1.0, 0.72, 0.38), 0.3);
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float speed = 0.0035 + hash1(fi + 3.0) * 0.005;
      float ly = mix(horizon - 0.06, 1.08, fract(hash1(fi + 7.0) + uTime * speed));
      float lx = hash1(fi) * aspect + sin(uTime * 0.12 + fi * 1.7) * 0.016;
      float r = 0.014 + hash1(fi + 11.0) * 0.018;
      float d = length(c - vec2(lx, ly));
      float body = smoothstep(r, r * 0.55, d);
      float rim = smoothstep(r, r * 0.85, d) - smoothstep(r * 0.85, r * 0.7, d);
      float fade = smoothstep(1.08, 0.78, ly) * smoothstep(horizon - 0.06, horizon + 0.08, ly);
      col += lanternCol * (body * 0.055 + rim * 0.028 + exp(-d * 34.0) * 0.016) * fade;
    }

    for (int i = 0; i < 6; i++) {
      float fi = float(i) + 20.0;
      vec2 home = vec2(hash1(fi) * aspect, horizon + 0.04 + hash1(fi + 5.0) * 0.34);
      vec2 drift = vec2(sin(uTime * (0.11 + hash1(fi + 2.0) * 0.1) + fi), cos(uTime * (0.09 + hash1(fi + 4.0) * 0.1) + fi * 1.3)) * 0.022;
      float d = length(c - home - drift);
      float flicker = 0.42 + 0.28 * pow(0.5 + 0.5 * sin(uTime * (0.45 + hash1(fi + 8.0) * 0.55) + fi * 3.1), 2.0);
      col += lanternCol * (smoothstep(0.0032, 0.0, d) * 0.28 + exp(-d * 160.0) * 0.10) * flicker;
    }

    col *= 1.0 - 0.34 * pow(length(p - vec2(0.5, 0.55)), 2.0);
    col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
    gl_FragColor = vec4(col, 1.0);
  }
`;

let sky = null;

function hexToVec(hex) {
  const color = new THREE.Color(hex);
  return new THREE.Vector3(color.r, color.g, color.b);
}

export function mountSky() {
  if (sky) return true;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches) return false;
  const canvas = document.createElement("canvas");
  canvas.className = "sky-gl";
  canvas.setAttribute("aria-hidden", "true");
  const attributes = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "low-power" };
  let renderer;
  try {
    const context = canvas.getContext("webgl2", attributes);
    if (!context) return false;
    renderer = new THREE.WebGLRenderer({ canvas, context, ...attributes });
  } catch {
    return false;
  }
  const uniforms = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: Math.random() * 100 },
    uLantern: { value: hexToVec(NEUTRAL_LANTERN) },
    uWater: { value: hexToVec(NEUTRAL_WATER) }
  };
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);

  const target = { lantern: hexToVec(NEUTRAL_LANTERN), water: hexToVec(NEUTRAL_WATER) };
  let raf = 0;
  let last = 0;
  let covered = false;

  const resize = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR) * RES_SCALE);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.getDrawingBufferSize(uniforms.uRes.value);
  };

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    if (last && gap < FRAME_MS) return;
    const dt = last ? Math.min(gap / 1000, 0.1) : 0;
    last = now;
    uniforms.uTime.value += dt;
    const k = 1 - Math.exp(-dt / TINT_TAU);
    uniforms.uLantern.value.lerp(target.lantern, k);
    uniforms.uWater.value.lerp(target.water, k);
    renderer.render(scene, camera);
  };

  const running = () => !document.hidden && !covered;
  const sync = () => {
    if (running() && !raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!running() && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const teardown = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", sync);
    motion.removeEventListener("change", onMotion);
    material.dispose();
    quad.geometry.dispose();
    renderer.dispose();
    canvas.remove();
    document.documentElement.classList.remove("has-sky");
    sky = null;
  };
  const onMotion = () => { if (motion.matches) teardown(); };

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    teardown();
  });
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", onMotion);

  resize();
  document.body.prepend(canvas);
  document.documentElement.classList.add("has-sky");
  sky = {
    lead(hex) {
      target.lantern.copy(hexToVec(hex || NEUTRAL_LANTERN));
      target.water.copy(hexToVec(hex || NEUTRAL_WATER));
    },
    cover(value) {
      covered = value;
      sync();
    }
  };
  sync();
  return true;
}

export function setSkyLead(hex) {
  sky?.lead(hex);
}

export function setSkyCovered(value) {
  sky?.cover(Boolean(value));
}
