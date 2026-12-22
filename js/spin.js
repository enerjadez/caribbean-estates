const LETTERS = ["A", "B", "C", "D", "E"];

function buzz(pattern) {
  try {
    if (navigator.userActivation?.isActive) navigator.vibrate?.(pattern);
  } catch {
    /* silent fallback */
  }
}

function tagText(tag) {
  return String(tag || "").replace(/-/g, " ");
}

function vibeTags(game) {
  const preferred = ["silly", "no-props", "all-ages", "quick", "chill", "chaos", "creative", "physical", "team", "1v1"];
  const tags = game.tags || [];
  const picked = preferred.filter((tag) => tags.includes(tag)).slice(0, 2);
  if (picked.length) return picked;
  return tags.slice(0, 2);
}

function propsLine(game) {
  const tags = game.tags || [];
  if (tags.includes("no-props")) return "No props";
  if (tags.includes("outdoor") && tags.includes("indoor")) return "Indoor or outdoor";
  if (tags.includes("outdoor")) return "Outdoor";
  if (tags.includes("indoor")) return "Indoor";
  return "Whatever the house has";
}

function playersLine(game) {
  const tags = game.tags || [];
  if (tags.includes("1v1")) return "Head to head";
  if (tags.includes("team")) return "Teams";
  if (game.pick) return "Pick who played";
  return "Whole house can join";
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
  const blip = (freq, peak, dur) => {
    const audio = unlock();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  };
  return {
    unlock,
    tick() { blip(920, 0.035, 0.04); },
    lock() { blip(640, 0.05, 0.07); },
    done() {
      blip(523.25, 0.04, 0.18);
      setTimeout(() => blip(783.99, 0.035, 0.22), 70);
    }
  };
}

export function mountSpin(hooks) {
  const dialog = document.querySelector("#spin-dialog");
  const slots = document.querySelector("#spin-slots");
  const detail = document.querySelector("#spin-detail");
  const status = document.querySelector("#spin-status");
  const scopeFilter = document.querySelector("#spin-scope-filter");
  const scopeAll = document.querySelector("#spin-scope-all");
  const scopeRoot = document.querySelector(".spin-scope");
  let scopeStarred = document.querySelector("#spin-scope-starred");
  if (scopeRoot && !scopeStarred) {
    scopeStarred = document.createElement("button");
    scopeStarred.type = "button";
    scopeStarred.className = "chip";
    scopeStarred.id = "spin-scope-starred";
    scopeStarred.hidden = true;
    scopeStarred.textContent = "Spin Starred Only";
    scopeRoot.append(scopeStarred);
  }
  const again = document.querySelector("#spin-again");
  if (!dialog || !slots || !detail) return { open() {} };

  const audio = makeAudio();
  const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let scope = "all";
  let spinning = false;
  let timers = [];
  let picks = [];
  let detailGame = null;

  const currentPool = () => {
    const filtered = hooks.filtered() || [];
    const all = hooks.all() || [];
    const starred = hooks.starred?.() || [];
    if (scope === "starred" && starred.length) return starred;
    if (scope === "all" || !filtered.length) return all;
    return filtered;
  };

  const clearTimers = () => {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
  };

  const paintScope = () => {
    const filtered = hooks.filtered() || [];
    const all = hooks.all() || [];
    const starred = hooks.starred?.() || [];
    const filterActive = filtered.length > 0 && filtered.length !== all.length;
    if (scopeFilter) {
      scopeFilter.disabled = !filterActive;
      scopeFilter.hidden = !filterActive;
      scopeFilter.classList.toggle("on", scope === "filter" && filterActive);
      scopeFilter.textContent = "Current Filter";
    }
    if (scopeStarred) {
      scopeStarred.hidden = starred.length === 0;
      scopeStarred.classList.toggle("on", scope === "starred" && starred.length > 0);
      scopeStarred.textContent = `Spin Starred Only (${starred.length})`;
    }
    if (scopeAll) {
      scopeAll.classList.toggle("on", scope === "all" || (!filterActive && scope !== "starred"));
      scopeAll.textContent = `All ${all.length} Games`;
    }
  };

  const setStatus = (text) => {
    if (status) status.textContent = text;
  };

  const showList = () => {
    detail.hidden = true;
    detail.replaceChildren();
    slots.hidden = false;
    detailGame = null;
  };

  const renderIdleSlots = () => {
    slots.replaceChildren();
    LETTERS.forEach((letter) => {
      const tile = document.createElement("div");
      tile.className = "spin-tile is-idle";
      tile.innerHTML = `<span class="spin-letter">${letter}</span><b>Ready</b>`;
      slots.append(tile);
    });
  };

  const renderLocked = (games) => {
    picks = games;
    slots.replaceChildren();
    games.forEach((game, index) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "spin-tile is-locked";
      tile.dataset.spinPick = game.id;
      const letter = document.createElement("span");
      letter.className = "spin-letter";
      letter.textContent = LETTERS[index];
      const copy = document.createElement("span");
      copy.className = "spin-copy";
      const title = document.createElement("b");
      title.textContent = game.name;
      const tags = document.createElement("span");
      tags.className = "spin-pills";
      vibeTags(game).forEach((tag) => {
        const pill = document.createElement("i");
        pill.textContent = tagText(tag);
        tags.append(pill);
      });
      copy.append(title, tags);
      const chev = document.createElement("span");
      chev.className = "spin-chev";
      chev.setAttribute("aria-hidden", "true");
      chev.textContent = "›";
      tile.append(letter, copy, chev);
      if (hooks.toggleStar) {
        const star = document.createElement("button");
        star.type = "button";
        star.className = "spin-star";
        star.dataset.star = game.id;
        const on = !!hooks.isStarred?.(game.id);
        star.setAttribute("aria-pressed", on ? "true" : "false");
        star.setAttribute("aria-label", `${on ? "Unstar" : "Star"} ${game.name}`);
        star.textContent = on ? "★" : "☆";
        tile.append(star);
      }
      slots.append(tile);
    });
    again?.removeAttribute("hidden");
    setStatus("Tap a tile for the rules.");
  };

  const openDetail = (game) => {
    if (!game) return;
    detailGame = game;
    slots.hidden = true;
    detail.hidden = false;
    detail.replaceChildren();
    const back = document.createElement("button");
    back.type = "button";
    back.className = "spin-back";
    back.id = "spin-back";
    back.textContent = "← Back";
    const kicker = document.createElement("p");
    kicker.className = "kicker";
    kicker.textContent = game.group;
    const title = document.createElement("h3");
    title.textContent = game.name;
    const rules = document.createElement("p");
    rules.className = "spin-rules";
    rules.textContent = game.how || game.about || game.blurb || "";
    const meta = document.createElement("ul");
    meta.className = "spin-meta";
    const lines = [];
    [propsLine(game), playersLine(game), ...(game.tags || []).slice(0, 4).map(tagText)].forEach((line) => {
      const key = String(line).toLowerCase();
      if (!lines.some((item) => item.toLowerCase() === key)) lines.push(line);
    });
    lines.slice(0, 5).forEach((line) => {
      const item = document.createElement("li");
      item.textContent = line;
      meta.append(item);
    });
    const play = document.createElement("button");
    play.type = "button";
    play.className = "spin-play";
    play.id = "spin-jump";
    play.textContent = "Play / Jump to Game";
    const star = document.createElement("button");
    star.type = "button";
    star.className = "star-btn";
    star.dataset.star = game.id;
    const on = !!hooks.isStarred?.(game.id);
    star.setAttribute("aria-pressed", on ? "true" : "false");
    star.setAttribute("aria-label", `${on ? "Unstar" : "Star"} ${game.name}`);
    star.textContent = on ? "★" : "☆";
    detail.append(back, kicker, title, rules, meta, star, play);
    setStatus("");
  };

  const pickFive = (pool) => {
    const unique = [...pool];
    const chosen = [];
    while (chosen.length < 5 && unique.length) {
      const index = Math.floor(Math.random() * unique.length);
      chosen.push(unique.splice(index, 1)[0]);
    }
    while (chosen.length < 5 && pool.length) chosen.push(pool[Math.floor(Math.random() * pool.length)]);
    return chosen;
  };

  const spin = () => {
    if (spinning) return;
    const pool = currentPool();
    if (pool.length < 1) {
      setStatus("No games in this pool.");
      return;
    }
    audio.unlock();
    clearTimers();
    showList();
    again?.setAttribute("hidden", "");
    picks = pickFive(pool);
    spinning = true;
    setStatus("Shuffling five games…");
    slots.replaceChildren();

    const names = pool.map((game) => game.name);
    LETTERS.forEach((letter, index) => {
      const tile = document.createElement("div");
      tile.className = "spin-tile is-spinning";
      tile.innerHTML = `<span class="spin-letter">${letter}</span><b></b>`;
      slots.append(tile);
      const label = tile.querySelector("b");
      const lockAt = reduce() ? 80 : 1100 + index * 70;
      const started = performance.now();
      const shuffle = () => {
        if (!spinning) return;
        const elapsed = performance.now() - started;
        if (elapsed >= lockAt) {
          tile.classList.remove("is-spinning");
          tile.classList.add("is-locked", "is-flash");
          label.textContent = picks[index].name;
          audio.lock();
          buzz(8);
          timers.push(setTimeout(() => tile.classList.remove("is-flash"), 220));
          if (index === LETTERS.length - 1) {
            spinning = false;
            audio.done();
            renderLocked(picks);
          }
          return;
        }
        label.textContent = names[Math.floor(Math.random() * names.length)];
        audio.tick();
        const pace = 42 + (elapsed / lockAt) * 90;
        timers.push(setTimeout(shuffle, pace));
      };
      timers.push(setTimeout(shuffle, index * 30));
    });
  };

  const open = () => {
    const filtered = hooks.filtered() || [];
    const all = hooks.all() || [];
    const starred = hooks.starred?.() || [];
    scope = starred.length && filtered.length === starred.length ? "starred"
      : filtered.length && filtered.length !== all.length ? "filter"
      : "all";
    paintScope();
    showList();
    renderIdleSlots();
    if (!dialog.open) dialog.showModal();
    audio.unlock();
    spin();
  };

  scopeFilter?.addEventListener("click", () => {
    if (spinning) return;
    scope = "filter";
    paintScope();
  });
  scopeAll?.addEventListener("click", () => {
    if (spinning) return;
    scope = "all";
    paintScope();
  });
  scopeStarred?.addEventListener("click", () => {
    if (spinning) return;
    if (!(hooks.starred?.() || []).length) return;
    scope = "starred";
    paintScope();
  });
  again?.addEventListener("click", () => spin());
  slots.addEventListener("click", (event) => {
    const star = event.target.closest("[data-star]");
    if (star) {
      event.preventDefault();
      event.stopPropagation();
      hooks.toggleStar?.(star.dataset.star);
      const on = !!hooks.isStarred?.(star.dataset.star);
      star.setAttribute("aria-pressed", on ? "true" : "false");
      star.textContent = on ? "★" : "☆";
      paintScope();
      return;
    }
    const tile = event.target.closest("[data-spin-pick]");
    if (!tile || spinning) return;
    const game = picks.find((item) => item.id === tile.dataset.spinPick) || hooks.find?.(tile.dataset.spinPick);
    openDetail(game);
  });
  detail.addEventListener("click", (event) => {
    const star = event.target.closest("[data-star]");
    if (star) {
      hooks.toggleStar?.(star.dataset.star);
      if (detailGame) openDetail(hooks.find?.(detailGame.id) || detailGame);
      paintScope();
      return;
    }
    if (event.target.closest("#spin-back")) {
      showList();
      renderLocked(picks);
      return;
    }
    if (event.target.closest("#spin-jump") && detailGame) hooks.jump(detailGame.id);
  });
  dialog.addEventListener("close", () => {
    spinning = false;
    clearTimers();
  });

  return { open };
}
