import { teams, players, teamById } from "./house.js?v=14";
import { formatPoints } from "./score.js";
import {
  BANK, SQUAD, cardMeta, isLocked, countdown, playerFantasy, spent, cleanBettor, rollPack, standings, mvpOf, scoreOf
} from "./league.js?v=1";
import { mountPack, stopPack } from "./tokens.js?v=13";

const ME = "ce-bettor";

export function currentEmail() {
  try {
    return localStorage.getItem(ME) || "";
  } catch {
    return "";
  }
}

function remember(email) {
  try {
    localStorage.setItem(ME, email);
  } catch { /* private mode */ }
}

function person(id) {
  return players().find((player) => player.id === id);
}

function rarityName(id) {
  const rarity = cardMeta(id).rarity;
  if (rarity === "ultra") return "Ultra rare";
  if (rarity === "s") return "S";
  if (rarity === "rare") return "Rare";
  if (rarity === "elder") return "Elder";
  if (rarity === "wild") return "Wild";
  return "Common";
}

function teamColour(id) {
  return teamById(id)?.colour || "#e2b43a";
}

export function betsHtml(state, cup, spice, esc) {
  const fantasy = playerFantasy(state);
  const rows = standings(state, fantasy, cup, spice);
  const email = currentEmail();
  const me = state.league?.bettors?.[email] || null;
  const locked = isLocked();
  const clock = countdown();
  const clockText = locked
    ? "Closed Boxing Day at 10:00."
    : clock
      ? `Boxing Day 10:00 · ${clock.days}d ${clock.hours}h ${clock.minutes}m`
      : "Closes Boxing Day at 10:00.";
  const mine = me ? scoreOf(me, fantasy, state, cup, spice) : null;
  const hand = me ? me.squad.map((id) => {
    const player = person(id);
    const meta = cardMeta(id);
    const points = fantasy.totals[id] || 0;
    return `
      <article class="player-card" data-rarity="${meta.rarity}" style="--c:${teamColour(player.teamId)}">
        <img src="${esc(teamById(player.teamId).crest)}" alt="" width="256" height="160" loading="lazy">
        <div>
          <p>${esc(rarityName(id))}</p>
          <h3>${esc(player.name)}</h3>
          ${Math.round(points) ? `<b>${esc(formatPoints(Math.round(points)))}</b>` : ""}
          ${locked ? "" : `<button type="button" data-release="${id}">Release</button>`}
        </div>
      </article>`;
  }).join("") : "";
  const houses = teams.map((team) => {
    const on = me?.house === team.id;
    return `<button type="button" class="crest-bet${on ? " on" : ""}" data-house="${team.id}" aria-pressed="${on ? "true" : "false"}" style="--c:${team.colour}">
      <img src="${esc(team.crest)}" alt="" width="128" height="128">
      <b>${esc(team.name)}</b>
    </button>`;
  }).join("");
  const cloth = teams.map((team) => `
    <section class="house-mint">
      <header>
        <img src="${esc(team.crest)}" alt="" width="88" height="88">
        <h3>${esc(team.name)}</h3>
      </header>
      <div class="mint">
        ${team.players.map((player) => {
          const meta = cardMeta(player.id);
          const held = me?.squad?.includes(player.id);
          const points = fantasy.totals[player.id] || 0;
          return `<button type="button" class="mint-card" data-sign="${player.id}" data-rarity="${meta.rarity}" aria-pressed="${held ? "true" : "false"}" style="--c:${team.colour}">
            <img src="${esc(team.crest)}" alt="" width="320" height="200" loading="lazy">
            <span>
              <b>${esc(player.name)}</b>
              <i>${esc(rarityName(player.id))} · ${meta.price}</i>
              ${Math.round(points) ? `<em>${esc(formatPoints(Math.round(points)))}</em>` : ""}
            </span>
          </button>`;
        }).join("")}
      </div>
    </section>`).join("");
  const board = rows.length
    ? `<ol class="ledger">${rows.map((row, index) => {
        const names = row.squad.map((id) => person(id)?.name).filter(Boolean);
        const house = row.house ? teamById(row.house)?.name : "";
        const backed = [names.join(", "), house && row.stake ? `${house} ×${row.stake}` : ""].filter(Boolean).join(" · ");
        return `<li><i>${index + 1}</i><span><b>${esc(row.name)}</b>${backed ? `<small>${esc(backed)}</small>` : ""}</span><strong>${row.score}</strong></li>`;
      }).join("")}</ol>`
    : `<div class="ledger ledger-empty"><p>The cloth is clear.</p></div>`;
  const seated = me ? `
    <div class="bet-strip">
      <p><b>${esc(me.name)}</b><span>${BANK - spent(me)} left · ${me.squad.length}/${SQUAD} on the side</span></p>
      <p class="bet-score"><b>${mine.points}</b><span>score</span></p>
    </div>` : "";
  const sit = me ? "" : `
    <details class="sit-drawer" id="sit-drawer">
      <summary>Sit down</summary>
      <form id="bet-join">
        <div class="field">
          <label for="bet-email">Email</label>
          <input id="bet-email" name="email" type="email" autocomplete="username" inputmode="email" required maxlength="80">
        </div>
        <div class="field">
          <label for="bet-name">Name on the board</label>
          <input id="bet-name" name="name" type="text" autocomplete="name" required maxlength="24" enterkeyhint="done">
        </div>
        <p class="hint">The board shows the name. The email only brings this side back on another phone. Ten points.</p>
        <button class="gold" type="submit">Sit down</button>
        <p id="bet-error" class="pin-error" role="alert" hidden></p>
      </form>
    </details>`;
  const stake = [1, 2, 3].map((value) => {
    const on = me?.stake === value;
    return `<button type="button" data-stake="${value}" aria-pressed="${on ? "true" : "false"}">${value}</button>`;
  }).join("");
  return `
    <section class="felt" aria-labelledby="bets-title">
      <header class="felt-top">
        <h2 id="bets-title">The table</h2>
        <p id="bet-clock">${esc(clockText)}</p>
      </header>
      <div class="pack-stage">
        <canvas id="pack-canvas" aria-hidden="true"></canvas>
        <div id="pack-plain" class="pack-plain" hidden>
          <p id="pack-plain-name"></p>
        </div>
      </div>
      <div class="felt-actions">
        <button type="button" class="gold" id="pack-open">Open a pack</button>
        <button type="button" class="ghost" id="finale-open">${locked ? "The awards" : "Preview the night"}</button>
      </div>
      <p id="bet-status" class="hint" role="status"></p>
      <div id="pack-reveal" class="pack-reveal" hidden>
        <p id="pack-reveal-copy"></p>
        <div class="actions">
          <button type="button" class="gold" id="pack-sign">Sign</button>
          <button type="button" class="ghost" id="pack-skip">Leave it</button>
        </div>
      </div>
      ${seated}
      <h3>The houses</h3>
      <p class="hint">One house. Stake 1, 2, or 3. If they take the cup, the stake pays four to one.</p>
      <div class="crest-bets">${houses}</div>
      <div class="stake-row" role="group" aria-label="Stake">${stake}</div>
      ${me ? `<h3>Your side</h3>${hand ? `<div class="hand">${hand}</div>` : `<p class="hint">Your side is empty. Open a pack, or take a card below.</p>`}` : ""}
      <h3>The cards</h3>
      ${cloth}
      <h3>The board</h3>
      ${board}
      ${sit}
    </section>`;
}

export function finaleHtml(state, cup, spice, esc) {
  const fantasy = playerFantasy(state);
  const rows = standings(state, fantasy, cup, spice);
  const mvp = mvpOf(fantasy);
  const awardTeam = state.award?.winner && teamById(state.award.winner);
  const ordered = [...teams].sort((a, b) => (cup[b.id] - cup[a.id]) || (spice[b.id] - spice[a.id]) || a.name.localeCompare(b.name));
  const leader = (cup[ordered[0].id] || 0) > 0 ? ordered[0] : null;
  const tied = leader && ordered[1] && cup[leader.id] === cup[ordered[1].id] && spice[leader.id] === spice[ordered[1].id];
  const champ = awardTeam || (!tied ? leader : null);
  const gamblerTied = rows[0] && rows[1] && rows[0].score === rows[1].score && rows[0].score > 0;
  const gambler = rows[0] && rows[0].score > 0 && !gamblerTied ? rows[0] : null;
  const field = [...players()]
    .map((player) => ({ ...player, points: Math.round(fantasy.totals[player.id] || 0) }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .slice(0, 5);
  const poster = champ ? `assets/gifts/${champ.id}-poster.jpg?v=2` : "assets/veranda.jpg";
  return `
    <div class="finale-hero">
      <img src="${poster}" alt="" width="720" height="1280">
      <div>
        <p>${champ ? "The cup" : "Boxing Day"}</p>
        <h2 id="finale-title">${champ ? esc(champ.name) : "The night"}</h2>
        <p>${champ ? "takes the cup." : tied ? "The cup is shared." : "The cup is still waiting."}</p>
      </div>
    </div>
    <div class="finale-awards">
      <article>
        <p>MVP</p>
        <h3>${mvp.length ? esc(mvp.map((player) => player.name).join(" and ")) : "Still quiet"}</h3>
        <p>${mvp.length ? `${esc(mvp.map((player) => player.teamName).filter((name, index, list) => list.indexOf(name) === index).join(", "))} · ${mvp[0].points}` : "Play a game and the field starts scoring."}</p>
      </article>
      <article class="is-gambler">
        <p>The Gambler</p>
        <h3>${gambler ? esc(gambler.name) : gamblerTied ? "Shared" : "No score yet"}</h3>
        <p>${gambler ? `${gambler.score} on the board` : gamblerTied ? `${esc(rows[0].name)} and ${esc(rows[1].name)} are level on ${rows[0].score}.` : "The award waits until a side scores."}</p>
      </article>
    </div>
    <h3>The board</h3>
    ${rows.length ? `<ol class="ledger">${rows.map((row) => `<li><span><b>${esc(row.name)}</b></span><strong>${row.score}</strong></li>`).join("")}</ol>` : `<div class="ledger ledger-empty"><p>The cloth is clear.</p></div>`}
    <h3>On the field</h3>
    <ol class="ledger">${field.map((player) => `<li><span><b>${esc(player.name)}</b><small>${esc(player.teamName)}</small></span><strong>${player.points}</strong></li>`).join("")}</ol>`;
}

export function bindBets(root, state, hooks) {
  stopPack();
  const canvas = root.querySelector("#pack-canvas");
  const scene = canvas ? mountPack(canvas) : null;
  const status = root.querySelector("#bet-status");
  const reveal = root.querySelector("#pack-reveal");
  const plain = root.querySelector("#pack-plain");
  let pulled = null;
  const say = (text) => {
    if (status) status.textContent = text || "";
  };
  const save = () => {
    hooks.save();
    hooks.publish();
    hooks.render();
  };
  const askSeat = () => {
    const drawer = root.querySelector("#sit-drawer");
    if (drawer) drawer.open = true;
    drawer?.querySelector("#bet-email")?.focus();
    say("Sit down when you want a side. The cards stay up either way.");
  };
  root.querySelector("#bet-join")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") || "").trim().toLowerCase();
    const name = String(data.get("name") || "").replace(/\s+/g, " ").trim().slice(0, 24);
    const error = root.querySelector("#bet-error");
    const fail = (message) => {
      if (!error) return;
      error.hidden = false;
      error.textContent = message;
    };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fail("Use an email address.");
      return;
    }
    if (!name) {
      fail("Add the name people should see.");
      return;
    }
    state.league = state.league || { bettors: {} };
    if (!state.league.bettors[email]) {
      if (isLocked()) {
        fail("The table closed on Boxing Day at 10:00.");
        return;
      }
      state.league.bettors[email] = { name, squad: [], house: null, stake: 0, at: new Date().toISOString() };
    } else if (!isLocked() && name !== state.league.bettors[email].name) {
      state.league.bettors[email].name = name;
      state.league.bettors[email].at = new Date().toISOString();
    }
    remember(email);
    save();
  });
  const me = () => {
    const email = currentEmail();
    return email ? state.league?.bettors?.[email] : null;
  };
  const write = (next, reject) => {
    if (isLocked()) {
      say("The table closed on Boxing Day at 10:00.");
      return;
    }
    const email = currentEmail();
    const current = me();
    if (!email || !current) {
      askSeat();
      return;
    }
    next.at = new Date().toISOString();
    const clean = cleanBettor(next);
    if (!clean || spent(clean) > BANK || clean.squad.length > SQUAD) {
      say(reject || "That does not fit in the ten points.");
      return;
    }
    state.league.bettors[email] = clean;
    save();
  };
  const showPull = (id) => {
    const player = person(id);
    const meta = cardMeta(id);
    pulled = id;
    if (reveal) reveal.hidden = false;
    const copy = root.querySelector("#pack-reveal-copy");
    const held = me()?.squad?.includes(id);
    const price = meta.price;
    const left = me() ? BANK - spent(me()) : null;
    if (copy) {
      copy.textContent = held
        ? `${player.name} is already on your side. ${meta.line}`
        : left == null
          ? `${player.name}, ${player.teamName}. ${rarityName(id)}. ${meta.line}`
          : `${player.name}, ${player.teamName}. ${rarityName(id)}. ${meta.line} Costs ${price}. You have ${left} left.`;
    }
    const sign = root.querySelector("#pack-sign");
    if (sign) {
      sign.hidden = held;
      sign.textContent = me() ? `Sign ${player.name}` : "Sit down to keep them";
    }
    if (plain) {
      plain.hidden = Boolean(scene);
      plain.style.setProperty("--c", teamColour(player.teamId));
      const name = root.querySelector("#pack-plain-name");
      if (name) name.textContent = player.name;
    }
  };
  root.querySelector("#pack-open")?.addEventListener("click", () => {
    if (isLocked()) {
      say("The table closed on Boxing Day at 10:00.");
      return;
    }
    const id = rollPack(me()?.squad || []);
    const player = person(id);
    const color = teamColour(player.teamId);
    if (reveal) reveal.hidden = true;
    const finish = () => showPull(id);
    const label = `${rarityName(id)}\n${player.name}`;
    if (scene) scene.open(Number.parseInt(color.slice(1), 16), label, teamById(player.teamId).crest, finish);
    else finish();
  });
  root.querySelector("#pack-sign")?.addEventListener("click", () => {
    const current = me();
    if (!pulled) return;
    if (!current) {
      askSeat();
      return;
    }
    if (current.squad.includes(pulled)) {
      say("Already on your side.");
      return;
    }
    if (current.squad.length >= SQUAD) {
      say("Five is the side. Release someone first.");
      return;
    }
    const next = { ...current, squad: [...current.squad, pulled] };
    if (spent(next) > BANK) {
      say(`${person(pulled).name} costs ${cardMeta(pulled).price}. You have ${BANK - spent(current)} left.`);
      return;
    }
    write(next);
  });
  root.querySelector("#pack-skip")?.addEventListener("click", () => {
    pulled = null;
    if (reveal) reveal.hidden = true;
    scene?.reset();
    if (plain) plain.hidden = true;
  });
  root.querySelectorAll("[data-release]").forEach((button) => {
    button.addEventListener("click", () => {
      const current = me();
      if (!current) return;
      write({ ...current, squad: current.squad.filter((id) => id !== button.dataset.release) });
    });
  });
  root.querySelectorAll("[data-sign]").forEach((button) => {
    button.addEventListener("click", () => {
      const current = me();
      if (!current) {
        askSeat();
        return;
      }
      const id = button.dataset.sign;
      if (current.squad.includes(id)) {
        write({ ...current, squad: current.squad.filter((item) => item !== id) });
        return;
      }
      if (current.squad.length >= SQUAD) {
        say("Five is the side. Release someone first.");
        return;
      }
      const next = { ...current, squad: [...current.squad, id] };
      if (spent(next) > BANK) {
        say(`${person(id).name} costs ${cardMeta(id).price}. You have ${BANK - spent(current)} left.`);
        return;
      }
      write(next);
    });
  });
  root.querySelectorAll("[data-house]").forEach((button) => {
    button.addEventListener("click", () => {
      const current = me();
      if (!current) {
        askSeat();
        return;
      }
      const id = button.dataset.house;
      if (current.house === id) {
        write({ ...current, house: null, stake: 0 });
        return;
      }
      const stake = current.stake || 1;
      const next = { ...current, house: id, stake };
      if (spent(next) > BANK) {
        say("That stake does not fit. Lower it, or release a card.");
        return;
      }
      write(next);
    });
  });
  root.querySelectorAll("[data-stake]").forEach((button) => {
    button.addEventListener("click", () => {
      const current = me();
      if (!current) {
        askSeat();
        return;
      }
      if (!current.house) {
        say("Pick a house first.");
        return;
      }
      const stake = Number(button.dataset.stake);
      const next = { ...current, stake };
      if (spent(next) > BANK) {
        say("That stake does not fit. Release a card or pick a smaller stake.");
        return;
      }
      write(next);
    });
  });
  root.querySelector("#finale-open")?.addEventListener("click", () => hooks.openFinale());
  const clockNode = root.querySelector("#bet-clock");
  const timer = window.setInterval(() => {
    if (!clockNode?.isConnected) {
      window.clearInterval(timer);
      return;
    }
    const clock = countdown();
    if (!clock) clockNode.textContent = "Closed Boxing Day at 10:00.";
    else clockNode.textContent = `Boxing Day 10:00 · ${clock.days}d ${clock.hours}h ${clock.minutes}m`;
  }, 30000);
}
