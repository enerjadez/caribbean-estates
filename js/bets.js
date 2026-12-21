import { teams, players, teamById } from "./house.js?v=15";
import { formatPoints } from "./score.js";
import {
  BANK, SQUAD, MAX_SQUAD, cardMeta, rarityRank, hasWild, maxSquadFor,
  isLocked, countdown, playerFantasy, squadCost, cleanBettor, orderFan, standings, mvpOf, scoreOf
} from "./league.js?v=5";
import { mountBetsTable, stopBetsTable, canWebGL } from "./cards.js?v=4";

const ME = "ce-bettor";
const DRAFT_STORE = "ce-draft-v2";
const RARITY_FILTERS = ["all", "ultra", "elder", "s", "rare", "wild", "common"];
const RARITY_PILL = {
  all: "All",
  ultra: "Ultra",
  elder: "Elder",
  s: "S",
  rare: "Rare",
  wild: "Wild",
  common: "Common"
};

let lastSeated = [];
let lastWildOpen = false;
let showcaseId = "";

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

function emptyDraft() {
  return { picks: [], editing: false, filter: "all", rarity: "all", pendingLock: null };
}

function loadDraft() {
  try {
    const raw = sessionStorage.getItem(DRAFT_STORE);
    if (!raw) return emptyDraft();
    const parsed = JSON.parse(raw);
    const known = new Set(players().map((p) => p.id));
    const picks = Array.isArray(parsed?.picks)
      ? [...new Set(parsed.picks.filter((id) => known.has(id)))]
      : [];
    const filter = parsed?.filter === "all" || teamById(parsed?.filter) ? parsed.filter : "all";
    const rarity = RARITY_FILTERS.includes(parsed?.rarity) ? parsed.rarity : "all";
    const pendingLock = Array.isArray(parsed?.pendingLock)
      ? [...new Set(parsed.pendingLock.filter((id) => known.has(id)))]
      : null;
    return {
      picks,
      editing: Boolean(parsed?.editing),
      filter,
      rarity,
      pendingLock
    };
  } catch {
    return emptyDraft();
  }
}

function saveDraft(draft) {
  try {
    if (!draft) sessionStorage.removeItem(DRAFT_STORE);
    else sessionStorage.setItem(DRAFT_STORE, JSON.stringify(draft));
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

function rarityShort(rarity) {
  if (rarity === "ultra") return "Ultra";
  if (rarity === "s") return "S rank";
  if (rarity === "rare") return "Rare";
  if (rarity === "elder") return "Elder";
  if (rarity === "wild") return "Wild";
  return "Common";
}

function shortMult(id) {
  const meta = cardMeta(id);
  if (meta.rarity === "ultra") return "×1.5";
  if (meta.rarity === "s") return "×1.25";
  if (id === "mahi") return "×1.2+3";
  if (id === "thatha") return "×2";
  if (meta.rarity === "wild") return "×1.15";
  return "×1";
}

function teamColour(id) {
  return teamById(id)?.colour || "#e2b43a";
}

function prefersReduce() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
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
        art: meta.art,
        gbuf: meta.gbuf
      });
    }
  }
  return map;
}

function squadBreakdown(picks) {
  const houses = teams.map((team) => ({
    id: team.id,
    name: team.name,
    colour: team.colour,
    count: picks.filter((id) => person(id)?.teamId === team.id).length
  })).filter((row) => row.count);
  const highlights = [];
  const seen = new Set();
  for (const id of picks) {
    const rarity = cardMeta(id).rarity;
    if ((rarity === "ultra" || rarity === "elder" || rarity === "wild") && !seen.has(rarity)) {
      seen.add(rarity);
      highlights.push(rarity);
    }
  }
  const mults = picks.map((id) => ({
    id,
    name: person(id)?.name || id,
    rarity: cardMeta(id).rarity,
    mult: cardMeta(id).mult
  }));
  return { houses, highlights, mults };
}

// Check if adding champion `id` fits within 10-pt budget, 5/6 slot cap, and leaves >= 1 pt per required open slot
function pickCheck(id, picks) {
  if (picks.includes(id)) return { ok: true, action: "remove", reason: "" };
  const cost = cardMeta(id).price;
  const next = [...picks, id];
  const nextLimit = maxSquadFor(next);
  if (next.length > nextLimit) {
    return {
      ok: false,
      reason: nextLimit === MAX_SQUAD
        ? `Board full (${MAX_SQUAD}/${MAX_SQUAD} with Wildcard). Remove a card to swap.`
        : `Board full (${SQUAD}/${SQUAD}). Include a Wildcard to unlock a 6th slot.`
    };
  }
  const remAfter = BANK - squadCost(next);
  if (remAfter < 0) {
    return {
      ok: false,
      reason: `${person(id)?.name} costs ${cost} pts — only ${BANK - squadCost(picks)} left.`
    };
  }
  const minOpenSlots = Math.max(0, SQUAD - next.length);
  if (remAfter < minOpenSlots) {
    return {
      ok: false,
      reason: `Keep at least 1 pt per open slot (${minOpenSlots} more needed to finish 5).`
    };
  }
  return { ok: true, action: "add", reason: "" };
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

function rarityBadgeHtml(id, esc) {
  const rarity = cardMeta(id).rarity;
  if (rarity === "common") return "";
  return `<span class="rarity-badge" data-rarity="${rarity}">${esc(rarityShort(rarity))}</span>`;
}

function coinTrayHtml(leftPts, usedPts) {
  const coins = Array.from({ length: BANK }, (_, i) => {
    const spent = i >= leftPts;
    return `<i class="purse-coin${spent ? " is-spent" : " is-full"}" aria-hidden="true"><b>${i + 1}</b></i>`;
  }).join("");
  return `
    <div class="coin-tray" aria-label="Coin purse, ${leftPts} of ${BANK} remaining">
      <span class="draft-label">Coin purse</span>
      <div class="purse-coins">${coins}</div>
      <p class="purse-tally"><b>${leftPts}</b> left · <span>${usedPts} spent</span></p>
    </div>`;
}

function squadPowerHtml(picks, esc) {
  const { houses, highlights, mults } = squadBreakdown(picks);
  const houseBadges = houses.length
    ? houses.map((row) => `<span class="power-house" style="--c:${row.colour}"><i></i>${esc(row.name)} ×${row.count}</span>`).join("")
    : `<span class="power-empty">No houses seated yet</span>`;
  const highlightBadges = highlights.length
    ? highlights.map((rarity) => `<span class="power-hi" data-rarity="${rarity}">${esc(rarityShort(rarity))}</span>`).join("")
    : "";
  const multRows = mults.length
    ? `<ul class="power-mults">${mults.map((row) => `<li data-rarity="${row.rarity}"><b>${esc(row.name)}</b><span>${esc(row.mult)}</span></li>`).join("")}</ul>`
    : `<p class="power-empty">Seat champions to see live multipliers.</p>`;
  return `
    <div class="squad-power" aria-label="Live squad power">
      <span class="draft-label">Squad power</span>
      <div class="power-row">${houseBadges}${highlightBadges}</div>
      ${multRows}
    </div>`;
}

function socketHtml({ id, index, wild, unlocked, webgl, esc, swoop }) {
  const slotNo = wild ? "W" : String(index + 1);
  if (!unlocked) {
    return `
      <div class="table-socket is-wild is-locked" aria-label="Wildcard bonus socket, locked until a Wild card is drafted">
        <span class="socket-index">${slotNo}</span>
        <div class="socket-well">
          <span class="socket-lock">Wildcard</span>
          <small>Draft a Wild to unlock</small>
        </div>
      </div>`;
  }
  if (!id) {
    return `
      <div class="table-socket${wild ? " is-wild is-open" : " is-empty"}" aria-label="${wild ? "Empty Wildcard bonus socket" : `Empty socket ${index + 1}`}">
        <span class="socket-index">${slotNo}</span>
        <div class="socket-well">
          <span class="socket-empty">${wild ? "Bonus" : "Seat"}</span>
        </div>
      </div>`;
  }
  const player = person(id);
  const meta = cardMeta(id);
  return `
    <div class="table-socket is-filled${wild ? " is-wild is-open" : ""}${swoop ? " is-swoop" : ""}" data-rarity="${meta.rarity}" style="--c:${teamColour(player.teamId)}">
      <span class="socket-index">${slotNo}</span>
      <button type="button" class="card-slot socket-card hand-card-slot" data-hand-card="${id}" data-inspect="${id}" data-rarity="${meta.rarity}" aria-label="${esc(player.name)}, ${esc(rarityName(id))}, cost ${meta.price}. Tap to inspect in 3D.">
        ${webgl ? "" : fallbackCardHtml(id, esc)}
        ${rarityBadgeHtml(id, esc)}
        <i class="socket-coin" aria-hidden="true">${meta.price}</i>
        <em class="socket-mult">${esc(shortMult(id))}</em>
      </button>
      <button type="button" class="socket-remove" data-draft-remove="${id}" aria-label="Remove ${esc(player.name)}">×</button>
    </div>`;
}

function playmatHtml(picks, webgl, esc, reduce) {
  const wildOpen = hasWild(picks);
  const justOpened = wildOpen && !lastWildOpen && !reduce;
  const sockets = [];
  for (let i = 0; i < SQUAD; i += 1) {
    const id = picks[i] || "";
    sockets.push(socketHtml({
      id,
      index: i,
      wild: false,
      unlocked: true,
      webgl,
      esc,
      swoop: Boolean(id && !lastSeated.includes(id) && !reduce)
    }));
  }
  sockets.push(socketHtml({
    id: picks[SQUAD] || "",
    index: SQUAD,
    wild: true,
    unlocked: wildOpen,
    webgl,
    esc,
    swoop: Boolean(picks[SQUAD] && !lastSeated.includes(picks[SQUAD]) && !reduce)
  }));
  return `
    <div class="playmat${wildOpen ? " has-wild" : ""}${justOpened ? " is-unlocking" : ""}" aria-label="Collector's tabletop">
      <i class="brass-corner is-tl" aria-hidden="true"></i>
      <i class="brass-corner is-tr" aria-hidden="true"></i>
      <i class="brass-corner is-bl" aria-hidden="true"></i>
      <i class="brass-corner is-br" aria-hidden="true"></i>
      <div class="playmat-spot" aria-hidden="true"></div>
      <div class="socket-rail hand-stage is-six" role="group" aria-label="Your seated champions">
        ${sockets.join("")}
      </div>
    </div>`;
}

function showcaseHtml(id, esc) {
  if (!id || !person(id)) {
    return `
      <div class="showcase-bar is-idle" aria-label="Champion showcase">
        <p>Flip a champion from the binder, then inspect the card in 3D.</p>
      </div>`;
  }
  const player = person(id);
  const meta = cardMeta(id);
  return `
    <div class="showcase-bar" data-rarity="${meta.rarity}" style="--c:${teamColour(player.teamId)}" aria-label="Champion showcase">
      <img src="${esc(meta.art)}" alt="" width="72" height="96">
      <div class="showcase-copy">
        <span class="rarity-badge" data-rarity="${meta.rarity}">${esc(rarityShort(meta.rarity))}</span>
        <b>${esc(player.name)}</b>
        <span>${esc(player.teamName)} · ${meta.price} pt${meta.price === 1 ? "" : "s"} · ${esc(meta.mult)}</span>
      </div>
      <button type="button" class="inspect-3d" data-inspect="${id}">Inspect in 3D</button>
    </div>`;
}

export function betsHtml(state, cup, spice, esc) {
  const fantasy = playerFantasy(state);
  const rows = standings(state, fantasy, cup, spice);
  const email = currentEmail();
  const me = state.league?.bettors?.[email] || null;
  const locked = isLocked();
  const hasFullSide = Boolean(me && me.squad.length >= SQUAD);
  const draft = loadDraft();
  const isDrafting = !locked && (!hasFullSide || draft.editing);

  const clock = countdown();
  const clockText = locked
    ? "Closed Boxing Day at 10:00."
    : clock
      ? `Boxing Day 10:00  ${clock.days}d ${clock.hours}h ${clock.minutes}m`
      : "Closes Boxing Day at 10:00.";

  const mine = me ? scoreOf(me, fantasy, state, cup, spice) : null;
  const webgl = canWebGL();
  const reduce = prefersReduce();

  const picks = isDrafting ? draft.picks : [];
  const usedPts = squadCost(picks);
  const leftPts = Math.max(0, BANK - usedPts);
  const draftWild = hasWild(picks);
  const draftLimit = maxSquadFor(picks);
  const canLockDraft = picks.length >= SQUAD && picks.length <= draftLimit && usedPts <= BANK;

  const draftHudHtml = isDrafting ? `
    <div class="draft-hud purse-hud" aria-label="Coin purse and squad power">
      ${coinTrayHtml(leftPts, usedPts)}
      ${squadPowerHtml(picks, esc)}
    </div>` : "";

  const draftHintText = !picks.length
    ? "Seat 5 champions on the table within 10 coins. Any Wildcard unlocks the brass bonus socket."
    : draftWild && picks.length === SQUAD && leftPts >= 1
      ? `Wildcard socket open — lock your 5 now, or spend ${leftPts} coin${leftPts === 1 ? "" : "s"} on a 6th champion.`
      : picks.length < SQUAD
        ? `Seat ${SQUAD - picks.length} more champion${SQUAD - picks.length === 1 ? "" : "s"} (${leftPts} coin${leftPts === 1 ? "" : "s"} left). Tap a seated card to inspect in 3D.`
        : `Squad ready (${picks.length}/${draftLimit} · ${usedPts}/${BANK} coins). Lock in when the table feels right.`;

  const lockBtnLabel = me
    ? `Lock ${picks.length} champions`
    : `Sit down & lock ${picks.length}`;

  const draftActionsHtml = isDrafting ? `
    <div class="felt-actions">
      <button type="button" class="gold" id="draft-lock" ${canLockDraft ? "" : "disabled"}>${lockBtnLabel}</button>
      ${picks.length ? `<button type="button" class="ghost" id="draft-clear">Clear</button>` : ""}
      ${draft.editing && hasFullSide ? `<button type="button" class="ghost" id="draft-cancel">Cancel edit</button>` : ""}
      <button type="button" class="ghost" id="finale-open">${locked ? "The awards" : "Preview the night"}</button>
    </div>` : `
    <div class="felt-actions">
      ${!locked && hasFullSide ? `<button type="button" class="gold" id="draft-edit">Edit team</button>` : ""}
      <button type="button" class="ghost" id="finale-open">${locked ? "The awards" : "Preview the night"}</button>
    </div>`;

  const lockedHandHtml = me && me.squad.length ? `
    <div class="playmat is-locked-side${me.squad.length === MAX_SQUAD ? " has-wild" : ""}" aria-label="Your locked side">
      <i class="brass-corner is-tl" aria-hidden="true"></i>
      <i class="brass-corner is-tr" aria-hidden="true"></i>
      <i class="brass-corner is-bl" aria-hidden="true"></i>
      <i class="brass-corner is-br" aria-hidden="true"></i>
      <div class="playmat-spot" aria-hidden="true"></div>
      <div class="hand-stage socket-rail${me.squad.length === MAX_SQUAD ? " is-six" : ""}">
        ${orderFan(me.squad).map((id) => {
          const p = person(id);
          const meta = cardMeta(id);
          const pts = Math.round(fantasy.totals[id] || 0);
          return `<div class="table-socket is-filled" data-rarity="${meta.rarity}" style="--c:${teamColour(p.teamId)}">
            <button type="button" class="card-slot socket-card hand-card-slot" data-hand-card="${id}" data-inspect="${id}" data-rarity="${meta.rarity}" aria-label="${esc(p.name)}, ${esc(rarityName(id))}, ${esc(p.teamName)}. Tap to inspect in 3D.">
              ${webgl ? "" : fallbackCardHtml(id, esc)}
              ${rarityBadgeHtml(id, esc)}
              <i class="socket-coin" aria-hidden="true">${meta.price}</i>
              ${pts ? `<em class="card-pts">${esc(formatPoints(pts))}</em>` : `<em class="socket-mult">${esc(shortMult(id))}</em>`}
            </button>
          </div>`;
        }).join("")}
      </div>
    </div>` : "";

  const rarityCounts = Object.fromEntries(RARITY_FILTERS.map((key) => [
    key,
    key === "all" ? players().length : players().filter((p) => cardMeta(p.id).rarity === key).length
  ]));

  const filterBarHtml = `
    <div class="binder-filters">
      <div class="market-filters" role="group" aria-label="Filter by house">
        <button type="button" class="market-tab${draft.filter === "all" ? " is-on" : ""}" data-market-filter="all">All houses</button>
        ${teams.map((t) => `<button type="button" class="market-tab${draft.filter === t.id ? " is-on" : ""}" data-market-filter="${t.id}" style="--c:${t.colour}"><i></i>${esc(t.name)}</button>`).join("")}
      </div>
      <div class="rarity-filters" role="group" aria-label="Filter by rarity">
        ${RARITY_FILTERS.map((key) => `<button type="button" class="rarity-pill${draft.rarity === key ? " is-on" : ""}" data-rarity-filter="${key}" data-rarity="${key}">${esc(RARITY_PILL[key])} <b>${rarityCounts[key]}</b></button>`).join("")}
      </div>
    </div>
    <p class="market-key"><span>Ultra <b>4</b></span><span>S rank <b>3</b></span><span>Rare / Elder <b>2</b></span><span>Wild <b>1</b> (+6th slot)</span><span>Common <b>1</b></span></p>`;

  const visibleTeams = draft.filter === "all" ? teams : teams.filter((t) => t.id === draft.filter);
  const rarityOk = (id) => draft.rarity === "all" || cardMeta(id).rarity === draft.rarity;

  const marketSections = visibleTeams.map((team) => {
    const roster = team.players.filter((player) => rarityOk(player.id));
    if (!roster.length) return "";
    return `
    <section class="house-mint">
      <header>
        <img src="${esc(team.crest)}" alt="" width="88" height="88">
        <h3>${esc(team.name)}</h3>
      </header>
      <div class="mint-rail" data-rail-id="${team.id}">
        ${roster.map((player) => {
          const meta = cardMeta(player.id);
          const inDraft = isDrafting && picks.includes(player.id);
          const heldLocked = !isDrafting && me?.squad?.includes(player.id);
          const check = isDrafting ? pickCheck(player.id, picks) : { ok: true, reason: "" };
          const dimmed = isDrafting && !inDraft && !check.ok;
          const pts = Math.round(fantasy.totals[player.id] || 0);
          return `<div class="market-item${inDraft ? " is-picked" : ""}${dimmed ? " is-dim" : ""}" data-rarity="${meta.rarity}" style="--c:${team.colour}">
            <button type="button" class="card-slot table-card-slot${inDraft || heldLocked ? " is-held" : ""}" data-table-card="${player.id}" ${isDrafting ? `data-draft-toggle="${player.id}"` : `data-inspect="${player.id}"`} data-rarity="${meta.rarity}" style="--c:${team.colour}" aria-pressed="${inDraft ? "true" : "false"}" aria-label="${esc(player.name)}, ${esc(rarityName(player.id))}, costs ${meta.price}. ${isDrafting ? (inDraft ? "In team. Tap to remove." : check.ok ? "Tap to add to team." : check.reason) : "Tap to inspect in 3D."}">
              ${webgl ? "" : fallbackCardHtml(player.id, esc)}
              ${rarityBadgeHtml(player.id, esc)}
              ${inDraft ? `<span class="held-mark">Seated</span>` : heldLocked ? `<span class="held-mark">Yours</span>` : ""}
              ${pts ? `<em class="card-pts">${esc(formatPoints(pts))}</em>` : ""}
            </button>
            <button type="button" class="inspect-3d" data-inspect="${player.id}" aria-label="Inspect ${esc(player.name)} in 3D">Inspect in 3D</button>
          </div>`;
        }).join("")}
      </div>
    </section>`;
  }).join("");

  const marketHtml = marketSections.trim()
    ? marketSections
    : `<p class="binder-empty">No champions match that house and rarity.</p>`;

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
      : `<p class="deck-waiting">Seated — still picking their team.</p>`;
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
      <p><b>${esc(me.name)}</b><span>${hasFullSide ? `${sideCountWord} (${squadCost(me.squad)}/${BANK} pts)` : `${me.squad.length}/${maxSquadFor(me.squad)} locked`}${me.house && me.stake ? `  ·  ${esc(teamById(me.house)?.name)} ×${me.stake}` : ""}</span></p>
      ${mine.points > 0 ? `<p class="bet-score"><b>${mine.points}</b><span>score</span></p>` : ""}
    </div>` : "";

  const sit = me ? "" : `
    <details class="sit-drawer" id="sit-drawer">
      <summary><span>Sit down</span><i>Save your team to the board</i></summary>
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

  const featured = showcaseId && person(showcaseId)
    ? showcaseId
    : (picks[picks.length - 1] || me?.squad?.[0] || "");

  return `
    <canvas id="bets-canvas" class="bets-gl" aria-hidden="true"></canvas>
    <section class="felt" aria-labelledby="bets-title">
      <header class="felt-top">
        <h2 id="bets-title">The table</h2>
        <p id="bet-clock">${esc(clockText)}</p>
      </header>

      ${isDrafting ? `
        ${draftHudHtml}
        ${playmatHtml(picks, webgl, esc, reduce)}
        <p class="stage-cue">${esc(draftHintText)}</p>
        ${draftActionsHtml}
      ` : `
        <div class="locked-banner">
          <h3>Your side</h3>
          <p class="hint">${me?.squad.length === MAX_SQUAD ? "Six-card Wildcard side locked for the night." : locked && !hasFullSide ? "The table closed on Boxing Day at 10:00." : "Locked for the night."} Tap any champion to hold the 3D card in the light.</p>
        </div>
        ${lockedHandHtml}
        ${draftActionsHtml}
      `}

      <p id="bet-status" class="hint bet-status" role="status"></p>
      ${seated}

      <div class="table-section binder">
        <div class="section-head">
          <h3>${isDrafting ? "Collector's binder" : "The twenty"}</h3>
          <p class="hint">${isDrafting ? "Tap a card to seat or lift it. Inspect in 3D opens the Loupe." : "Tap any champion to hold the card under the light."}</p>
        </div>
        ${showcaseHtml(featured, esc)}
        ${filterBarHtml}
        ${marketHtml}
      </div>

      <div class="table-section">
        <div class="section-head">
          <h3>Everyone's decks</h3>
          <p class="hint">${rows.length ? `${rows.length} ${rows.length === 1 ? "player" : "players"} seated. Tap any card to inspect in 3D.` : "Decks appear here as everyone locks in."}</p>
        </div>
        ${board}
      </div>

      <div class="table-section">
        <h3>The houses</h3>
        <p class="hint">Separate from your 10-point team budget. Stake 1, 2, or 3 chips — if your house takes the cup, it pays four to one.</p>
        <div class="crest-bets">${houses}</div>
        <div class="stake-row" role="group" aria-label="Stake">${stake}</div>
      </div>

      ${sit}
    </section>

    <div id="card-loupe" class="card-loupe" hidden aria-modal="true" role="dialog" aria-labelledby="loupe-name">
      <div class="loupe-backdrop" data-loupe-close></div>
      <div class="loupe-shell">
        <div class="loupe-top">
          <span id="loupe-house" class="loupe-house"></span>
          <div class="loupe-top-actions">
            <button type="button" class="loupe-zoom" id="loupe-zoom" hidden aria-label="Reset zoom">1.0× ↺</button>
            <button type="button" class="loupe-close" data-loupe-close aria-label="Close card">Close</button>
          </div>
        </div>
        <div id="loupe-card-slot" class="loupe-card-slot" aria-label="Drag to tilt, pinch or double-tap to zoom">
          <div id="loupe-fallback" class="loupe-fallback" hidden></div>
        </div>
        <div class="loupe-info">
          <h3 id="loupe-name"></h3>
          <p id="loupe-sub" class="loupe-sub"></p>
          <p id="loupe-line" class="loupe-line"></p>
          <div class="loupe-actions">
            <button type="button" class="ghost" id="loupe-flip">Turn card</button>
            <button type="button" class="ghost" id="loupe-magnify" aria-pressed="false">2.4× Lens</button>
            <button type="button" class="ghost" id="loupe-gyro" aria-pressed="false">Gyro</button>
          </div>
          <p class="loupe-hint" id="loupe-hint">Drag to tilt · Pinch or double-tap to zoom</p>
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
        <p>${mvp.length ? `${esc(mvp.map((player) => player.teamName).filter((name, index, list) => list.indexOf(name) === index).join(", "))} · ${mvp[0].points}` : "Play a game and the field starts scoring."}</p>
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

  // Preserve vertical and horizontal market-rail scroll positions across draft re-renders
  const rerenderKeepScroll = () => {
    const y = window.scrollY;
    const rails = {};
    root.querySelectorAll("[data-rail-id]").forEach((el) => {
      rails[el.dataset.railId] = el.scrollLeft;
    });
    const sockets = root.querySelector(".socket-rail")?.scrollLeft || 0;
    hooks.render();
    requestAnimationFrame(() => {
      window.scrollTo({ top: y, behavior: "instant" });
      document.querySelectorAll("[data-rail-id]").forEach((el) => {
        if (rails[el.dataset.railId] != null) el.scrollLeft = rails[el.dataset.railId];
      });
      const rail = document.querySelector(".socket-rail");
      if (rail) rail.scrollLeft = sockets;
    });
  };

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
    say(msg || "Sit down to save your team. The table stays open either way.");
  };

  // 3D Relight Collector Loupe
  const loupe = root.querySelector("#card-loupe");
  const loupeHouse = root.querySelector("#loupe-house");
  const loupeName = root.querySelector("#loupe-name");
  const loupeSub = root.querySelector("#loupe-sub");
  const loupeLine = root.querySelector("#loupe-line");
  const loupeHint = root.querySelector("#loupe-hint");
  const loupeFallback = root.querySelector("#loupe-fallback");
  const zoomBtn = root.querySelector("#loupe-zoom");
  const magnifyBtn = root.querySelector("#loupe-magnify");
  const gyroBtn = root.querySelector("#loupe-gyro");

  const defaultLoupeHint = "Drag to tilt · Pinch or double-tap to zoom";

  const syncZoomUi = (z) => {
    const zoomed = z > 1.06;
    if (zoomBtn) {
      zoomBtn.hidden = !zoomed;
      if (zoomed) zoomBtn.textContent = `${z.toFixed(1)}× ↺`;
    }
    loupe?.classList.toggle("is-zoomed", z > 1.18);
    if (loupeHint && magnifyBtn?.getAttribute("aria-pressed") !== "true" && gyroBtn?.getAttribute("aria-pressed") !== "true") {
      loupeHint.textContent = z > 1.15 ? "Drag to pan & relight · Double-tap or tap zoom to reset" : defaultLoupeHint;
    }
  };

  gl?.onLoupeZoom(syncZoomUi);

  const resetLoupeControls = () => {
    magnifyBtn?.classList.remove("is-on");
    magnifyBtn?.setAttribute("aria-pressed", "false");
    gyroBtn?.classList.remove("is-on");
    gyroBtn?.setAttribute("aria-pressed", "false");
    syncZoomUi(1);
    if (loupeHint) loupeHint.textContent = defaultLoupeHint;
  };

  const closeLoupe = () => {
    if (!loupe || loupe.hidden) return;
    loupe.hidden = true;
    loupe.classList.remove("is-zoomed");
    canvas?.classList.remove("is-loupe");
    resetLoupeControls();
    gl?.closeLoupe();
  };

  const openLoupe = (id) => {
    const card = roster.get(id);
    if (!card || !loupe) return;
    showcaseId = id;
    if (loupeHouse) {
      loupeHouse.textContent = card.teamName;
      loupeHouse.style.setProperty("--c", card.colour);
    }
    if (loupeName) loupeName.textContent = card.name;
    if (loupeSub) {
      loupeSub.textContent = `${rarityName(id)} · Cost ${card.price} · ${card.mult}`;
    }
    if (loupeLine) loupeLine.textContent = card.line;
    if (loupeFallback) {
      loupeFallback.hidden = Boolean(gl);
      if (!gl) {
        loupeFallback.innerHTML = `<img src="${card.art}" alt="${card.name}" width="300" height="400">`;
      }
    }
    resetLoupeControls();
    loupe.hidden = false;
    canvas?.classList.add("is-loupe");
    gl?.openLoupe(id);
  };

  const currentMe = me();
  const hasFull = Boolean(currentMe && currentMe.squad.length >= SQUAD);
  const draft = loadDraft();
  const isDrafting = !isLocked() && (!hasFull || draft.editing);

  lastSeated = isDrafting ? [...draft.picks] : [...(currentMe?.squad || [])];
  lastWildOpen = isDrafting ? hasWild(draft.picks) : hasWild(currentMe?.squad || []);

  if (gl) {
    gl.bindSlots(root);
    gl.showEmpty();
  }

  const toggleDraftCard = (id) => {
    if (isLocked()) {
      say("The table closed on Boxing Day at 10:00.");
      return;
    }
    const cur = loadDraft();
    const list = [...cur.picks];
    const idx = list.indexOf(id);
    if (idx >= 0) {
      list.splice(idx, 1);
      // If removing the last Wildcard drops a 6-card draft over the 5-card non-wild cap, block clearly
      if (list.length > maxSquadFor(list)) {
        say("Removing your last Wildcard lowers max slots to 5 — remove another card first.");
        return;
      }
      cur.picks = list;
      showcaseId = list[list.length - 1] || "";
      saveDraft(cur);
      rerenderKeepScroll();
      return;
    }
    const check = pickCheck(id, list);
    if (!check.ok) {
      say(check.reason);
      return;
    }
    list.push(id);
    cur.picks = list;
    showcaseId = id;
    saveDraft(cur);
    rerenderKeepScroll();
  };

  const lockSquad = (ids) => {
    if (isLocked()) {
      say("The table closed on Boxing Day at 10:00.");
      return;
    }
    const ordered = orderFan(ids);
    const limit = maxSquadFor(ordered);
    if (ordered.length < SQUAD || ordered.length > limit || squadCost(ordered) > BANK) {
      say(hasWild(ordered) ? "Pick 5 or 6 champions within 10 points." : "Pick 5 champions within 10 points.");
      return;
    }
    const email = currentEmail();
    const current = me();
    if (!email || !current) {
      const cur = loadDraft();
      cur.pendingLock = ordered;
      saveDraft(cur);
      askSeat(`Sit down below and your ${ordered.length}-card team locks straight in.`);
      return;
    }
    const next = cleanBettor({ ...current, squad: ordered, at: new Date().toISOString() });
    if (!next || next.squad.length < SQUAD) {
      say("That team does not fit within 10 points.");
      return;
    }
    state.league.bettors[email] = next;
    saveDraft(null);
    lastSeated = [];
    lastWildOpen = false;
    save();
  };

  root.querySelectorAll("[data-draft-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => toggleDraftCard(btn.dataset.draftToggle));
  });

  root.querySelectorAll("[data-draft-remove]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleDraftCard(btn.dataset.draftRemove);
    });
  });

  root.querySelectorAll("[data-market-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cur = loadDraft();
      cur.filter = btn.dataset.marketFilter;
      saveDraft(cur);
      rerenderKeepScroll();
    });
  });

  root.querySelectorAll("[data-rarity-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cur = loadDraft();
      cur.rarity = btn.dataset.rarityFilter;
      saveDraft(cur);
      rerenderKeepScroll();
    });
  });

  root.querySelector("#draft-lock")?.addEventListener("click", () => {
    lockSquad(loadDraft().picks);
  });

  root.querySelector("#draft-clear")?.addEventListener("click", () => {
    const cur = loadDraft();
    cur.picks = [];
    cur.pendingLock = null;
    showcaseId = "";
    saveDraft(cur);
    lastSeated = [];
    lastWildOpen = false;
    hooks.render();
  });

  root.querySelector("#draft-edit")?.addEventListener("click", () => {
    const current = me();
    if (!current || isLocked()) return;
    saveDraft({ picks: [...current.squad], editing: true, filter: "all", rarity: "all", pendingLock: null });
    lastSeated = [...current.squad];
    lastWildOpen = hasWild(current.squad);
    hooks.render();
  });

  root.querySelector("#draft-cancel")?.addEventListener("click", () => {
    saveDraft(null);
    lastSeated = [];
    lastWildOpen = false;
    hooks.render();
  });

  // Sit down drawer (auto-locks pending team on submit)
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
    const cur = loadDraft();
    const pendingList = cur.pendingLock || cur.picks || [];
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
      if (pending) existing.squad = pending;
      existing.at = new Date().toISOString();
    }
    if (pending) saveDraft(null);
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

  root.querySelectorAll("[data-inspect]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openLoupe(btn.dataset.inspect);
    });
  });

  root.querySelectorAll("[data-loupe-close]").forEach((btn) => {
    btn.addEventListener("click", closeLoupe);
  });

  zoomBtn?.addEventListener("click", () => {
    gl?.resetLoupeZoom();
  });

  root.querySelector("#loupe-flip")?.addEventListener("click", () => {
    magnifyBtn?.classList.remove("is-on");
    magnifyBtn?.setAttribute("aria-pressed", "false");
    gl?.flipLoupe();
  });

  magnifyBtn?.addEventListener("click", () => {
    if (!gl) return;
    const on = gl.setLoupeMagnify(magnifyBtn.getAttribute("aria-pressed") !== "true");
    magnifyBtn.classList.toggle("is-on", on);
    magnifyBtn.setAttribute("aria-pressed", on ? "true" : "false");
    if (loupeHint) {
      loupeHint.textContent = on ? "Slide finger over card to inspect 2.4× micro-relief" : defaultLoupeHint;
    }
  });

  gyroBtn?.addEventListener("click", async () => {
    if (!gl) return;
    const res = await gl.toggleGyro();
    const on = res === "on";
    gyroBtn.classList.toggle("is-on", on);
    gyroBtn.setAttribute("aria-pressed", on ? "true" : "false");
    if (loupeHint) {
      if (on) loupeHint.textContent = "Tilt your phone to shift 3D depth & light";
      else if (res === "denied") loupeHint.textContent = "Motion permission blocked — drag to tilt";
      else if (res === "unsupported") loupeHint.textContent = "Gyro available on mobile — drag to tilt";
      else loupeHint.textContent = defaultLoupeHint;
    }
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
