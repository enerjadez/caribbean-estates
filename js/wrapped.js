import { players, teamById } from "./house.js?v=15";
import {
  computeAwards, recapStats, renderCollectorCard, renderWinnerPoster,
  downloadCanvas, downloadButtonHtml, loadArt, awardArtSrc, awardFileName, AWARD_DATE
} from "./awards.js?v=5";

const SLIDE_MS = 9000;

let live = null;
let viewerAward = null;
let viewerBound = false;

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

function portraitSrc(player) {
  if (!player) return "";
  return player.id === "thatha" ? "assets/cards/thatha-elder-god.png" : `assets/champions/${player.id}.jpg?v=2`;
}

function awardImgHtml(award, className = "vault-photo") {
  const src = awardArtSrc(award);
  return `<img class="${className}" src="${esc(src)}" alt="${esc(award.title)} trophy" width="1024" height="1024" decoding="async">`;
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
  const bits = Array.from({ length: 48 }, () => ({
    x: canvas.clientWidth / 2,
    y: canvas.clientHeight * 0.35,
    vx: (Math.random() - 0.5) * 12,
    vy: -5 - Math.random() * 8,
    g: 0.18 + Math.random() * 0.12,
    s: 3 + Math.random() * 5,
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
    if (frame < 70) live.confettiFrame = requestAnimationFrame(tick);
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

async function saveAward(award) {
  const canvas = await renderCollectorCard(award);
  await downloadCanvas(canvas, awardFileName(award));
}

async function savePoster() {
  if (!live) return;
  const canvas = await renderWinnerPoster(live.recap, live.cup, live.spice);
  await downloadCanvas(canvas, `${live.recap.winner.name} Champions 2026.png`);
}

function vaultCardHtml(award, attr) {
  return `
    <article class="vault-card" ${attr}="${esc(award.id)}" style="--c:${award.house.colour}" tabindex="0" role="button" aria-label="${esc(award.title)}, ${esc(award.name)}">
      <div class="vault-stage">
        <div class="vault-tools">${downloadButtonHtml(`Save ${award.title} PNG`)}</div>
        ${awardImgHtml(award)}
      </div>
      <div class="vault-plaque">
        <b>${esc(award.title)}</b>
        <span>${esc(award.name)}</span>
      </div>
    </article>`;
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
          <div class="wrapped-champ-copy">
            <p class="wrapped-kicker">${esc(house.name)}</p>
            <h2>Champions</h2>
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
          <div class="vault-tools">${downloadButtonHtml("Save Poster PNG")}</div>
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
              <img src="${portraitSrc(player)}" alt="" width="160" height="160">
              <div>
                <b>${esc(player.name)}</b>
                <span>${esc(player.teamName)} · ${player.points}</span>
              </div>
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
              return `<li><img src="${id === "thatha" ? "assets/cards/thatha-elder-god.png" : `assets/champions/${id}.jpg?v=2`}" alt="" width="72" height="72"><span>${esc(player?.name || id)}</span></li>`;
            }).join("")}
          </ul>` : `<p class="wrapped-lead">No locked squad yet. The award waits on the table.</p>`}
      </article>`;
  }
  if (kind === 5) {
    return `
      <article class="wrapped-slide" data-slide="5">
        <p class="wrapped-kicker">Yard · Talk · Mind · Lead · Person</p>
        <h2>Category honours</h2>
        <ul class="wrapped-cats">
          ${recap.categories.map((row) => `
            <li style="--c:${teamById(row.player.teamId)?.colour || "#e2b43a"}">
              <img src="${portraitSrc(row.player)}" alt="" width="72" height="72">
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
        <p class="wrapped-kicker">Fourteen honours</p>
        <h2>The Awards Vault</h2>
        <div class="vault-grid">
          ${recap.cards.map((award) => vaultCardHtml(award, "data-award")).join("")}
        </div>
      </article>`;
  }
  return `
    <article class="wrapped-slide is-collect" data-slide="7">
      <p class="wrapped-kicker">Personal keepsake</p>
      <h2>Collector cards</h2>
      <div class="collect-pick" role="listbox" aria-label="Awards">
        ${recap.cards.map((award) => `<button type="button" class="collect-chip" data-collect="${esc(award.id)}" style="--c:${award.house.colour}">${esc(award.title)}</button>`).join("")}
      </div>
      <div class="foil-stage">
        <div class="foil-card keepsake-frame" id="foil-card">
          <div class="vault-tools">${downloadButtonHtml("Save Collectible Card")}</div>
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
  if (kind === 7) showCollectible(live.recap.cards[0]);
}

function showCollectible(award) {
  if (!live || !award) return;
  live.collectible = award;
  const slot = live.root.querySelector("#foil-art");
  const meta = live.root.querySelector("#foil-meta");
  if (slot) slot.innerHTML = awardImgHtml(award, "collect-photo");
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
    const open = () => {
      const award = live.recap.cards.find((item) => item.id === card.dataset.award);
      if (award) openCollectibleDialog(award);
    };
    card.addEventListener("click", (event) => {
      if (event.target.closest(".keepsake-dl")) return;
      open();
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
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

function onWrappedKey(event) {
  if (!live) return;
  if (document.querySelector("#collectible-dialog")?.open) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeWrapped();
  } else if (event.key === "ArrowRight") go(1);
  else if (event.key === "ArrowLeft") go(-1);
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
  window.removeEventListener("keydown", onWrappedKey);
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
  window.addEventListener("keydown", onWrappedKey);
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
      <p class="hint">Fourteen collector pieces from this weekend.</p>
      <div class="vault-grid">
        ${recap.cards.map((award) => vaultCardHtml(award, "data-house-award")).join("")}
      </div>
    </section>`;
}

export async function bindHouseAwards(root, state, cup, spice) {
  const recap = computeAwards(state, cup, spice);
  root.querySelectorAll("[data-house-award]").forEach((card) => {
    const award = recap.cards.find((item) => item.id === card.dataset.houseAward);
    card.querySelector(".keepsake-dl")?.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (award) await saveAward(award);
    });
    const open = () => {
      if (award) openCollectibleDialog(award);
    };
    card.addEventListener("click", (event) => {
      if (event.target.closest(".keepsake-dl")) return;
      open();
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });
  });
}

function unlockViewerScroll() {
  document.body.classList.remove("award-viewer-open");
}

function ensureViewer() {
  let dialog = document.querySelector("#collectible-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "collectible-dialog";
    dialog.className = "award-viewer";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "award-viewer-title");
    document.body.append(dialog);
  }
  if (!viewerBound) {
    viewerBound = true;
    dialog.addEventListener("close", unlockViewerScroll);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      dialog.close();
    });
  }
  return dialog;
}

async function openCollectibleDialog(award) {
  if (!award) return;
  viewerAward = award;
  const dialog = ensureViewer();
  dialog.innerHTML = `
    <button type="button" class="award-viewer-x" id="award-viewer-close" aria-label="Close award">×</button>
    <div class="award-viewer-stage">
      <div class="vault-tools">${downloadButtonHtml(`Save ${award.title} PNG`)}</div>
      ${awardImgHtml(award, "award-viewer-photo")}
    </div>
    <div class="award-viewer-plaque">
      <p class="wrapped-kicker">${esc(award.kicker)}</p>
      <h2 id="award-viewer-title">${esc(award.title)}</h2>
      <p class="award-viewer-name">${esc(award.name)}</p>
      <p class="hint">${esc(award.house.name)} · ${esc(award.serial)} · ${esc(AWARD_DATE)}</p>
    </div>
    <div class="actions award-viewer-actions">
      <button type="button" class="gold" id="house-save-card">Save PNG</button>
      <button type="button" class="ghost" id="award-viewer-dismiss">Close</button>
    </div>`;
  dialog.querySelector("#award-viewer-close")?.addEventListener("click", () => dialog.close());
  dialog.querySelector("#award-viewer-dismiss")?.addEventListener("click", () => dialog.close());
  dialog.querySelector(".keepsake-dl")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (viewerAward) saveAward(viewerAward);
  });
  dialog.querySelector("#house-save-card")?.addEventListener("click", () => {
    if (viewerAward) saveAward(viewerAward);
  });
  document.body.classList.add("award-viewer-open");
  if (!dialog.open) dialog.showModal();
  dialog.querySelector("#award-viewer-close")?.focus();
}

export { computeAwards, recapStats };
