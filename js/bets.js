import { teams, players, teamById } from "./house.js?v=15";
import { formatPoints } from "./score.js";
import {
  BANK, SQUAD, MAX_SQUAD, PACK_TRIES, cardMeta, rarityRank, hasWild, maxSquadFor,
  isLocked, countdown, playerFantasy, squadCost, cleanBettor, dealThreePacks, orderFan, standings, mvpOf, scoreOf
} from "./league.js?v=3";
import { mountBetsTable, stopBetsTable, canWebGL } from "./cards.js?v=2";

const ME = "ce-bettor";
const PACK_STORE = "ce-pack-deal-v1";
const ROMAN = ["I", "II", "III"];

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

function loadDeal() {
  try {
    const raw = sessionStorage.getItem(PACK_STORE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.packs) || parsed.packs.length !== PACK_TRIES) return null;
    const known = new Set(players().map((p) => p.id));
    for (const pack of parsed.packs) {
      if (!Array.isArray(pack) || pack.length !== SQUAD) return null;
      if (pack.some((id) => !known.has(id))) return null;
      if (squadCost(pack) > BANK) return null;
    }
    return {
      packs: parsed.packs,
      opened: Math.max(0, Math.min(PACK_TRIES, Number(parsed.opened) || 0)),
      selected: Math.max(0, Math.min(PACK_TRIES - 1, Number(parsed.selected) || 0)),
      mixing: Boolean(parsed.mixing),
      mixPick: Array.isArray(parsed.mixPick) ? parsed.mixPick.filter((id) => known.has(id)) : [],
      pendingLock: Array.isArray(parsed.pendingLock) ? parsed.pendingLock.filter((id) => known.has(id)) : null
    };
  } catch {
    return null;
  }
}

function saveDeal(deal) {
  try {
    if (!deal) sessionStorage.removeItem(PACK_STORE);
    else sessionStorage.setItem(PACK_STORE, JSON.stringify(deal));
  } catch { /* private mode */ }
}

function person(id) {
  return players().find((player) => player.id === id);
}

function rarityName(id) {
  const rarity = cardMeta(id).rarity;
  if (rarity === "ultra") return "Ultra rare";
  if (rarity === "s") return "S rank";
  if (rarity === "rare") return "Rare";
  if (rarity === "elder") return "Elder";
  if (rarity === "wild") return "Wild";
  return "Common";
}

function teamColour(id) {
  return teamById(id)?.colour || "#e2b43a";
}

function topRarityOf(pack) {
  let best = "common";
  let bestScore = -1;
  for (const id of pack) {
    const score = rarityRank(id);
    if (score > bestScore) {
      bestScore = score;
      best = cardMeta(id).rarity;
    }
  }
  return best;
}

function packAuraHint(pack) {
  const top = topRarityOf(pack);
  if (top === "ultra") return "Ultra pull";
  if (top === "s") return "S rank pull";
  if (top === "rare") return "Rare pull";
  if (top === "elder") return "Elder pull";
  if (top === "wild") return "Wild +1 slot";
  return "Matte five";
}

function buildRosterMap() {
  const map = new Map();
  for (const team of teams) {
    for (const player of team.players) {
      const meta = cardMeta(player.id);
      map.set(player.id, {
        id: player.id,
        name: player.name,
        teamId: team.id,
        teamName: team.name,
        colour: team.colour,
        rarity: meta.rarity,
        price: meta.price,
        copies: meta.copies,
        mult: meta.mult,
        line: meta.line,
        art: meta.art
      });
    }
  }
  return map;
}

function fallbackCardHtml(id, esc) {
  const player = person(id);
  const meta = cardMeta(id);
  const colour = teamColour(player.teamId);
  return `
    <span class="card-fallback" data-rarity="${meta.rarity}" style="--c:${colour}">
      <img src="${esc(meta.art)}" alt="" width="300" height="400" loading="lazy">
      <span class="card-fallback-meta">
        <b>${esc(player.name)}</b>
        <i>${esc(meta.rarity === "common" ? player.teamName : rarityName(id))}</i>
      </span>
    </span>`;
}

export function betsHtml(state, cup, spice, esc) {
  const fantasy = playerFantasy(state);
  const rows = standings(state, fantasy, cup, spice);
  const email = currentEmail();
  const me = state.league?.bettors?.[email] || null;
  const locked = isLocked();
  const hasFullSide = Boolean(me && me.squad.length >= SQUAD);
  const clock = countdown();
  const clockText = locked
    ? "Closed Boxing Day at 10:00."
    : clock
      ? `Boxing Day 10:00  ${clock.days}d ${clock.hours}h ${clock.minutes}m`
      : "Closes Boxing Day at 10:00.";
  const mine = me ? scoreOf(me, fantasy, state, cup, spice) : null;
  const deal = hasFullSide ? null : loadDeal();
  const opened = deal?.opened || 0;
  const selected = deal ? Math.min(deal.selected, Math.max(0, opened - 1)) : 0;
  const activePack = deal && opened > 0 ? deal.packs[selected] : null;
  const activeHasWild = Boolean(activePack && hasWild(activePack));
  const activeRoom = activePack ? BANK - squadCost(activePack) : 0;
  const webgl = canWebGL();

  // Build unique pulled pool across all opened packs for mixing 5 (or 6 with a Wildcard!)
  const pulledCounts = new Map();
  if (deal && opened > 0) {
    for (let i = 0; i < opened; i += 1) {
      for (const id of deal.packs[i]) {
        pulledCounts.set(id, (pulledCounts.get(id) || 0) + 1);
      }
    }
  }
  const uniquePulled = [...pulledCounts.keys()].sort((a, b) => (rarityRank(b) - rarityRank(a)) || a.localeCompare(b));
  const mixPick = deal?.mixPick || [];
  const mixCost = squadCost(mixPick);
  const mixWild = hasWild(mixPick);
  const mixLimit = maxSquadFor(mixPick);
  const mixCanLock = mixPick.length >= SQUAD && mixPick.length <= mixLimit && mixCost <= BANK;

  const houses = teams.map((team) => {
    const on = me?.house === team.id;
    return `<button type="button" class="crest-bet${on ? " on" : ""}" data-house="${team.id}" aria-pressed="${on ? "true" : "false"}" style="--c:${team.colour}">
      <img src="${esc(team.crest)}" alt="" width="128" height="128">
      <b>${esc(team.name)}</b>
    </button>`;
  }).join("");

  const stake = [1, 2, 3].map((value) => {
    const on = me?.stake === value;
    return `<button type="button" data-stake="${value}" aria-pressed="${on ? "true" : "false"}">${value}</button>`;
  }).join("");

  const trayHtml = !hasFullSide && opened > 0 ? `
    <div class="pack-tray" role="group" aria-label="Three packs">
      ${deal.packs.map((pack, idx) => {
        const isOpen = idx < opened;
        const isSel = isOpen && idx === selected && !deal.mixing;
        const top = isOpen ? topRarityOf(pack) : "sealed";
        const cost = isOpen ? squadCost(pack) : 0;
        const wildMark = isOpen && hasWild(pack) && top !== "wild" ? " · +1" : "";
        return `<button type="button" class="pack-tile${isSel ? " is-active" : ""}${isOpen ? "" : " is-sealed"}" data-pack-tile="${idx}" data-top="${top}" aria-pressed="${isSel ? "true" : "false"}">
          <span class="pack-tile-gl" ${isOpen ? `data-pack-fan="${idx}"` : `data-pack-sealed="${idx}"`}>
            ${!webgl && isOpen ? `<span class="pack-tile-plain">${pack.map((id) => esc(person(id)?.name)).join(", ")}</span>` : ""}
          </span>
          <span class="pack-tile-foot">
            <b>Pack ${ROMAN[idx]}</b>
            <i>${isOpen ? `${esc(packAuraHint(pack))} ${cost}/${BANK}${wildMark}` : "Tap to tear"}</i>
          </span>
        </button>`;
      }).join("")}
    </div>` : "";

  const fanNamesHtml = activePack && !deal.mixing ? `
    <div class="fan-strip" role="group" aria-label="Cards in Pack ${ROMAN[selected]}">
      ${activePack.map((id, idx) => {
        const p = person(id);
        const meta = cardMeta(id);
        return `<button type="button" class="fan-chip" data-fan-focus="${idx}" data-inspect="${id}" data-rarity="${meta.rarity}" style="--c:${teamColour(p.teamId)}">
          <b>${esc(p.name)}</b>
          <span>${meta.price}</span>
        </button>`;
      }).join("")}
    </div>
    ${activeHasWild ? `<p class="wild-note">Wildcard in pack — unlocks a <b>6th player slot</b> when mixing within ${BANK} pts${opened >= 2 && activeRoom >= 1 ? ` (${activeRoom} pt${activeRoom === 1 ? "" : "s"} spare)` : ""}.</p>` : ""}` : "";

  const mixHtml = deal?.mixing && opened >= 2 ? `
    <div class="mix-drawer" id="mix-drawer">
      <div class="mix-head">
        <p>${mixWild ? `Wildcard active — draft up to ${MAX_SQUAD}` : `Pick ${SQUAD} from your packs (add a Wild for 6)`}</p>
        <b>${mixPick.length}/${mixLimit} cards   ${mixCost}/${BANK} pts</b>
      </div>
      <div class="mix-grid">
        ${uniquePulled.map((id) => {
          const p = person(id);
          const meta = cardMeta(id);
          const on = mixPick.includes(id);
          const dupes = pulledCounts.get(id) || 1;
          return `<button type="button" class="mix-pill${on ? " is-picked" : ""}" data-mix-toggle="${id}" data-rarity="${meta.rarity}" aria-pressed="${on ? "true" : "false"}" style="--c:${teamColour(p.teamId)}">
            <b>${esc(p.name)}</b>
            <span>${esc(rarityName(id))} ${meta.price}${dupes > 1 ? ` (×${dupes})` : ""}</span>
          </button>`;
        }).join("")}
      </div>
      <div class="felt-actions">
        <button type="button" class="gold" id="mix-lock" ${mixCanLock ? "" : "disabled"}>${me ? `Lock ${mixPick.length} champions` : `Sit down & lock ${mixPick.length}`}</button>
        <button type="button" class="ghost" id="mix-cancel">Back to packs</button>
      </div>
    </div>` : "";

  const mixCtaLabel = activeHasWild && activeRoom >= 1 ? "Add 6th via Wildcard" : "Mix 5–6 from packs";

  const packButtonsHtml = hasFullSide
    ? `<div class="felt-actions">
        <button type="button" class="ghost" id="finale-open">${locked ? "The awards" : "Preview the night"}</button>
      </div>`
    : opened === 0
      ? `<div class="felt-actions">
          <button type="button" class="gold" id="pack-open">${locked ? "Table closed" : "Open pack 1 of 3"}</button>
          <button type="button" class="ghost" id="finale-open">${locked ? "The awards" : "Preview the night"}</button>
        </div>`
      : deal.mixing
        ? ""
        : `<div class="felt-actions">
            ${opened < PACK_TRIES
              ? `<button type="button" class="gold" id="pack-open">Open pack ${opened + 1} of ${PACK_TRIES}</button>
                 <button type="button" class="ghost" id="pack-lock">${me ? `Lock Pack ${ROMAN[selected]}` : `Sit down & lock Pack ${ROMAN[selected]}`}</button>
                 ${opened >= 2 && activeHasWild && activeRoom >= 1 ? `<button type="button" class="ghost" id="mix-open">${mixCtaLabel}</button>` : ""}`
              : `<button type="button" class="gold" id="pack-lock">${me ? `Lock in Pack ${ROMAN[selected]}` : `Sit down & lock Pack ${ROMAN[selected]}`}</button>
                 <button type="button" class="ghost" id="mix-open">${mixCtaLabel}</button>`}
          </div>`;

  const lockedHandHtml = me
    ? (me.squad.length
      ? `<div class="hand-stage${me.squad.length === MAX_SQUAD ? " is-six" : ""}" aria-label="Your locked side">
          ${orderFan(me.squad).map((id) => {
            const p = person(id);
            const meta = cardMeta(id);
            const pts = Math.round(fantasy.totals[id] || 0);
            return `<button type="button" class="card-slot hand-card-slot" data-hand-card="${id}" data-inspect="${id}" data-rarity="${meta.rarity}" aria-label="${esc(p.name)}, ${esc(rarityName(id))}, ${esc(p.teamName)}. Tap to inspect.">
              ${webgl ? "" : fallbackCardHtml(id, esc)}
              ${pts ? `<em class="card-pts">${esc(formatPoints(pts))}</em>` : ""}
            </button>`;
          }).join("")}
        </div>`
      : `<p class="side-empty">Your side is still clear. Tear open three packs above and lock in the side you want for the duel.</p>`)
    : "";

  const cloth = teams.map((team) => `
    <section class="house-mint">
      <header>
        <img src="${esc(team.crest)}" alt="" width="88" height="88">
        <h3>${esc(team.name)}</h3>
      </header>
      <div class="mint-rail">
        ${team.players.map((player) => {
          const meta = cardMeta(player.id);
          const held = me?.squad?.includes(player.id);
          const pts = Math.round(fantasy.totals[player.id] || 0);
          return `<button type="button" class="card-slot table-card-slot${held ? " is-held" : ""}" data-table-card="${player.id}" data-inspect="${player.id}" data-rarity="${meta.rarity}" style="--c:${team.colour}" aria-label="${esc(player.name)}, ${esc(rarityName(player.id))}, costs ${meta.price}. Tap to inspect.">
            ${webgl ? "" : fallbackCardHtml(player.id, esc)}
            ${held ? `<span class="held-mark">Yours</span>` : ""}
            ${pts ? `<em class="card-pts">${esc(formatPoints(pts))}</em>` : ""}
          </button>`;
        }).join("")}
      </div>
    </section>`).join("");

  const deckRows = rows.map((row, index) => {
    const houseObj = row.house ? teamById(row.house) : null;
    const cardsOrdered = [...row.squad].sort((a, b) => (rarityRank(b) - rarityRank(a)) || a.localeCompare(b));
    const handMini = cardsOrdered.length
      ? `<div class="deck-hand${cardsOrdered.length === MAX_SQUAD ? " is-six" : ""}" aria-label="${esc(row.name)}'s deck">
          ${cardsOrdered.map((id) => {
            const p = person(id);
            if (!p) return "";
            const meta = cardMeta(id);
            const col = teamColour(p.teamId);
            return `<button type="button" class="deck-card" data-inspect="${id}" data-rarity="${meta.rarity}" style="--c:${col}" aria-label="${esc(p.name)}, ${esc(rarityName(id))}. Tap to inspect.">
              <img src="${esc(meta.art)}" alt="" width="120" height="160" loading="lazy">
              <span>${esc(p.name)}</span>
            </button>`;
          }).join("")}
        </div>`
      : `<p class="deck-waiting">Seated — still picking a pack.</p>`;
    return `
      <li class="deck-row">
        <div class="deck-row-head">
          <i class="deck-rank">${index + 1}</i>
          <div class="deck-who">
            <b>${esc(row.name)}</b>
            <div class="deck-tags">
              ${row.squad.length === MAX_SQUAD ? `<span class="deck-tag is-wild">6 · Wild</span>` : ""}
              ${houseObj && row.stake ? `<span class="deck-tag is-house" style="--c:${houseObj.colour}"><i></i>${esc(houseObj.name)} ×${row.stake}</span>` : ""}
            </div>
          </div>
          ${row.score > 0 ? `<strong class="deck-score">${row.score}</strong>` : ""}
        </div>
        ${handMini}
      </li>`;
  }).join("");

  const board = rows.length
    ? `<ol class="deck-ledger">${deckRows}</ol>`
    : `<div class="ledger ledger-empty"><p>The cloth is clear.</p></div>`;

  const sideCountWord = me?.squad.length === MAX_SQUAD ? "Locked six (Wildcard)" : "Locked five";
  const seated = me ? `
    <div class="bet-strip">
      <p><b>${esc(me.name)}</b><span>${hasFullSide ? `${sideCountWord} (${squadCost(me.squad)}/${BANK})` : `${me.squad.length}/${maxSquadFor(me.squad)} locked`}${me.house && me.stake ? `  ${esc(teamById(me.house)?.name)} ×${me.stake}` : ""}</span></p>
      ${mine.points > 0 ? `<p class="bet-score"><b>${mine.points}</b><span>score</span></p>` : ""}
    </div>` : "";

  const sit = me ? "" : `
    <details class="sit-drawer" id="sit-drawer">
      <summary><span>Sit down</span><i>Save your deck to the board</i></summary>
      <form id="bet-join">
        <div class="field">
          <label for="bet-email">Email</label>
          <input id="bet-email" name="email" type="email" autocomplete="username" inputmode="email" required maxlength="80">
        </div>
        <div class="field">
          <label for="bet-name">Name on the board</label>
          <input id="bet-name" name="name" type="text" autocomplete="name" required maxlength="24" enterkeyhint="done">
        </div>
        <p class="hint">The board shows only your name and cards. Never your email.</p>
        <button class="gold" type="submit">Sit down</button>
        <p id="bet-error" class="pin-error" role="alert" hidden></p>
      </form>
    </details>`;

  return `
    <canvas id="bets-canvas" class="bets-gl" aria-hidden="true"></canvas>
    <section class="felt" aria-labelledby="bets-title">
      <header class="felt-top">
        <h2 id="bets-title">The table</h2>
        <p id="bet-clock">${esc(clockText)}</p>
      </header>

      ${!hasFullSide ? `
        <div class="pack-stage${opened > 0 ? " is-open" : ""}">
          <div id="pack-stage-slot" class="pack-stage-slot" aria-label="${opened > 0 ? `Pack ${ROMAN[selected]} fanned cards. Drag to tilt.` : "Sealed foil pack. Tap open pack to unwrap."}"></div>
          <p class="stage-cue">${opened > 0 ? (deal.mixing ? "Live 3D preview of your custom deck. Drag to tilt." : "Drag to tilt foil. Tap a card to bring it forward.") : "Slim foil pack. Three tries of five. Wildcards unlock a 6th slot."}</p>
        </div>
        ${fanNamesHtml}
        ${trayHtml}
        ${mixHtml}
        ${packButtonsHtml}
      ` : `
        <div class="locked-banner">
          <h3>Your side</h3>
          <p class="hint">${me.squad.length === MAX_SQUAD ? "Six-card Wildcard deck locked for the duel." : "Locked for the duel."} Tap any champion to turn the foil in your hand.</p>
        </div>
        ${lockedHandHtml}
        ${packButtonsHtml}
      `}

      <p id="bet-status" class="hint bet-status" role="status"></p>
      ${seated}

      ${me && !hasFullSide ? `<h3>Your side</h3>${lockedHandHtml}` : ""}

      <div class="table-section">
        <div class="section-head">
          <h3>Everyone's decks</h3>
          <p class="hint">${rows.length ? `${rows.length} ${rows.length === 1 ? "player" : "players"} seated. Tap any card to inspect in 3D.` : "Decks appear here as everyone locks in."}</p>
        </div>
        ${board}
      </div>

      <div class="table-section">
        <h3>The houses</h3>
        <p class="hint">Separate from your deck. Stake 1, 2, or 3 chips. If your house takes the cup, it pays four to one.</p>
        <div class="crest-bets">${houses}</div>
        <div class="stake-row" role="group" aria-label="Stake">${stake}</div>
      </div>

      <div class="table-section">
        <div class="section-head">
          <h3>The twenty</h3>
          <p class="hint">Tap any champion to hold the card under the light.</p>
        </div>
        ${cloth}
      </div>

      ${sit}
    </section>

    <div id="card-loupe" class="card-loupe" hidden aria-modal="true" role="dialog" aria-labelledby="loupe-name">
      <div class="loupe-backdrop" data-loupe-close></div>
      <div class="loupe-shell">
        <div class="loupe-top">
          <span id="loupe-house" class="loupe-house"></span>
          <button type="button" class="loupe-close" data-loupe-close aria-label="Close card">Close</button>
        </div>
        <div id="loupe-card-slot" class="loupe-card-slot" aria-label="Drag card to tilt foil">
          <div id="loupe-fallback" class="loupe-fallback" hidden></div>
        </div>
        <div class="loupe-info">
          <h3 id="loupe-name"></h3>
          <p id="loupe-sub" class="loupe-sub"></p>
          <p id="loupe-line" class="loupe-line"></p>
          <div class="loupe-actions">
            <button type="button" class="ghost" id="loupe-flip">Turn card</button>
            <span class="loupe-hint">Drag card to tilt shine</span>
          </div>
        </div>
      </div>
    </div>`;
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
        <p>${mvp.length ? `${esc(mvp.map((player) => player.teamName).filter((name, index, list) => list.indexOf(name) === index).join(", "))}   ${mvp[0].points}` : "Play a game and the field starts scoring."}</p>
      </article>
      <article class="is-gambler">
        <p>The Gambler</p>
        <h3>${gambler ? esc(gambler.name) : gamblerTied ? "Shared" : "No score yet"}</h3>
        <p>${gambler ? `${gambler.score} on the board` : gamblerTied ? `${esc(rows[0].name)} and ${esc(rows[1].name)} are level on ${rows[0].score}.` : "The award waits until a side scores."}</p>
      </article>
    </div>
    <h3>The board</h3>
    ${rows.length ? `<ol class="ledger">${rows.map((row, index) => `<li><i>${index + 1}</i><span><b>${esc(row.name)}</b></span><strong>${row.score}</strong></li>`).join("")}</ol>` : `<div class="ledger ledger-empty"><p>The cloth is clear.</p></div>`}
    <h3>On the field</h3>
    <ol class="ledger">${field.map((player, index) => `<li><i>${index + 1}</i><span><b>${esc(player.name)}</b><small>${esc(player.teamName)}</small></span><strong>${player.points}</strong></li>`).join("")}</ol>`;
}

export function bindBets(root, state, hooks) {
  stopBetsTable();
  const roster = buildRosterMap();
  const canvas = root.querySelector("#bets-canvas");
  const gl = canvas ? mountBetsTable(canvas, roster) : null;
  const status = root.querySelector("#bet-status");

  const say = (text) => {
    if (status) status.textContent = text || "";
  };

  const me = () => {
    const email = currentEmail();
    return email ? state.league?.bettors?.[email] : null;
  };

  const dryRun = (location.hostname === "127.0.0.1" || location.hostname === "localhost")
    && new URLSearchParams(location.search).has("dryrun");

  const save = () => {
    hooks.save();
    if (!dryRun) hooks.publish();
    hooks.render();
  };

  const askSeat = (msg) => {
    const drawer = root.querySelector("#sit-drawer");
    if (drawer) {
      drawer.open = true;
      drawer.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    drawer?.querySelector("#bet-email")?.focus();
    say(msg || "Sit down to save your side. The table stays open either way.");
  };

  // 3D Collector Loupe (tap any card on the table, hand, fan, or anyone's deck to inspect up close!)
  const loupe = root.querySelector("#card-loupe");
  const loupeHouse = root.querySelector("#loupe-house");
  const loupeName = root.querySelector("#loupe-name");
  const loupeSub = root.querySelector("#loupe-sub");
  const loupeLine = root.querySelector("#loupe-line");
  const loupeFallback = root.querySelector("#loupe-fallback");

  const closeLoupe = () => {
    if (!loupe || loupe.hidden) return;
    loupe.hidden = true;
    canvas?.classList.remove("is-loupe");
    gl?.closeLoupe();
  };

  const openLoupe = (id) => {
    const card = roster.get(id);
    if (!card || !loupe) return;
    if (loupeHouse) {
      loupeHouse.textContent = card.teamName;
      loupeHouse.style.setProperty("--c", card.colour);
    }
    if (loupeName) loupeName.textContent = card.name;
    if (loupeSub) {
      loupeSub.textContent = `${rarityName(id)}   Cost ${card.price}   ${card.mult}   ${card.copies} in deck`;
    }
    if (loupeLine) loupeLine.textContent = card.line;
    if (loupeFallback) {
      loupeFallback.hidden = Boolean(gl);
      if (!gl) {
        loupeFallback.innerHTML = `<img src="${card.art}" alt="${card.name}" width="300" height="400">`;
      }
    }
    loupe.hidden = false;
    canvas?.classList.add("is-loupe");
    gl?.openLoupe(id);
  };

  const focusChip = (idx) => {
    root.querySelectorAll("[data-fan-focus]").forEach((b) => {
      b.classList.toggle("is-focused", Number(b.dataset.fanFocus) === idx);
    });
    gl?.focusFanCard(idx);
  };

  let activeFocusIdx = 2;

  // Mount initial 3D state for slots and any active pack deal (or live Mix preview!)
  if (gl) {
    gl.bindSlots(root, (idx, id) => {
      if (idx === activeFocusIdx) {
        openLoupe(id);
        return;
      }
      activeFocusIdx = idx;
      focusChip(idx);
    });
    const currentMe = me();
    const hasFull = Boolean(currentMe && currentMe.squad.length >= SQUAD);
    const deal = hasFull ? null : loadDeal();
    if (deal && deal.opened > 0) {
      const sel = Math.min(deal.selected, deal.opened - 1);
      const animateDeal = Boolean(sessionStorage.getItem("ce-pack-animate"));
      sessionStorage.removeItem("ce-pack-animate");
      const stageCards = deal.mixing && deal.mixPick.length
        ? orderFan(deal.mixPick)
        : deal.packs[sel];
      activeFocusIdx = Math.floor(stageCards.length / 2);
      gl.showPackFan(stageCards, animateDeal);
      gl.setMiniFans(root, deal.packs.slice(0, deal.opened));
    } else if (!hasFull) {
      gl.showSealed();
    }
  }

  const lockSquad = (ids) => {
    if (isLocked()) {
      say("The table closed on Boxing Day at 10:00.");
      return;
    }
    const ordered = orderFan(ids);
    const limit = maxSquadFor(ordered);
    if (ordered.length < SQUAD || ordered.length > limit || squadCost(ordered) > BANK) {
      say(hasWild(ordered) ? "Pick 5 or 6 champions within ten points." : "Pick five champions within ten points.");
      return;
    }
    const email = currentEmail();
    const current = me();
    if (!email || !current) {
      const deal = loadDeal();
      if (deal) {
        deal.pendingLock = ordered;
        saveDeal(deal);
      }
      askSeat(`Sit down below and your ${ordered.length} will lock straight in.`);
      return;
    }
    const next = cleanBettor({ ...current, squad: ordered, at: new Date().toISOString() });
    if (!next || next.squad.length < SQUAD) {
      say("That deck does not fit in ten points.");
      return;
    }
    state.league.bettors[email] = next;
    saveDeal(null);
    save();
  };

  const unwrapNextPack = () => {
    if (isLocked()) {
      say("The table closed on Boxing Day at 10:00.");
      return;
    }
    let deal = loadDeal();
    if (!deal) {
      deal = {
        packs: dealThreePacks(),
        opened: 0,
        selected: 0,
        mixing: false,
        mixPick: [],
        pendingLock: null
      };
    }
    if (deal.opened >= PACK_TRIES) return;
    deal.selected = deal.opened;
    deal.opened += 1;
    deal.mixing = false;
    saveDeal(deal);
    sessionStorage.setItem("ce-pack-animate", "1");
    hooks.render();
  };

  root.querySelector("#pack-open")?.addEventListener("click", unwrapNextPack);

  root.querySelectorAll("[data-pack-tile]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.packTile);
      const deal = loadDeal();
      if (!deal) return;
      if (idx >= deal.opened) {
        unwrapNextPack();
        return;
      }
      deal.selected = idx;
      deal.mixing = false;
      saveDeal(deal);
      hooks.render();
    });
  });

  root.querySelector("#pack-lock")?.addEventListener("click", () => {
    const deal = loadDeal();
    if (!deal || deal.opened < 1) return;
    const sel = Math.min(deal.selected, deal.opened - 1);
    lockSquad(deal.packs[sel]);
  });

  root.querySelector("#mix-open")?.addEventListener("click", () => {
    const deal = loadDeal();
    if (!deal || deal.opened < 2) return;
    deal.mixing = true;
    deal.mixPick = [...deal.packs[Math.min(deal.selected, deal.opened - 1)]];
    saveDeal(deal);
    hooks.render();
  });

  root.querySelector("#mix-cancel")?.addEventListener("click", () => {
    const deal = loadDeal();
    if (!deal) return;
    deal.mixing = false;
    saveDeal(deal);
    hooks.render();
  });

  root.querySelectorAll("[data-mix-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.mixToggle;
      const deal = loadDeal();
      if (!deal) return;
      const cur = new Set(deal.mixPick || []);
      if (cur.has(id)) {
        cur.delete(id);
        const remaining = [...cur];
        if (remaining.length > maxSquadFor(remaining)) {
          say("Removing your last Wildcard drops max size to 5. Drop one more card or keep a Wild.");
          return;
        }
      } else {
        const nextArr = [...cur, id];
        const nextLimit = maxSquadFor(nextArr);
        if (nextArr.length > nextLimit) {
          say(nextLimit === MAX_SQUAD
            ? "Six is the max with a Wildcard. Tap a picked card to swap."
            : "Five is the standard side. Include a Wildcard to unlock a 6th slot.");
          return;
        }
        if (squadCost(nextArr) > BANK) {
          say(`${person(id)?.name} costs ${cardMeta(id).price}. Keep your deck within ${BANK} points.`);
          return;
        }
        cur.add(id);
      }
      deal.mixPick = [...cur];
      saveDeal(deal);
      hooks.render();
    });
  });

  root.querySelector("#mix-lock")?.addEventListener("click", () => {
    const deal = loadDeal();
    if (!deal) return;
    lockSquad(deal.mixPick || []);
  });

  // Sit down drawer (auto-locks pending chosen 5- or 6-card deck on submit!)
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
    const deal = loadDeal();
    const pendingList = deal?.pendingLock || [];
    const pending = pendingList.length >= SQUAD
      && pendingList.length <= maxSquadFor(pendingList)
      && squadCost(pendingList) <= BANK
      ? orderFan(pendingList)
      : null;

    if (!state.league.bettors[email]) {
      if (isLocked()) {
        fail("The table closed on Boxing Day at 10:00.");
        return;
      }
      state.league.bettors[email] = {
        name,
        squad: pending || [],
        house: null,
        stake: 0,
        at: new Date().toISOString()
      };
    } else if (!isLocked()) {
      const existing = state.league.bettors[email];
      if (name !== existing.name) existing.name = name;
      if (pending && existing.squad.length < SQUAD) existing.squad = pending;
      existing.at = new Date().toISOString();
    }
    if (pending) saveDeal(null);
    remember(email);
    save();
  });

  const writeHouse = (next) => {
    if (isLocked()) {
      say("The table closed on Boxing Day at 10:00.");
      return;
    }
    const email = currentEmail();
    const current = me();
    if (!email || !current) {
      askSeat("Sit down to back a house.");
      return;
    }
    next.at = new Date().toISOString();
    const clean = cleanBettor(next);
    if (!clean) return;
    state.league.bettors[email] = clean;
    save();
  };

  root.querySelectorAll("[data-house]").forEach((button) => {
    button.addEventListener("click", () => {
      const current = me();
      if (!current) {
        askSeat("Sit down to back a house.");
        return;
      }
      const id = button.dataset.house;
      if (current.house === id) {
        writeHouse({ ...current, house: null, stake: 0 });
        return;
      }
      writeHouse({ ...current, house: id, stake: current.stake || 1 });
    });
  });

  root.querySelectorAll("[data-stake]").forEach((button) => {
    button.addEventListener("click", () => {
      const current = me();
      if (!current) {
        askSeat("Sit down to stake chips on a house.");
        return;
      }
      if (!current.house) {
        say("Pick a house first.");
        return;
      }
      writeHouse({ ...current, stake: Number(button.dataset.stake) });
    });
  });

  root.querySelectorAll("[data-fan-focus]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.fanFocus);
      const id = btn.dataset.inspect;
      if (btn.classList.contains("is-focused")) {
        openLoupe(id);
        return;
      }
      activeFocusIdx = idx;
      focusChip(idx);
    });
  });
  // Highlight center card chip by default
  const midChip = root.querySelector(`[data-fan-focus="${activeFocusIdx}"]`);
  if (midChip) midChip.classList.add("is-focused");

  root.querySelectorAll(".card-slot[data-inspect], .deck-card[data-inspect]").forEach((btn) => {
    btn.addEventListener("click", () => openLoupe(btn.dataset.inspect));
  });

  root.querySelectorAll("[data-loupe-close]").forEach((btn) => {
    btn.addEventListener("click", closeLoupe);
  });

  root.querySelector("#loupe-flip")?.addEventListener("click", () => {
    gl?.flipLoupe();
  });

  const onKey = (e) => {
    if (e.key === "Escape" && loupe && !loupe.hidden) closeLoupe();
  };
  window.addEventListener("keydown", onKey);

  root.querySelector("#finale-open")?.addEventListener("click", () => hooks.openFinale());

  const clockNode = root.querySelector("#bet-clock");
  const timer = window.setInterval(() => {
    if (!clockNode?.isConnected) {
      window.clearInterval(timer);
      window.removeEventListener("keydown", onKey);
      return;
    }
    const clock = countdown();
    if (!clock) clockNode.textContent = "Closed Boxing Day at 10:00.";
    else clockNode.textContent = `Boxing Day 10:00  ${clock.days}d ${clock.hours}h ${clock.minutes}m`;
  }, 30000);
}
