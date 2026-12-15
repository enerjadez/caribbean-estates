import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

let liveCurtain = null;

function canWebGL() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    return false;
  }
}

const CLOTH_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uIndex;
  uniform float uScrollVel;
  uniform float uHover;
  uniform vec2 uPointer;
  uniform float uPointerStrength;
  uniform float uReduced;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vCrest;
  varying float vPin;

  // Analytical 3D fabric surface displacement (pinned at top rod uv.y = 1.0).
  // Calm architectural drapery at rest — moves organically ONLY when swiped or touched!
  float clothHeight(vec2 uv) {
    float hang = 1.0 - uv.y;
    float pin = smoothstep(0.0, 0.24, hang);
    float lower = pow(hang, 1.35);

    // Still, tailored vertical curtain pleats (zero woozy idle ocean swaying!)
    float pleatFreq = mix(12.5, 9.2, hang);
    float pleat = sin(uv.x * pleatFreq + uIndex * 1.7 + sin(hang * 1.9) * 0.36) * 0.015
                + sin(uv.x * 21.0 - uIndex * 2.3) * 0.004;

    if (uReduced > 0.5) {
      return pleat * (0.55 + 0.45 * pin);
    }

    // Swipe / scroll momentum inertia wave (trailing silk curtain billow strictly when swiping!)
    float speed = clamp(abs(uScrollVel), 0.0, 1.8);
    float swipeWave = sin(uv.x * 5.8 - hang * 3.8 + uScrollVel * 1.55) * speed * 0.072 * lower
                    + cos(uv.x * 9.5 + hang * 2.4 - uScrollVel * 1.1) * speed * 0.022 * pin;

    // Gentle hover breath lifting hovered tapestry closer to gallery lantern
    float hoverLift = uHover * 0.018 * sin(uv.x * 3.14159) * pin;

    // Tactile finger / cursor silk depression & quiet radial ripple under touch/slide
    vec2 diff = uv - uPointer;
    float dist = length(diff);
    float touchDent = -exp(-dist * dist * 18.0) * 0.056 * uPointerStrength * pin;
    float touchRipple = sin(dist * 19.0 - uTime * 5.2) * exp(-dist * 5.8) * 0.018 * uPointerStrength * pin;

    return pleat * (0.55 + 0.45 * pin) + swipeWave + hoverLift + touchDent + touchRipple;
  }

  void main() {
    vUv = uv;
    float hang = 1.0 - uv.y;
    vPin = smoothstep(0.0, 0.24, hang);

    vec3 pos = position;

    // Horizontal silk hem drag lag during swipes
    float dragX = -clamp(uScrollVel, -1.8, 1.8) * 0.068 * pow(hang, 1.55) * (1.0 - uReduced);
    pos.x += dragX;

    float h0 = clothHeight(uv);
    float eps = 0.014;
    float hx = clothHeight(uv + vec2(eps, 0.0));
    float hy = clothHeight(uv + vec2(0.0, eps));

    pos.z += h0;

    // Recompute true analytical cloth normal from partial derivatives
    vec3 tangentU = normalize(vec3(eps, 0.0, hx - h0));
    vec3 tangentV = normalize(vec3(0.0, eps, hy - h0));
    vec3 n = normalize(cross(tangentU, tangentV));

    vNormal = normalize(normalMatrix * n);
    vCrest = h0;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const CLOTH_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform vec2 uCoverScale;
  uniform vec2 uCoverOffset;
  uniform vec3 uTeamColor;
  uniform float uHover;
  uniform float uDim;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vCrest;
  varying float vPin;

  void main() {
    // Aspect-correct object-fit: cover mapping matching CSS --spot focal framing
    vec2 coverUv = vUv * uCoverScale + uCoverOffset;
    // Slight subtle UV refraction from deep cloth folds for physical parallax
    coverUv.x += vNormal.x * 0.011;
    coverUv.y += vNormal.y * 0.006;
    coverUv = clamp(coverUv, 0.002, 0.998);

    vec3 col = texture2D(uMap, coverUv).rgb;
    vec3 N = normalize(vNormal);
    vec3 V = vec3(0.0, 0.0, 1.0);
    float luma = dot(col, vec3(0.299, 0.587, 0.114));

    // Warm Port Edward dusk lantern key light + cool coastal skylight fill
    vec3 keyDir = normalize(vec3(-0.42, 0.48, 0.77));
    vec3 rimDir = normalize(vec3(0.62, 0.15, 0.45));

    float ndotl = clamp(dot(N, keyDir), 0.0, 1.0);
    float foldShade = mix(0.76, 1.12, ndotl);
    float troughAO = clamp(0.93 + vCrest * 2.0, 0.76, 1.1);

    // Anisotropic silk-linen sheen modulated by fabric tone so dark skies stay rich velvet
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6);
    vec3 H = normalize(keyDir + V);
    float silkSpec = pow(clamp(dot(N, H), 0.0, 1.0), 14.0);
    float rimSpec = pow(clamp(dot(N, rimDir), 0.0, 1.0), 4.5) * fresnel;
    float fabricLuster = mix(0.22, 1.0, smoothstep(0.03, 0.45, luma));

    // Fine woven heavy-linen warp & weft micro-texture
    float warp = sin(vUv.x * 340.0) * 0.5 + 0.5;
    float weft = sin(vUv.y * 420.0) * 0.5 + 0.5;
    float weave = (warp * 0.55 + weft * 0.45 - 0.5) * 0.038;

    col = col * foldShade * troughAO;
    col += col * weave;
    col += vec3(1.0, 0.92, 0.76) * silkSpec * (0.048 + 0.04 * uHover) * fabricLuster;
    col += mix(vec3(0.95, 0.87, 0.72), uTeamColor, 0.48) * rimSpec * (0.14 + 0.08 * uHover) * (0.35 + 0.65 * fabricLuster);

    // Architectural curtain edge crease shadow (separates sheets like hung tapestries)
    float edgeShadow = smoothstep(0.0, 0.075, vUv.x) * smoothstep(0.0, 0.075, 1.0 - vUv.x);
    col *= mix(0.56, 1.0, edgeShadow);

    // Soft top rod shadow + bottom weighted hem vignette for crisp Fraunces copy legibility
    float topRod = smoothstep(0.0, 0.06, 1.0 - vUv.y);
    col *= mix(0.70, 1.0, topRod);
    float bottomScrim = smoothstep(0.0, 0.36, vUv.y);
    col *= mix(0.52, 1.0, bottomScrim);

    // Delicate brushed gold thread hem accent at bottom edge
    float hemLine = smoothstep(0.008, 0.003, abs(vUv.y - 0.008));
    col += mix(vec3(0.89, 0.71, 0.23), uTeamColor, 0.35) * hemLine * (0.28 + 0.32 * uHover);

    // Neighbor dim when one sheet is hovered on desktop
    col *= mix(1.0, 0.84, uDim);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Home-only magic touch/slide sparkle particle shader (crisp 4-point starlight diamond + twinkle)
const SPARKLE_VERT = /* glsl */ `
  attribute float aLife;
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;

  uniform float uPixelRatio;
  uniform float uTime;

  varying float vLife;
  varying float vSeed;
  varying vec3 vColor;

  void main() {
    vLife = aLife;
    vSeed = aSeed;
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float pop = smoothstep(1.0, 0.82, aLife) * smoothstep(0.0, 0.22, aLife);
    float twinkle = 0.78 + 0.22 * sin(uTime * 15.0 + aSeed * 42.0);
    gl_PointSize = aSize * uPixelRatio * (0.55 + 0.65 * pop) * twinkle;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SPARKLE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  varying float vLife;
  varying float vSeed;
  varying vec3 vColor;

  void main() {
    if (vLife <= 0.004) discard;
    vec2 p = gl_PointCoord - 0.5;
    // Slight individual star rotation so each sparkle glints uniquely
    float a = vSeed * 6.2831 + uTime * (1.2 + vSeed);
    float ca = cos(a);
    float sa = sin(a);
    vec2 rp = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);

    float d = length(p);
    // Razor-crisp bright pinpoint core + delicate 4-point diamond star spikes + soft stardust halo
    float core = exp(-d * d * 54.0);
    float spikeH = exp(-abs(rp.y) * 28.0) * exp(-abs(rp.x) * 6.5);
    float spikeV = exp(-abs(rp.x) * 28.0) * exp(-abs(rp.y) * 6.5);
    float star = core * 1.25 + (spikeH + spikeV) * 0.72 + exp(-d * 8.5) * 0.28;

    float fade = smoothstep(0.0, 0.28, vLife) * smoothstep(1.0, 0.88, vLife);
    float twinkle = 0.72 + 0.28 * sin(uTime * 18.0 + vSeed * 61.0);
    float alpha = clamp(star * fade * twinkle, 0.0, 1.0);
    if (alpha < 0.008) discard;

    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.94), clamp(core * 0.88, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

export function stopCurtain() {
  if (!liveCurtain) return;
  const c = liveCurtain;
  liveCurtain = null;
  cancelAnimationFrame(c.raf);
  document.removeEventListener("visibilitychange", c.onVis);
  window.removeEventListener("resize", c.onResize);
  c.cleanup();
  c.geo.dispose();
  for (const item of c.sheets) {
    item.mat.dispose();
    item.tex.dispose();
  }
  c.sparkGeo?.dispose();
  c.sparkMat?.dispose();
  c.renderer.dispose();
}

export function mountCurtainCloth(root, track) {
  stopCurtain();
  const canvas = root?.querySelector("#curtain-gl");
  if (!canvas || !track || !canWebGL()) {
    if (canvas) canvas.hidden = true;
    return null;
  }

  const sheetEls = [...track.querySelectorAll(".sheet")];
  if (!sheetEls.length) return null;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  // Orthographic-feel tight perspective camera so cloth depth Z displacement reads with authentic 3D parallax
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const geo = new THREE.PlaneGeometry(1, 1, 32, 42);

  // Home-only magic touch/slide sparkle trail system (shares #curtain-gl, zero extra canvases!)
  const MAX_SPARKS = 180;
  const sparkScene = new THREE.Scene();
  const sparkCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkVel = new Float32Array(MAX_SPARKS * 2);
  const sparkLife = new Float32Array(MAX_SPARKS);
  const sparkDecay = new Float32Array(MAX_SPARKS);
  const sparkSize = new Float32Array(MAX_SPARKS);
  const sparkSeed = new Float32Array(MAX_SPARKS);
  const sparkCol = new Float32Array(MAX_SPARKS * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute("aLife", new THREE.BufferAttribute(sparkLife, 1));
  sparkGeo.setAttribute("aSize", new THREE.BufferAttribute(sparkSize, 1));
  sparkGeo.setAttribute("aSeed", new THREE.BufferAttribute(sparkSeed, 1));
  sparkGeo.setAttribute("aColor", new THREE.BufferAttribute(sparkCol, 3));

  const sparkMat = new THREE.ShaderMaterial({
    vertexShader: SPARKLE_VERT,
    fragmentShader: SPARKLE_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uTime: { value: 0 }
    }
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkScene.add(sparkPoints);

  let sparkCursor = 0;
  let activeSparks = 0;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const giftDialog = document.querySelector("#gift-dialog");
  const listeners = [];
  const tmpColor = new THREE.Color();
  const goldWarm = new THREE.Color("#ffe599");

  const spawnSpark = (x, y, hex, vxBase = 0, vyBase = 0, burst = false) => {
    if (reduce || giftDialog?.open) return;
    const i = sparkCursor;
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    const o3 = i * 3;
    const o2 = i * 2;
    const jitter = burst ? 10 : 6;
    sparkPos[o3] = x + (Math.random() - 0.5) * jitter;
    sparkPos[o3 + 1] = y + (Math.random() - 0.5) * jitter;
    sparkPos[o3 + 2] = 0;

    const angle = Math.random() * Math.PI * 2;
    const spd = burst ? (18 + Math.random() * 44) : (8 + Math.random() * 24);
    sparkVel[o2] = vxBase * 0.22 + Math.cos(angle) * spd;
    sparkVel[o2 + 1] = vyBase * 0.22 + Math.sin(angle) * spd + 20 + Math.random() * 22;

    sparkLife[i] = 1.0;
    sparkDecay[i] = burst ? (0.95 + Math.random() * 0.55) : (1.05 + Math.random() * 0.65);
    sparkSize[i] = (burst ? 13 : 9.5) + Math.random() * 11;
    sparkSeed[i] = Math.random();

    tmpColor.set(hex || "#e2b43a").lerp(goldWarm, 0.52 + Math.random() * 0.38);
    sparkCol[o3] = tmpColor.r;
    sparkCol[o3 + 1] = tmpColor.g;
    sparkCol[o3 + 2] = tmpColor.b;
    activeSparks = MAX_SPARKS;
  };

  let lastTrailX = -999;
  let lastTrailY = -999;

  const sheets = sheetEls.map((el, index) => {
    const img = el.querySelector("img");
    const spotRaw = el.style.getPropertyValue("--spot") || "40%";
    const spotY = Math.max(0, Math.min(1, parseFloat(spotRaw) / 100 || 0.4));
    const colHex = el.style.getPropertyValue("--c").trim() || "#e2b43a";

    const tex = new THREE.Texture();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;

    const item = {
      el,
      img,
      index,
      colHex,
      spotY,
      tex,
      ready: false,
      hover: 0,
      targetHover: 0,
      dim: 0,
      pointer: new THREE.Vector2(0.5, 0.5),
      pointerStrength: 0,
      targetStrength: 0,
      mat: null,
      mesh: null
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: CLOTH_VERT,
      fragmentShader: CLOTH_FRAG,
      uniforms: {
        uMap: { value: tex },
        uTime: { value: 0 },
        uIndex: { value: index },
        uScrollVel: { value: 0 },
        uHover: { value: 0 },
        uDim: { value: 0 },
        uPointer: { value: item.pointer },
        uPointerStrength: { value: 0 },
        uReduced: { value: reduce ? 1 : 0 },
        uCoverScale: { value: new THREE.Vector2(1, 1) },
        uCoverOffset: { value: new THREE.Vector2(0, 0) },
        uTeamColor: { value: new THREE.Color(colHex) }
      }
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    item.mat = mat;
    item.mesh = mesh;

    const emitAtEvent = (e, burst = false) => {
      const rr = root.getBoundingClientRect();
      const px = e.clientX - rr.left;
      const py = rr.height - (e.clientY - rr.top);
      if (burst) {
        const n = 8;
        for (let k = 0; k < n; k += 1) spawnSpark(px, py, colHex, 0, 0, true);
        lastTrailX = px;
        lastTrailY = py;
        return;
      }
      const dx = px - lastTrailX;
      const dy = py - lastTrailY;
      const dist = Math.hypot(dx, dy);
      if (lastTrailX < -500 || dist >= 11) {
        const count = dist > 28 ? 3 : 2;
        for (let k = 0; k < count; k += 1) {
          const frac = count > 1 ? k / count : 0;
          const sx = lastTrailX < -500 ? px : px - dx * frac;
          const sy = lastTrailY < -500 ? py : py - dy * frac;
          spawnSpark(sx, sy, colHex, Math.max(-180, Math.min(180, dx * 2.5)), Math.max(-180, Math.min(180, dy * 2.5)), false);
        }
        lastTrailX = px;
        lastTrailY = py;
      }
    };

    const bindImage = () => {
      if (!img || !img.naturalWidth || !img.naturalHeight) return;
      tex.image = img;
      tex.needsUpdate = true;
      item.ready = true;
      root.classList.add("has-cloth");
    };
    if (img?.complete && img.naturalWidth > 0) bindImage();
    else img?.addEventListener("load", bindImage, { once: true });

    const onEnter = () => {
      item.targetHover = 1;
      item.targetStrength = 0.55;
    };
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      item.pointer.set(
        Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
        1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
      );
      item.targetStrength = e.pointerType === "touch" ? 1.05 : 0.72;
      emitAtEvent(e, false);
    };
    const onLeave = () => {
      item.targetHover = 0;
      item.targetStrength = 0;
      lastTrailX = -999;
      lastTrailY = -999;
    };
    const onDown = (e) => {
      onMove(e);
      item.targetStrength = 1.25;
      emitAtEvent(e, true);
    };

    el.addEventListener("pointerenter", onEnter, { passive: true });
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    el.addEventListener("pointerdown", onDown, { passive: true });
    el.addEventListener("pointerup", onLeave, { passive: true });
    el.addEventListener("pointercancel", onLeave, { passive: true });
    listeners.push(() => {
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onLeave);
      el.removeEventListener("pointercancel", onLeave);
    });

    return item;
  });

  // Also capture touchmove directly on track so finger-swiping between sheets on iOS/Android
  // leaves a silky magic sparkle trail even while native horizontal scroll takes over!
  const onTouchMove = (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    const rr = root.getBoundingClientRect();
    const px = touch.clientX - rr.left;
    const py = rr.height - (touch.clientY - rr.top);
    const activeIdx = Math.max(0, Math.min(sheets.length - 1, Math.round(track.scrollLeft / Math.max(1, rr.width * 0.85))));
    const hex = sheets[activeIdx]?.colHex || "#e2b43a";
    const dx = px - lastTrailX;
    const dy = py - lastTrailY;
    if (lastTrailX < -500 || Math.hypot(dx, dy) >= 10) {
      spawnSpark(px, py, hex, Math.max(-160, Math.min(160, dx * 2)), Math.max(-160, Math.min(160, dy * 2)), false);
      spawnSpark(px, py, hex, 0, 14, false);
      lastTrailX = px;
      lastTrailY = py;
    }
  };
  const onTouchEnd = () => {
    lastTrailX = -999;
    lastTrailY = -999;
  };
  track.addEventListener("touchmove", onTouchMove, { passive: true });
  track.addEventListener("touchend", onTouchEnd, { passive: true });
  track.addEventListener("touchcancel", onTouchEnd, { passive: true });
  listeners.push(() => {
    track.removeEventListener("touchmove", onTouchMove);
    track.removeEventListener("touchend", onTouchEnd);
    track.removeEventListener("touchcancel", onTouchEnd);
  });

  // Track horizontal swipe/scroll velocity for real silk curtain inertia drag + subtle swipe stardust
  let lastScrollLeft = track.scrollLeft;
  let scrollVel = 0;
  const onScroll = () => {
    const cur = track.scrollLeft;
    const delta = cur - lastScrollLeft;
    lastScrollLeft = cur;
    scrollVel = Math.max(-1.8, Math.min(1.8, scrollVel + delta * 0.028));
    if (Math.abs(delta) > 4 && !reduce) {
      const rr = root.getBoundingClientRect();
      const activeIdx = Math.max(0, Math.min(sheets.length - 1, Math.round(cur / Math.max(1, rr.width * 0.85))));
      const hex = sheets[activeIdx]?.colHex || "#e2b43a";
      spawnSpark(
        rr.width * (0.25 + Math.random() * 0.5),
        rr.height * (0.22 + Math.random() * 0.56),
        hex,
        -delta * 1.4,
        18,
        false
      );
    }
  };
  track.addEventListener("scroll", onScroll, { passive: true });
  listeners.push(() => track.removeEventListener("scroll", onScroll));

  const syncSize = () => {
    const r = root.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    sparkMat.uniforms.uPixelRatio.value = dpr;
    sparkCam.left = 0;
    sparkCam.right = w;
    sparkCam.top = h;
    sparkCam.bottom = 0;
    sparkCam.updateProjectionMatrix();
  };
  syncSize();
  window.addEventListener("resize", syncSize);

  const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
  let lastNow = 0;
  let elapsed = 0;
  let paused = document.hidden;

  const tick = (now) => {
    if (!liveCurtain || paused) return;
    liveCurtain.raf = requestAnimationFrame(tick);

    // Yield 100% GPU while full-screen gift video dialog is open
    if (giftDialog?.open) {
      lastNow = now;
      return;
    }

    const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001)) : 0.00833;
    lastNow = now;
    elapsed += dt;
    const t = elapsed;
    const rootRect = root.getBoundingClientRect();
    const rw = rootRect.width || 1;
    const rh = rootRect.height || 1;
    if (Math.abs(canvas.clientWidth - rw) > 1 || Math.abs(canvas.clientHeight - rh) > 1) syncSize();

    // Spring-damp horizontal scroll velocity smoothly back to dead-calm silk
    scrollVel *= Math.exp(-dt * 5.6);
    if (Math.abs(scrollVel) < 0.002) scrollVel = 0;

    const anyHovered = sheets.some((s) => s.targetHover > 0.5);
    const isSpread = root.classList.contains("is-spread");

    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);

    for (const s of sheets) {
      if (!s.ready) continue;
      const rect = s.el.getBoundingClientRect();
      const left = rect.left - rootRect.left;
      const right = rect.right - rootRect.left;
      const top = rect.top - rootRect.top;
      const bottom = rect.bottom - rootRect.top;
      if (right <= 0 || left >= rw || bottom <= 0 || top >= rh) continue;

      const slotW = Math.max(1, rect.width);
      const slotH = Math.max(1, rect.height);
      const vx = Math.round(left);
      const vy = Math.round(rh - bottom);
      const vw = Math.round(slotW);
      const vh = Math.round(slotH);

      const sx0 = Math.max(0, vx);
      const sx1 = Math.min(Math.round(rw), vx + vw);
      const sy0 = Math.max(0, vy);
      const sy1 = Math.min(Math.round(rh), vy + vh);
      if (sx1 - sx0 < 2 || sy1 - sy0 < 2) continue;

      s.hover = damp(s.hover, s.targetHover, 10, dt);
      const targetDim = isSpread && anyHovered && s.targetHover < 0.5 ? 1 : 0;
      s.dim = damp(s.dim, targetDim, 9, dt);
      s.pointerStrength = damp(s.pointerStrength, s.targetStrength, 9.5, dt);

      // Compute exact CSS object-fit: cover + object-position: center var(--spot) UV transform
      const imgAspect = s.img.naturalWidth / Math.max(1, s.img.naturalHeight);
      const slotAspect = slotW / slotH;
      let sx = 1;
      let sy = 1;
      let ox = 0;
      let oy = 0;
      if (slotAspect > imgAspect) {
        sy = imgAspect / slotAspect;
        oy = (1 - sy) * (1 - s.spotY);
      } else {
        sx = slotAspect / imgAspect;
        ox = (1 - sx) * 0.5;
      }

      const u = s.mat.uniforms;
      u.uTime.value = t;
      u.uScrollVel.value = scrollVel;
      u.uHover.value = s.hover;
      u.uDim.value = s.dim;
      u.uPointerStrength.value = s.pointerStrength;
      u.uCoverScale.value.set(sx, sy);
      u.uCoverOffset.value.set(ox, oy);

      const camZ = 0.5 / tanHalfFov;
      camera.aspect = slotAspect;
      camera.position.set(0, 0, camZ);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      s.mesh.scale.set(slotAspect * 1.03, 1.03, 1);
      s.mesh.visible = true;

      renderer.setViewport(vx, vy, vw, vh);
      renderer.setScissor(sx0, sy0, sx1 - sx0, sy1 - sy0);
      renderer.render(scene, camera);
      s.mesh.visible = false;
    }

    // Render Home-only interactive magic sparkle trail over the silk curtain
    if (activeSparks > 0) {
      let alive = 0;
      const drag = Math.exp(-dt * 2.8);
      for (let i = 0; i < MAX_SPARKS; i += 1) {
        if (sparkLife[i] <= 0) continue;
        sparkLife[i] = Math.max(0, sparkLife[i] - sparkDecay[i] * dt);
        if (sparkLife[i] <= 0) continue;
        alive += 1;
        const o3 = i * 3;
        const o2 = i * 2;
        sparkVel[o2] *= drag;
        sparkVel[o2 + 1] = sparkVel[o2 + 1] * drag + 14 * dt;
        sparkPos[o3] += (sparkVel[o2] + Math.sin(t * 4.5 + sparkSeed[i] * 18.0) * 10) * dt;
        sparkPos[o3 + 1] += sparkVel[o2 + 1] * dt;
      }
      activeSparks = alive;
      sparkGeo.attributes.position.needsUpdate = true;
      sparkGeo.attributes.aLife.needsUpdate = true;
      sparkGeo.attributes.aSize.needsUpdate = true;
      sparkGeo.attributes.aSeed.needsUpdate = true;
      sparkGeo.attributes.aColor.needsUpdate = true;
      sparkMat.uniforms.uTime.value = t;

      const wInt = Math.round(rw);
      const hInt = Math.round(rh);
      renderer.setViewport(0, 0, wInt, hInt);
      renderer.setScissor(0, 0, wInt, hInt);
      renderer.autoClear = false;
      renderer.render(sparkScene, sparkCam);
      renderer.autoClear = true;
    }
  };

  const onVis = () => {
    paused = document.hidden;
    if (!paused && liveCurtain) {
      lastNow = 0;
      liveCurtain.raf = requestAnimationFrame(tick);
    } else if (liveCurtain) {
      cancelAnimationFrame(liveCurtain.raf);
    }
  };
  document.addEventListener("visibilitychange", onVis);

  liveCurtain = {
    renderer,
    geo,
    sheets,
    sparkGeo,
    sparkMat,
    onVis,
    onResize: syncSize,
    cleanup() {
      while (listeners.length) listeners.pop()();
      root.classList.remove("has-cloth");
    },
    raf: 0
  };

  if (!paused) liveCurtain.raf = requestAnimationFrame(tick);
  return liveCurtain;
}
