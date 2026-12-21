const GOLD = "#e2b43a";
const INK = "#e9f6ee";
const MUTED = "#9db5a8";
const SEA = "#071510";

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function easeOutQuint(t) {
  return 1 - (1 - t) ** 5;
}

function wrapIndex(value, length) {
  if (!length) return 0;
  return ((value % length) + length) % length;
}

function buzz(pattern) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* silent fallback */
  }
}

function makeAudio() {
  let ctx = null;
  const unlock = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    } catch {
      return null;
    }
  };
  const envGain = (audio, start, peak, attack, release) => {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + release);
    gain.connect(audio.destination);
    return gain;
  };
  return {
    unlock,
    tick(slow = false) {
      const audio = unlock();
      if (!audio) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const noise = audio.createBufferSource();
      const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.03), audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      noise.buffer = buffer;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(slow ? 420 : 780, now);
      osc.frequency.exponentialRampToValueAtTime(slow ? 180 : 240, now + 0.04);
      const tone = envGain(audio, now, slow ? 0.08 : 0.05, 0.004, 0.05);
      const click = envGain(audio, now, 0.04, 0.002, 0.03);
      osc.connect(tone);
      noise.connect(click);
      osc.start(now);
      osc.stop(now + 0.07);
      noise.start(now);
    },
    clunk() {
      const audio = unlock();
      if (!audio) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.12);
      const gain = envGain(audio, now, 0.12, 0.004, 0.16);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.18);
    },
    chime() {
      const audio = unlock();
      if (!audio) return;
      const now = audio.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
        const osc = audio.createOscillator();
        osc.type = index % 2 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now);
        const gain = envGain(audio, now + index * 0.05, 0.07, 0.01, 0.55);
        osc.connect(gain);
        osc.start(now + index * 0.05);
        osc.stop(now + 0.7);
      });
    }
  };
}

function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, width: rect.width, height: rect.height };
}

export function mountSpin(hooks) {
  const dialog = document.querySelector("#spin-dialog");
  const canvas = document.querySelector("#spin-canvas");
  const confetti = document.querySelector("#spin-confetti");
  const status = document.querySelector("#spin-status");
  const winnerBox = document.querySelector("#spin-winner");
  const scopeFilter = document.querySelector("#spin-scope-filter");
  const scopeAll = document.querySelector("#spin-scope-all");
  if (!dialog || !canvas || !confetti) return { open() {} };

  const audio = makeAudio();
  const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let scope = "filter";
  let pool = [];
  let reels = [];
  let spinning = false;
  let frame = 0;
  let sparks = [];
  let sparkFrame = 0;
  let winners = [];
  let lights = 0;
  let celebrate = 0;

  const currentPool = () => {
    const filtered = hooks.filtered() || [];
    const all = hooks.all() || [];
    if (scope === "all" || !filtered.length) return all;
    return filtered;
  };

  const paintScope = () => {
    const filtered = hooks.filtered() || [];
    const all = hooks.all() || [];
    const filterOn = scope !== "all" && filtered.length > 0 && filtered.length !== all.length;
    scopeFilter?.classList.toggle("on", filterOn || (scope !== "all" && filtered.length === all.length));
    scopeAll?.classList.toggle("on", scope === "all" || !filtered.length);
    if (scopeFilter) {
      scopeFilter.disabled = !filtered.length;
      scopeFilter.textContent = filtered.length && filtered.length !== all.length
        ? `Current filter · ${filtered.length}`
        : "Current filter";
    }
    if (scopeAll) scopeAll.textContent = `All games · ${all.length}`;
  };

  const setStatus = (text) => {
    if (status) status.textContent = text;
  };

  const hideWinner = () => {
    winners = [];
    if (winnerBox) {
      winnerBox.hidden = true;
      winnerBox.replaceChildren();
    }
    dialog.querySelector("#spin-again")?.setAttribute("hidden", "");
    dialog.querySelector("#spin-jump")?.setAttribute("hidden", "");
  };

  const showWinners = (games) => {
    winners = games;
    if (!winnerBox) return;
    winnerBox.hidden = false;
    winnerBox.replaceChildren();
    games.forEach((game, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spin-card";
      card.dataset.spinPick = game.id;
      const kicker = document.createElement("p");
      kicker.className = "kicker";
      kicker.textContent = games.length > 1 ? `Suggestion ${index + 1} · ${game.group}` : game.group;
      const title = document.createElement("h3");
      title.textContent = game.name;
      const blurb = document.createElement("p");
      blurb.textContent = game.blurb || game.how || "";
      const tags = document.createElement("p");
      tags.className = "spin-card-tags";
      tags.textContent = (game.tags || []).slice(0, 4).map((tag) => tag.replace(/-/g, " ")).join(" · ");
      card.append(kicker, title, blurb, tags);
      winnerBox.append(card);
    });
    dialog.querySelector("#spin-again")?.removeAttribute("hidden");
    if (games.length === 1) dialog.querySelector("#spin-jump")?.removeAttribute("hidden");
    else dialog.querySelector("#spin-jump")?.setAttribute("hidden", "");
  };

  const drawReel = (ctx, reel, x, y, w, h, now, needles = { left: true, right: true }) => {
    const row = Math.max(42, Math.min(58, h / 5));
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 18);
    else ctx.rect(x, y, w, h);
    ctx.clip();
    const glow = ctx.createLinearGradient(x, y, x, y + h);
    glow.addColorStop(0, "rgba(7,21,16,0.96)");
    glow.addColorStop(0.5, "rgba(16,36,30,0.55)");
    glow.addColorStop(1, "rgba(7,21,16,0.96)");
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);

    const center = y + h / 2;
    const speed = Math.abs(reel.velocity);
    for (let slot = -4; slot <= 4; slot += 1) {
      const index = wrapIndex(Math.round(reel.offset) + slot, reel.items.length);
      const game = reel.items[index];
      if (!game) continue;
      const dist = (Math.round(reel.offset) + slot) - reel.offset;
      const py = center + dist * row;
      const curve = clamp(1 - Math.abs(dist) * 0.16, 0.62, 1);
      ctx.save();
      ctx.translate(x + w / 2, py);
      ctx.scale(curve, curve);
      ctx.globalAlpha = clamp(1 - Math.abs(dist) * 0.22, 0.18, 1);
      if (speed > 8) {
        ctx.fillStyle = "rgba(226,180,58,0.08)";
        ctx.fillRect(-w / 2, -row / 2, w, row);
      }
      ctx.fillStyle = Math.abs(dist) < 0.45 ? GOLD : INK;
      const titleSize = w < 140 ? (Math.abs(dist) < 0.45 ? 13 : 11) : (Math.abs(dist) < 0.45 ? 18 : 15);
      ctx.font = `${Math.abs(dist) < 0.45 ? 650 : 560} ${titleSize}px Fraunces, Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const maxChars = w < 140 ? 12 : 22;
      if (w < 140 && game.name.length > maxChars) {
        const words = game.name.split(" ");
        const line1 = words[0];
        const line2 = words.slice(1).join(" ") || game.name.slice(maxChars);
        ctx.fillText(line1.length > maxChars ? `${line1.slice(0, maxChars - 1)}…` : line1, 0, -12);
        ctx.fillText(line2.length > maxChars ? `${line2.slice(0, maxChars - 1)}…` : line2, 0, 2);
        ctx.fillStyle = MUTED;
        ctx.font = "600 10px Outfit, system-ui, sans-serif";
        ctx.fillText(game.group, 0, 16);
      } else {
        const label = game.name.length > maxChars ? `${game.name.slice(0, maxChars - 1)}…` : game.name;
        ctx.fillText(label, 0, -6);
        ctx.fillStyle = MUTED;
        ctx.font = "600 11px Outfit, system-ui, sans-serif";
        ctx.fillText(game.group, 0, 12);
      }
      ctx.restore();
    }

    ctx.fillStyle = "rgba(226,180,58,0.12)";
    ctx.fillRect(x, center - row / 2, w, row);
    ctx.strokeStyle = "rgba(226,180,58,0.55)";
    ctx.strokeRect(x + 8, center - row / 2, w - 16, row);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = GOLD;
    if (needles.left) {
      ctx.beginPath();
      ctx.moveTo(x - 2, center);
      ctx.lineTo(x + 10, center - 7);
      ctx.lineTo(x + 10, center + 7);
      ctx.closePath();
      ctx.fill();
    }
    if (needles.right) {
      ctx.beginPath();
      ctx.moveTo(x + w + 2, center);
      ctx.lineTo(x + w - 10, center - 7);
      ctx.lineTo(x + w - 10, center + 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  const drawLights = (ctx, width, height, now) => {
    const pulse = spinning ? 0.55 + Math.sin(now / 70) * 0.45 : 0.35 + celebrate * 0.65;
    ctx.save();
    ctx.strokeStyle = `rgba(226,180,58,${0.35 + pulse * 0.55})`;
    ctx.lineWidth = 3;
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 12 + pulse * 16;
    ctx.strokeRect(8, 8, width - 16, height - 16);
    const count = 28;
    for (let i = 0; i < count; i += 1) {
      const t = (i / count + lights) % 1;
      const peri = 2 * (width + height - 32);
      let d = t * peri;
      let x = 16;
      let y = 16;
      if (d < width - 32) x = 16 + d;
      else if ((d -= width - 32) < height - 32) {
        x = width - 16;
        y = 16 + d;
      } else if ((d -= height - 32) < width - 32) {
        x = width - 16 - d;
        y = height - 16;
      } else {
        d -= width - 32;
        x = 16;
        y = height - 16 - d;
      }
      ctx.beginPath();
      ctx.fillStyle = i % 3 === 0 ? "#f4ead2" : GOLD;
      ctx.globalAlpha = 0.35 + pulse * 0.65;
      ctx.arc(x, y, spinning ? 2.4 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const draw = (now) => {
    const { ctx, width, height } = fitCanvas(canvas);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = SEA;
    ctx.fillRect(0, 0, width, height);
    drawLights(ctx, width, height, now);
    const count = reels.length || 1;
    const gap = 10;
    const pad = 22;
    const reelW = (width - pad * 2 - gap * (count - 1)) / count;
    reels.forEach((reel, index) => {
      drawReel(ctx, reel, pad + index * (reelW + gap), 22, reelW, height - 44, now, {
        left: index === 0,
        right: index === reels.length - 1
      });
    });
  };

  const drawSparks = () => {
    const { ctx, width, height } = fitCanvas(confetti);
    ctx.clearRect(0, 0, width, height);
    sparks = sparks.filter((spark) => spark.life > 0);
    for (const spark of sparks) {
      spark.x += spark.vx;
      spark.y += spark.vy;
      spark.vy += 0.12;
      spark.life -= 0.016;
      ctx.globalAlpha = clamp(spark.life, 0, 1);
      ctx.fillStyle = spark.color;
      ctx.fillRect(spark.x, spark.y, spark.size, spark.size * 0.6);
    }
    ctx.globalAlpha = 1;
    if (sparks.length) sparkFrame = requestAnimationFrame(drawSparks);
    else sparkFrame = 0;
  };

  const burst = () => {
    const rect = confetti.getBoundingClientRect();
    const colors = [GOLD, "#1f9a90", "#d4534c", "#f4ead2"];
    sparks = Array.from({ length: 64 }, () => ({
      x: Math.random() * rect.width,
      y: 8 + Math.random() * 24,
      vx: (Math.random() - 0.5) * 6,
      vy: 1.4 + Math.random() * 3.2,
      size: 3 + Math.random() * 3,
      life: 0.55 + Math.random() * 0.35,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    if (!sparkFrame) sparkFrame = requestAnimationFrame(drawSparks);
  };

  const stopLoop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    spinning = false;
  };

  const landReel = (reel) => {
    reel.spinning = false;
    reel.offset = reel.target;
    reel.velocity = 0;
    audio.clunk();
    buzz(18);
  };

  const tickLoop = (now) => {
    if (!spinning) return;
    lights = (lights + (spinning ? 0.012 : 0.003)) % 1;
    celebrate = Math.max(0, celebrate - 0.012);
    let live = false;
    for (const reel of reels) {
      if (!reel.spinning) continue;
      live = true;
      const t = clamp((now - reel.started) / reel.duration, 0, 1);
      const eased = easeOutQuint(t);
      const next = reel.from + (reel.target - reel.from) * eased;
      reel.velocity = next - reel.offset;
      const prevSlot = Math.floor(reel.offset + 0.5);
      reel.offset = next;
      const slot = Math.floor(reel.offset + 0.5);
      if (slot !== prevSlot) {
        audio.tick(Math.abs(reel.velocity) < 0.35);
        buzz(8);
      }
      if (t >= 1) {
        const bounce = Math.sin((now - reel.landAt || 0) / 40);
        if (!reel.landAt) reel.landAt = now;
        const settle = (now - reel.landAt) / 280;
        if (settle < 1) {
          reel.offset = reel.target + Math.sin(settle * Math.PI * 2) * 0.18 * (1 - settle);
          reel.spinning = true;
        } else {
          landReel(reel);
        }
        void bounce;
      }
    }
    draw(now);
    if (live) frame = requestAnimationFrame(tickLoop);
    else {
      spinning = false;
      celebrate = 1;
      audio.chime();
      buzz([12, 40, 18]);
      burst();
      const picked = reels.map((reel) => reel.items[wrapIndex(Math.round(reel.target), reel.items.length)]);
      showWinners(picked);
      setStatus(picked.length > 1 ? "Three ideas. Tap one to jump to it." : "The house landed.");
      draw(now);
    }
  };

  const buildReels = (count) => {
    pool = currentPool();
    if (!pool.length) return false;
    reels = Array.from({ length: count }, (_, index) => ({
      items: pool,
      offset: Math.random() * pool.length,
      from: 0,
      target: 0,
      velocity: 0,
      spinning: false,
      started: 0,
      duration: 1,
      landAt: 0,
      delay: index * 280
    }));
    draw(performance.now());
    return true;
  };

  const spin = (count = 1) => {
    if (spinning) return;
    audio.unlock();
    hideWinner();
    if (!buildReels(count)) {
      setStatus("No games in this pool. Try All games.");
      return;
    }
    const unique = [...pool];
    const picks = [];
    while (picks.length < count && unique.length) {
      const index = Math.floor(Math.random() * unique.length);
      picks.push(unique.splice(index, 1)[0]);
    }
    while (picks.length < count) picks.push(pool[Math.floor(Math.random() * pool.length)]);
    const now = performance.now();
    spinning = true;
    setStatus(count > 1 ? "Three reels in play…" : "The drum is spinning…");
    reels.forEach((reel, index) => {
      const winner = picks[index];
      const winnerIndex = Math.max(0, pool.findIndex((game) => game.id === winner.id));
      const loops = reduce() ? 2 : 8 + index * 2;
      reel.from = reel.offset;
      const current = wrapIndex(reel.from, pool.length);
      let delta = winnerIndex - current;
      if (delta < 0) delta += pool.length;
      reel.target = reel.from + loops * pool.length + delta;
      reel.started = now + reel.delay;
      reel.duration = reduce() ? 900 : 2800 + index * 420;
      reel.spinning = true;
      reel.landAt = 0;
    });
    frame = requestAnimationFrame(tickLoop);
  };

  const open = () => {
    const filtered = hooks.filtered() || [];
    const all = hooks.all() || [];
    scope = filtered.length && filtered.length !== all.length ? "filter" : "all";
    paintScope();
    hideWinner();
    setStatus("Tap Spin. The drum respects the pool you choose.");
    if (!dialog.open) dialog.showModal();
    buildReels(1);
    audio.unlock();
  };

  scopeFilter?.addEventListener("click", () => {
    if (spinning) return;
    scope = "filter";
    paintScope();
    hideWinner();
    buildReels(reels.length > 1 ? 3 : 1);
  });
  scopeAll?.addEventListener("click", () => {
    if (spinning) return;
    scope = "all";
    paintScope();
    hideWinner();
    buildReels(reels.length > 1 ? 3 : 1);
  });
  dialog.querySelector("#spin-go")?.addEventListener("click", () => spin(1));
  dialog.querySelector("#spin-again")?.addEventListener("click", () => spin(reels.length > 1 ? 3 : 1));
  dialog.querySelector("#spin-three")?.addEventListener("click", () => spin(3));
  dialog.querySelector("#spin-jump")?.addEventListener("click", () => {
    if (winners[0]) hooks.jump(winners[0].id);
  });
  winnerBox?.addEventListener("click", (event) => {
    const card = event.target.closest("[data-spin-pick]");
    if (card) hooks.jump(card.dataset.spinPick);
  });
  dialog.addEventListener("close", () => {
    stopLoop();
    sparks = [];
    if (sparkFrame) cancelAnimationFrame(sparkFrame);
    sparkFrame = 0;
  });
  window.addEventListener("resize", () => {
    if (dialog.open) draw(performance.now());
  });

  return { open };
}
