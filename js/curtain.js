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

  // Analytical 3D fabric surface displacement (pinned at top rod uv.y = 1.0)
  float clothHeight(vec2 uv) {
    float hang = 1.0 - uv.y;
    float pin = smoothstep(0.0, 0.24, hang);
    float lower = pow(hang, 1.35);

    // Architectural vertical curtain pleats (tighter near top rod, softer at hem)
    float pleatFreq = mix(13.0, 9.5, hang);
    float pleat = sin(uv.x * pleatFreq + uIndex * 1.7 + sin(hang * 2.1) * 0.42) * 0.016
                + sin(uv.x * 22.0 - uIndex * 2.3) * 0.0045;

    if (uReduced > 0.5) {
      return pleat * (0.55 + 0.45 * pin);
    }

    // Layered Port Edward coastal night breeze
    float t = uTime;
    float wind1 = sin(uv.x * 4.5 - uv.y * 2.2 - t * 1.0 + uIndex * 1.15) * 0.036;
    float wind2 = cos(uv.x * 2.5 + uv.y * 3.0 - t * 0.65 - uIndex * 0.9) * 0.022;
    float flutter = sin(uv.x * 10.0 + uv.y * 7.0 - t * 2.0 + uIndex) * 0.0055 * lower;

    // Swipe / scroll momentum inertia wave (trailing curtain folds when swiping sheets)
    float swipeWave = sin(uv.x * 6.0 - hang * 3.6 + uScrollVel * 1.2) * clamp(abs(uScrollVel), 0.0, 1.6) * 0.064 * lower;

    // Gentle hover lift breathing the hovered tapestry closer to the lantern light
    float hoverLift = uHover * 0.024 * sin(uv.x * 3.14159) * pin;

    // Interactive finger / cursor touch depression & silk ripple
    vec2 diff = uv - uPointer;
    float dist = length(diff);
    float touchDent = -exp(-dist * dist * 16.0) * 0.06 * uPointerStrength * pin;
    float touchRipple = sin(dist * 21.0 - t * 6.5) * exp(-dist * 5.2) * 0.022 * uPointerStrength * pin;

    return pleat * (0.5 + 0.5 * pin) + (wind1 + wind2) * pin + flutter + swipeWave + hoverLift + touchDent + touchRipple;
  }

  void main() {
    vUv = uv;
    float hang = 1.0 - uv.y;
    vPin = smoothstep(0.0, 0.24, hang);

    vec3 pos = position;

    // Subtle horizontal cloth drag lag at bottom hem during swipes
    float dragX = -clamp(uScrollVel, -1.6, 1.6) * 0.055 * pow(hang, 1.6) * (1.0 - uReduced);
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
    coverUv.x += vNormal.x * 0.012;
    coverUv.y += vNormal.y * 0.007;
    coverUv = clamp(coverUv, 0.002, 0.998);

    vec3 col = texture2D(uMap, coverUv).rgb;
    vec3 N = normalize(vNormal);
    vec3 V = vec3(0.0, 0.0, 1.0);
    float luma = dot(col, vec3(0.299, 0.587, 0.114));

    // Warm Port Edward dusk lantern key light + cool coastal skylight fill
    vec3 keyDir = normalize(vec3(-0.42, 0.48, 0.77));
    vec3 rimDir = normalize(vec3(0.62, 0.15, 0.45));

    float ndotl = clamp(dot(N, keyDir), 0.0, 1.0);
    float foldShade = mix(0.74, 1.13, ndotl);
    // Deepen drapery fold troughs organically for real cloth volume
    float troughAO = clamp(0.92 + vCrest * 2.1, 0.74, 1.1);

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
    // Soft warm-ivory silk sheen on crests + subtle team-colour grazing kiss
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
  const geo = new THREE.PlaneGeometry(1, 1, 36, 48);

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const giftDialog = document.querySelector("#gift-dialog");
  const listeners = [];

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
      item.targetStrength = 0.72;
    };
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      item.pointer.set(
        Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
        1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
      );
      item.targetStrength = e.pointerType === "touch" ? 1.0 : 0.85;
    };
    const onLeave = () => {
      item.targetHover = 0;
      item.targetStrength = 0;
    };
    const onDown = (e) => {
      onMove(e);
      item.targetStrength = 1.25;
    };

    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onLeave);
    listeners.push(() => {
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onLeave);
    });

    return item;
  });

  // Track horizontal swipe/scroll velocity for real cloth inertia drag
  let lastScrollLeft = track.scrollLeft;
  let scrollVel = 0;
  const onScroll = () => {
    const cur = track.scrollLeft;
    const delta = cur - lastScrollLeft;
    lastScrollLeft = cur;
    scrollVel = Math.max(-1.6, Math.min(1.6, scrollVel + delta * 0.022));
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
  };
  syncSize();
  window.addEventListener("resize", syncSize);

  const clock = new THREE.Clock();
  let paused = document.hidden;

  const tick = () => {
    if (!liveCurtain || paused) return;
    liveCurtain.raf = requestAnimationFrame(tick);

    // Yield 100% GPU while full-screen gift video dialog is open
    if (giftDialog?.open) return;

    const dt = Math.min(0.05, clock.getDelta() || 0.016);
    const t = clock.elapsedTime;
    const rootRect = root.getBoundingClientRect();
    const rw = rootRect.width || 1;
    const rh = rootRect.height || 1;
    if (Math.abs(canvas.clientWidth - rw) > 1 || Math.abs(canvas.clientHeight - rh) > 1) syncSize();

    // Spring-damp horizontal scroll velocity
    scrollVel *= Math.exp(-dt * 5.2);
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

      s.hover += (s.targetHover - s.hover) * Math.min(1, dt * 8);
      const targetDim = isSpread && anyHovered && s.targetHover < 0.5 ? 1 : 0;
      s.dim += (targetDim - s.dim) * Math.min(1, dt * 7);
      s.pointerStrength += (s.targetStrength - s.pointerStrength) * Math.min(1, dt * 7);

      // Compute exact CSS object-fit: cover + object-position: center var(--spot) UV transform
      const imgAspect = s.img.naturalWidth / Math.max(1, s.img.naturalHeight);
      const slotAspect = slotW / slotH;
      let sx = 1;
      let sy = 1;
      let ox = 0;
      let oy = 0;
      if (slotAspect > imgAspect) {
        sy = imgAspect / slotAspect;
        // CSS object-position Y = spotY from top -> UV Y = 1 is top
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

      // Match plane world width/height exactly to slot aspect & fit snugly to fill viewport
      const camZ = 0.5 / tanHalfFov;
      camera.aspect = slotAspect;
      camera.position.set(0, 0, camZ);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      // Slight 1.03 oversize so swaying edges never reveal black gaps at outer screen edges
      s.mesh.scale.set(slotAspect * 1.03, 1.03, 1);
      s.mesh.visible = true;

      renderer.setViewport(vx, vy, vw, vh);
      renderer.setScissor(sx0, sy0, sx1 - sx0, sy1 - sy0);
      renderer.render(scene, camera);
      s.mesh.visible = false;
    }
  };

  const onVis = () => {
    paused = document.hidden;
    if (!paused && liveCurtain) {
      clock.getDelta();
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
