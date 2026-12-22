import { players, teamById } from "./house.js?v=15";
import {
  computeAwards, recapStats, renderCollectorCard, renderWinnerPoster,
  downloadCanvas, downloadButtonHtml, loadArt, AWARD_DATE
} from "./awards.js?v=3";

const SLIDE_MS = 9000;

let live = null;

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function filmFor(houseId) {
  return `assets/videos/${houseId}-champions.mp4`;
}

function posterFor(houseId) {
  return `assets/videos/${houseId}-champions-poster.jpg`;
}

function confettiBurst(root, colour) {
  if (reduceMotion()) return;
  const canvas = root.querySelector(".wrapped-confetti");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bits = Array.from({ length: 90 }, () => ({
    x: canvas.clientWidth / 2,
    y: canvas.clientHeight * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -6 - Math.random() * 10,
    g: 0.18 + Math.random() * 0.12,
    s: 4 + Math.random() * 6,
    r: Math.random() * Math.PI,
    c: Math.random() > 0.45 ? colour : "#e2b43a"
  }));
  let frame = 0;
  const tick = () => {
    if (!live || live.confetti !== tick) return;
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    for (const bit of bits) {
      bit.vy += bit.g;
      bit.x += bit.vx;
      bit.y += bit.vy;
      bit.r += 0.12;
      ctx.save();
      ctx.translate(bit.x, bit.y);
      ctx.rotate(bit.r);
      ctx.fillStyle = bit.c;
      ctx.fillRect(-bit.s / 2, -bit.s / 2, bit.s, bit.s * 0.6);
      ctx.restore();
    }
    frame += 1;
    if (frame < 90) live.confettiFrame = requestAnimationFrame(tick);
  };
  live.confetti = tick;
  live.confettiFrame = requestAnimationFrame(tick);
}

function stopConfetti() {
  if (live?.confettiFrame) cancelAnimationFrame(live.confettiFrame);
  const canvas = live?.root?.querySelector(".wrapped-confetti");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }
  if (live) {
    live.confetti = null;
    live.confettiFrame = 0;
  }
}

function paintProgress() {
  if (!live) return;
  live.root.querySelectorAll(".wrapped-bar i").forEach((bar, index) => {
    const fill = index < live.index ? 1 : index === live.index ? live.progress : 0;
    bar.style.transform = `scaleX(${fill})`;
  });
}

function setHouseTheme(house) {
  if (!live || !house) return;
  live.root.style.setProperty("--house", house.colour);
  live.root.dataset.house = house.id;
}

async function paintCardPreview(slot, award) {
  const canvas = await renderCollectorCard(award, { width: 720, height: 1008 });
  if (!slot?.isConnected) return canvas;
  slot.replaceChildren();
  canvas.className = "keepsake-art";
  canvas.setAttribute("aria-hidden", "true");
  slot.append(canvas);
  return canvas;
}

async function saveAward(award) {
  const canvas = await renderCollectorCard(award);
  await downloadCanvas(canvas, `${award.title} ${award.name} ${award.serial}.png`);
}

async function savePoster() {
  if (!live) return;
  const canvas = await renderWinnerPoster(live.recap, live.cup, live.spice);
  await downloadCanvas(canvas, `${live.recap.winner.name} Champions 2026.png`);
}

function bindTilt(card) {
  if (!card || reduceMotion()) return;
  const move = (event) => {
    const rect = card.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty("--rx", `${(-py * 16).toFixed(2)}deg`);
    card.style.setProperty("--ry", `${(px * 18).toFixed(2)}deg`);
    card.style.setProperty("--shine", `${50 + px * 40}%`);
  };
  const reset = () => {
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
    card.style.setProperty("--shine", "50%");
  };
  card.addEventListener("pointermove", move);
  card.addEventListener("pointerleave", reset);
}

function slideHtml(kind) {
  const recap = live.recap;
  const stats = live.stats;
  const house = recap.winner;
  if (kind === 0) {
    return `
      <article class="wrapped-slide is-open" data-slide="0">
        <p class="wrapped-kicker">Caribbean Estates 2026</p>
        <h2>That's a Wrap</h2>
        <p class="wrapped-lead">Port Edward · 23–26 Dec</p>
        <dl class="wrapped-stats">
          <div><dt>Games played</dt><dd>${stats.gamesPlayed}</dd></div>
          <div><dt>Points scored</dt><dd>${stats.points}</dd></div>
          <div><dt>Votes cast</dt><dd>${stats.votes}</dd></div>
          <div><dt>Photos snapped</dt><dd>${stats.photos}</dd></div>
        </dl>
      </article>`;
  }
  if (kind === 1) {
    return `
      <article class="wrapped-slide is-champ" data-slide="1">
        <div class="wrapped-drum" id="wrapped-drum">
          <p class="wrapped-kicker">The cup</p>
          <h2>And the champions are…</h2>
        </div>
        <div class="wrapped-takeover" id="wrapped-takeover" hidden>
          <video id="wrapped-film" playsinline muted autoplay poster="${posterFor(house.id)}"></video>
          <div class="wrapped-streaks" aria-hidden="true"></div>
          <div class="wrapped-crown" aria-hidden="true">♛</div>
          <div class="wrapped-champ-copy">
            <p class="wrapped-kicker">${esc(house.name)}</p>
            <h2>WE ARE THE CHAMPIONS</h2>
            <p>${house.players.map((player) => esc(player.name)).join(" · ")}</p>
          </div>
        </div>
      </article>`;
  }
  if (kind === 2) {
    return `
      <article class="wrapped-slide is-poster" data-slide="2">
        <p class="wrapped-kicker">Championship edition</p>
        <h2>Winner's poster</h2>
        <div class="keepsake-frame poster-frame" id="poster-frame">
          ${downloadButtonHtml("Save Poster PNG")}
          <canvas id="winner-poster" class="keepsake-art" width="700" height="1000" aria-label="${esc(house.name)} championship poster"></canvas>
        </div>
        <button type="button" class="gold" id="save-poster">Save Poster PNG</button>
      </article>`;
  }
  if (kind === 3) {
    return `
      <article class="wrapped-slide" data-slide="3">
        <p class="wrapped-kicker">The field</p>
        <h2>Tournament MVP</h2>
        <ol class="wrapped-podium">
          ${recap.top3.map((player, index) => `
            <li class="${index === 0 ? "is-mvp" : ""}" style="--c:${teamById(player.teamId)?.colour || "#e2b43a"}">
              <img src="${player.id === "thatha" ? "assets/cards/thatha-elder-god.png" : `assets/champions/${player.id}.jpg?v=2`}" alt="" width="160" height="160">
              <div>
                <b>${esc(player.name)}</b>
                <span>${esc(player.teamName)} · ${player.points}</span>
              </div>
              ${index === 0 ? `<i class="mvp-crown" aria-hidden="true">♛</i>` : ""}
            </li>`).join("")}
        </ol>
      </article>`;
  }
  if (kind === 4) {
    const gambler = recap.gambler;
    const roster = players();
    return `
      <article class="wrapped-slide" data-slide="4">
        <p class="wrapped-kicker">The table</p>
        <h2>The Gambler</h2>
        ${gambler ? `
          <p class="wrapped-lead">${esc(gambler.name)} · ${gambler.score} on the board</p>
          <p class="hint">${gambler.house ? `${esc(teamById(gambler.house)?.name || "")} stake ${gambler.stake || 0}` : "No house stake"} ${gambler.paid ? `· paid ${gambler.paid}` : ""}</p>
          <ul class="wrapped-squad">
            ${(gambler.squad || []).map((id) => {
              const player = roster.find((item) => item.id === id);
              return `<li><img src="${id === "thatha" ? "assets/cards/thatha-elder-god.png" : `assets/champions/${id}.jpg?v=2`}" alt=""><span>${esc(player?.name || id)}</span></li>`;
            }).join("")}
          </ul>` : `<p class="wrapped-lead">No locked squad yet. The award waits on the table.</p>`}
      </article>`;
  }
  if (kind === 5) {
    return `
      <article class="wrapped-slide" data-slide="5">
        <p class="wrapped-kicker">Yard · Talk · Mind · Lead · Person</p>
        <h2>Category Kings & Queens</h2>
        <ul class="wrapped-cats">
          ${recap.categories.map((row) => `
            <li style="--c:${teamById(row.player.teamId)?.colour || "#e2b43a"}">
              <img src="${row.player.id === "thatha" ? "assets/cards/thatha-elder-god.png" : `assets/champions/${row.player.id}.jpg?v=2`}" alt="" width="72" height="72">
              <div>
                <p>${esc(row.title)}</p>
                <b>${esc(row.player.name)}</b>
                <span>${esc(row.player.teamName)}</span>
              </div>
            </li>`).join("")}
        </ul>
      </article>`;
  }
  if (kind === 6) {
    return `
      <article class="wrapped-slide is-vault" data-slide="6">
        <p class="wrapped-kicker">Twelve family honours, plus two more</p>
        <h2>The Awards Vault</h2>
        <div class="vault-grid">
          ${recap.cards.map((award) => `
            <article class="vault-card keepsake-frame" data-award="${esc(award.id)}" style="--c:${award.house.colour}">
              ${downloadButtonHtml(`Save ${award.title} PNG`)}
              <div class="vault-art" data-art="${esc(award.id)}"></div>
              <b>${esc(award.title)}</b>
              <span>${esc(award.name)}</span>
            </article>`).join("")}
        </div>
      </article>`;
  }
  return `
    <article class="wrapped-slide is-collect" data-slide="7">
      <p class="wrapped-kicker">Personal keepsake</p>
      <h2>Collector cards</h2>
      <p class="wrapped-lead">Tap an award you earned. Tilt the foil. Save the edition.</p>
      <div class="collect-pick">
        ${recap.cards.map((award) => `<button type="button" class="collect-chip" data-collect="${esc(award.id)}" style="--c:${award.house.colour}">${esc(award.title)}</button>`).join("")}
      </div>
      <div class="foil-stage">
        <div class="foil-card keepsake-frame" id="foil-card">
          ${downloadButtonHtml("Save Collectible Card")}
          <div class="foil-shine" aria-hidden="true"></div>
          <div id="foil-art"></div>
        </div>
      </div>
      <p class="hint" id="foil-meta"></p>
      <button type="button" class="gold" id="save-collectible">Save Collectible Card</button>
    </article>`;
}

async function afterSlide(kind) {
  if (!live) return;
  const house = live.recap.winner;
  setHouseTheme(house);
  if (kind === 1) {
    const drum = live.root.querySelector("#wrapped-drum");
    const takeover = live.root.querySelector("#wrapped-takeover");
    const film = live.root.querySelector("#wrapped-film");
    const wait = reduceMotion() ? 200 : 1600;
    live.drumTimer = window.setTimeout(async () => {
      if (!live || live.index !== 1) return;
      drum?.setAttribute("hidden", "");
      takeover?.removeAttribute("hidden");
      const src = filmFor(house.id);
      if (film) {
        film.poster = posterFor(house.id);
        film.src = src;
        film.play().catch(() => {});
      }
      confettiBurst(live.root, house.colour);
    }, wait);
  }
  if (kind === 2) {
    const canvas = live.root.querySelector("#winner-poster");
    const poster = await renderWinnerPoster(live.recap, live.cup, live.spice);
    if (canvas && poster) {
      canvas.width = poster.width;
      canvas.height = poster.height;
      canvas.getContext("2d").drawImage(poster, 0, 0);
    }
    live.posterCanvas = poster;
  }
  if (kind === 6) {
    for (const award of live.recap.cards) {
      const slot = live.root.querySelector(`[data-art="${award.id}"]`);
      paintCardPreview(slot, award);
    }
  }
  if (kind === 7) {
    showCollectible(live.recap.cards[0]);
    bindTilt(live.root.querySelector("#foil-card"));
  }
}

async function showCollectible(award) {
  if (!live || !award) return;
  live.collectible = award;
  const slot = live.root.querySelector("#foil-art");
  const meta = live.root.querySelector("#foil-meta");
  await paintCardPreview(slot, award);
  if (meta) meta.textContent = `${award.title} · ${award.name} · ${award.serial} · ${AWARD_DATE}`;
  live.root.querySelectorAll("[data-collect]").forEach((chip) => {
    chip.classList.toggle("on", chip.dataset.collect === award.id);
  });
}

function go(delta) {
  if (!live) return;
  const next = Math.max(0, Math.min(live.slides - 1, live.index + delta));
  show(next);
}

async function show(index) {
  if (!live) return;
  window.clearTimeout(live.drumTimer);
  stopConfetti();
  live.index = index;
  live.progress = 0;
  live.started = performance.now();
  const stage = live.root.querySelector("#wrapped-stage");
  stage.innerHTML = slideHtml(index);
  stage.querySelector(".wrapped-slide")?.classList.add("is-in");
  paintProgress();
  bindSlide();
  await afterSlide(index);
}

function bindSlide() {
  if (!live) return;
  live.root.querySelector("#save-poster")?.addEventListener("click", (event) => {
    event.stopPropagation();
    savePoster();
  });
  live.root.querySelector("#save-collectible")?.addEventListener("click", (event) => {
    event.stopPropagation();
    if (live.collectible) saveAward(live.collectible);
  });
  live.root.querySelectorAll(".keepsake-dl").forEach((button) => {
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      const card = button.closest("[data-award]");
      if (card) {
        const award = live.recap.cards.find((item) => item.id === card.dataset.award);
        if (award) await saveAward(award);
        return;
      }
      if (button.closest("#poster-frame") || live.index === 2) {
        await savePoster();
        return;
      }
      if (live.collectible) await saveAward(live.collectible);
    });
  });
  live.root.querySelectorAll("[data-award]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target.closest(".keepsake-dl")) return;
      const award = live.recap.cards.find((item) => item.id === card.dataset.award);
      show(7).then(() => showCollectible(award));
    });
  });
  live.root.querySelectorAll("[data-collect]").forEach((chip) => {
    chip.addEventListener("click", (event) => {
      event.stopPropagation();
      const award = live.recap.cards.find((item) => item.id === chip.dataset.collect);
      showCollectible(award);
    });
  });
}

function tick(now) {
  if (!live || live.paused) return;
  live.raf = requestAnimationFrame(tick);
  const elapsed = now - live.started;
  live.progress = Math.min(1, elapsed / SLIDE_MS);
  paintProgress();
  if (live.progress >= 1 && live.index < live.slides - 1 && live.index !== 6 && live.index !== 7) go(1);
}

function pause(on) {
  if (!live) return;
  live.paused = on;
  live.root.classList.toggle("is-paused", on);
  const button = live.root.querySelector("#wrapped-pause");
  if (button) button.textContent = on ? "Play" : "Pause";
  if (!on) {
    live.started = performance.now() - live.progress * SLIDE_MS;
    live.raf = requestAnimationFrame(tick);
  } else cancelAnimationFrame(live.raf);
}

async function shareWrapped() {
  const house = live?.recap?.winner?.name || "Caribbean Estates";
  const text = `${house} — Caribbean Estates 2026 Wrapped. That's a wrap.`;
  try {
    if (navigator.share) await navigator.share({ title: "Caribbean Wrapped", text });
    else await navigator.clipboard.writeText(text);
  } catch { /* share cancelled */ }
}

export function closeWrapped() {
  if (!live) return;
  cancelAnimationFrame(live.raf);
  window.clearTimeout(live.drumTimer);
  stopConfetti();
  const film = live.root.querySelector("#wrapped-film");
  if (film) {
    film.pause();
    film.removeAttribute("src");
  }
  live.root.hidden = true;
  live.root.replaceChildren();
  document.body.classList.remove("wrapped-open");
  live = null;
}

export function wrappedIsOpen() {
  return !!live;
}

export async function openWrapped({ state, cup, spice, preview = false } = {}) {
  closeWrapped();
  const recap = computeAwards(state, cup, spice);
  const stats = recapStats(state, cup, spice);
  let root = document.querySelector("#wrapped-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "wrapped-root";
    document.body.append(root);
  }
  root.hidden = false;
  root.className = "wrapped-root";
  root.innerHTML = `
    <div class="wrapped-progress" aria-hidden="true">
      ${Array.from({ length: 8 }, () => `<span class="wrapped-bar"><i></i></span>`).join("")}
    </div>
    <canvas class="wrapped-confetti" aria-hidden="true"></canvas>
    <div class="wrapped-top">
      <p>${preview ? "Preview · Caribbean Wrapped" : "Caribbean Wrapped"}</p>
      <button type="button" class="wrapped-x" id="wrapped-close" aria-label="Close Wrapped">Close</button>
    </div>
    <div id="wrapped-stage" class="wrapped-stage"></div>
    <div class="wrapped-controls">
      <button type="button" class="ghost" id="wrapped-prev">Prev</button>
      <button type="button" class="ghost" id="wrapped-pause">Pause</button>
      <button type="button" class="gold" id="wrapped-next">Next</button>
      <button type="button" class="ghost" id="wrapped-share">Share</button>
    </div>
    <button type="button" class="wrapped-hit wrapped-hit-prev" aria-label="Previous slide"></button>
    <button type="button" class="wrapped-hit wrapped-hit-next" aria-label="Next slide"></button>
  `;
  document.body.classList.add("wrapped-open");
  live = {
    root,
    recap,
    stats,
    cup,
    spice,
    preview,
    index: 0,
    slides: 8,
    progress: 0,
    paused: false,
    started: performance.now(),
    raf: 0,
    collectible: recap.cards[0]
  };
  setHouseTheme(recap.winner);
  root.querySelector("#wrapped-close").addEventListener("click", closeWrapped);
  root.querySelector("#wrapped-prev").addEventListener("click", () => go(-1));
  root.querySelector("#wrapped-next").addEventListener("click", () => go(1));
  root.querySelector("#wrapped-pause").addEventListener("click", () => pause(!live.paused));
  root.querySelector("#wrapped-share").addEventListener("click", shareWrapped);
  root.querySelector(".wrapped-hit-prev").addEventListener("click", () => go(-1));
  root.querySelector(".wrapped-hit-next").addEventListener("click", () => go(1));
  let hold = 0;
  root.addEventListener("pointerdown", () => {
    hold = window.setTimeout(() => pause(true), 220);
  });
  root.addEventListener("pointerup", () => window.clearTimeout(hold));
  let startX = 0;
  root.addEventListener("touchstart", (event) => {
    startX = event.changedTouches[0].clientX;
  }, { passive: true });
  root.addEventListener("touchend", (event) => {
    const dx = event.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
  }, { passive: true });
  await show(0);
  if (!reduceMotion()) live.raf = requestAnimationFrame(tick);
  else live.progress = 1;
  paintProgress();
  await loadArt(recap.winner.crest);
}

export function houseAwardsHtml(state, cup, spice) {
  const recap = computeAwards(state, cup, spice);
  return `
    <section class="house-vault" aria-labelledby="house-vault-title">
      <h2 id="house-vault-title" class="section-title">House awards</h2>
      <p class="hint">Museum-grade collector cards from this weekend. One tap saves a high-res PNG.</p>
      <div class="vault-grid">
        ${recap.cards.map((award) => `
          <article class="vault-card keepsake-frame" data-house-award="${esc(award.id)}" style="--c:${award.house.colour}">
            ${downloadButtonHtml(`Save ${award.title} PNG`)}
            <div class="vault-art" data-house-art="${esc(award.id)}"></div>
            <b>${esc(award.title)}</b>
            <span>${esc(award.name)}</span>
          </article>`).join("")}
      </div>
    </section>`;
}

export async function bindHouseAwards(root, state, cup, spice) {
  const recap = computeAwards(state, cup, spice);
  for (const award of recap.cards) {
    const slot = root.querySelector(`[data-house-art="${award.id}"]`);
    if (slot) paintCardPreview(slot, award);
  }
  root.querySelectorAll("[data-house-award]").forEach((card) => {
    const award = recap.cards.find((item) => item.id === card.dataset.houseAward);
    card.querySelector(".keepsake-dl")?.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (award) await saveAward(award);
    });
    card.addEventListener("click", async (event) => {
      if (event.target.closest(".keepsake-dl")) return;
      if (!award) return;
      openCollectibleDialog(award);
    });
  });
}

async function openCollectibleDialog(award) {
  let dialog = document.querySelector("#collectible-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "collectible-dialog";
    dialog.setAttribute("closedby", "any");
    document.body.append(dialog);
  }
  dialog.innerHTML = `
    <div class="foil-stage">
      <div class="foil-card keepsake-frame" id="house-foil-card">
        ${downloadButtonHtml("Save Collectible Card")}
        <div class="foil-shine" aria-hidden="true"></div>
        <div id="house-foil-art"></div>
      </div>
    </div>
    <p class="hint">${esc(award.title)} · ${esc(award.name)} · ${esc(award.serial)}</p>
    <form method="dialog" class="actions">
      <button type="button" class="gold" id="house-save-card">Save Collectible Card</button>
      <button class="ghost" value="close">Close</button>
    </form>`;
  bindTilt(dialog.querySelector("#house-foil-card"));
  await paintCardPreview(dialog.querySelector("#house-foil-art"), award);
  dialog.querySelector("#house-foil-card .keepsake-dl")?.addEventListener("click", (event) => {
    event.preventDefault();
    saveAward(award);
  });
  dialog.querySelector("#house-save-card")?.addEventListener("click", () => saveAward(award));
  if (!dialog.open) dialog.showModal();
}

export { computeAwards, recapStats };
