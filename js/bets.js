import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { teams, players, teamById } from "./house.js?v=16";
import { formatPoints } from "./score.js?v=4";
import {
  BANK, SQUAD, MAX_SQUAD, cardMeta, rarityRank, hasWild, maxSquadFor,
  isLocked, countdown, playerFantasy, squadCost, cleanBettor, orderFan, standings, mvpOf, scoreOf
} from "./league.js?v=10";
import { mountBetsTable, stopBetsTable, canWebGL, downloadCardKeepsake } from "./cards.js?v=9";
import { heroOf } from "./show.js?v=5";
import { waxSealHtml, mountWaxSeal, hydrateWaxSeals, stopWaxSeals, emitWaxStamp, canWaxWebGL } from "./wax.js?v=1";

const ME = "ce-bettor";
const DRAFT_STORE = "ce-draft-v2";
const CEREMONY_STORE = "ce-lock-ceremony";
const DECK_UI_STORE = "ce-deck-ui";
const ENTRANCE_FILM = {
  jaden: "assets/videos/jaden-ultra-entrance.mp4",
  seshni: "assets/videos/seshni-ultra-entrance.mp4",
  thatha: "assets/videos/thatha-elder-god-entrance.mp4"
};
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

let justLockedStamp = false;
let activeFinale = null;
let lastSeated = [];
let lastWildOpen = false;
let showcaseId = "";

function squadSealHouse(bettor) {
  if (bettor?.house && teamById(bettor.house)) return bettor.house;
  const squad = bettor?.squad || [];
  if (!squad.length) return "estate";
  const counts = new Map();
  let bestId = "estate";
  let bestCount = -1;
  let bestRarity = -1;
  for (const pid of squad) {
    const p = person(pid);
    if (!p) continue;
    const next = (counts.get(p.teamId) || 0) + 1;
    counts.set(p.teamId, next);
    const rr = rarityRank(pid);
    if (next > bestCount || (next === bestCount && rr > bestRarity)) {
      bestCount = next;
      bestRarity = rr;
      bestId = p.teamId;
    }
  }
  return bestId;
}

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

function loadCeremony() {
  try {
    const raw = sessionStorage.getItem(CEREMONY_STORE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const known = new Set(players().map((p) => p.id));
    const ids = Array.isArray(parsed?.ids)
      ? [...new Set(parsed.ids.filter((id) => known.has(id)))]
      : [];
    if (ids.length < SQUAD) return null;
    return {
      ids,
      phase: parsed?.phase === "tearing" || parsed?.phase === "deal" ? parsed.phase : "stamp",
      colour: typeof parsed?.colour === "string" ? parsed.colour : "#e2b43a"
    };
  } catch {
    return null;
  }
}

function saveCeremony(ceremony) {
  try {
    if (!ceremony) sessionStorage.removeItem(CEREMONY_STORE);
    else sessionStorage.setItem(CEREMONY_STORE, JSON.stringify(ceremony));
  } catch { /* private mode */ }
}

function loadDeckUi() {
  try {
    const raw = sessionStorage.getItem(DECK_UI_STORE);
    if (!raw) return { opened: [], live: "" };
    const parsed = JSON.parse(raw);
    return {
      opened: Array.isArray(parsed?.opened) ? parsed.opened.map(String) : [],
      live: String(parsed?.live || "")
    };
  } catch {
    return { opened: [], live: "" };
  }
}

function saveDeckUi(ui) {
  try {
    sessionStorage.setItem(DECK_UI_STORE, JSON.stringify(ui));
  } catch { /* private mode */ }
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function person(id) {
  return players().find((player) => player.id === id);
}

function rarityName(id) {
  const rarity = cardMeta(id).rarity;
  if (rarity === "ultra") return "Ultra rare";
  if (rarity === "s") return "S rank";
  if (rarity === "rare") return "Rare";
  if (rarity === "elder") return "Elder mythic";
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
  const ceremony = loadCeremony();
  const inCeremony = Boolean(
    ceremony
    && me
    && ceremony.ids.length >= SQUAD
    && ceremony.ids.every((id) => me.squad.includes(id))
  );
  const isDrafting = !locked && !inCeremony && (!hasFullSide || draft.editing);
  const deckUi = loadDeckUi();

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
    <div class="draft-hud purse-hud liquid" aria-label="Coin purse and squad power">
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
      ${on ? waxSealHtml(team.id, { mode: "svg", interactive: false, className: "crest-bet-wax" }) : ""}
      <b>${esc(team.name)}</b>
    </button>`;
  }).join("");

  const stake = [1, 2, 3].map((value) => {
    const on = me?.stake === value;
    return `<button type="button" data-stake="${value}" aria-pressed="${on ? "true" : "false"}">${value}</button>`;
  }).join("");

  const deckRows = rows.map((row, index) => {
    const houseObj = row.house ? teamById(row.house) : null;
    const cardsOrdered = orderFan(row.squad);
    const sealColour = houseObj?.colour || "#e2b43a";
    const opened = deckUi.opened.includes(row.email);
    const live = opened && deckUi.live === row.email;
    const handMini = cardsOrdered.length
      ? (!opened
        ? `<button type="button" class="wax-envelope" data-deck-open="${esc(row.email)}" style="--c:${sealColour}" aria-label="Open ${esc(row.name)}'s sealed wax envelope">
            <span class="wax-envelope-flap" aria-hidden="true"></span>
            <span class="wax-envelope-seal" aria-hidden="true"><i></i></span>
            <span class="wax-envelope-copy">
              <b>${cardsOrdered.length}-card side</b>
              <i>Sealed wax envelope · tap to open</i>
            </span>
          </button>`
        : `<div class="deck-fan${live ? " is-live" : ""}${cardsOrdered.length === MAX_SQUAD ? " is-six" : ""}" data-deck-fan="${esc(row.email)}" aria-label="${esc(row.name)}'s fanned side">
            ${webgl ? `<img class="deck-fan-snap" data-deck-snap="${esc(row.email)}" alt="" width="420" height="280"${live ? " hidden" : ""}>` : ""}
            ${live && webgl ? `<div class="deck-fan-live" data-deck-live="${esc(row.email)}" aria-label="Live 3D fan. Drag to tilt, tap a card to inspect."></div>` : ""}
            ${(!webgl || !live) ? `<div class="deck-hand${cardsOrdered.length === MAX_SQUAD ? " is-six" : ""}">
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
            </div>` : ""}
            <p class="deck-fan-cue">${live ? "Live 3D · tap a champion to open the Loupe" : "Tap the fan to bring it into live 3D"}</p>
            ${!live ? `<button type="button" class="deck-fan-activate" data-deck-live-btn="${esc(row.email)}">Open live 3D fan</button>` : ""}
          </div>`)
      : `<p class="deck-waiting">Seated — still picking their team.</p>`;
    const rowSealId = squadSealHouse(row);
    const rowSealTeam = teamById(rowSealId);
    const rowLocked = row.squad.length >= SQUAD;
    return `
      <li class="deck-row">
        <div class="deck-row-head">
          <i class="deck-rank">${index + 1}</i>
          <div class="deck-who">
            <b>${esc(row.name)}</b>
            <div class="deck-tags">
              ${row.squad.length === MAX_SQUAD ? `<span class="deck-tag is-wild">6 · Wild</span>` : ""}
              ${houseObj && row.stake
                ? `<span class="deck-tag is-house" style="--c:${houseObj.colour}">${waxSealHtml(houseObj.id, { mode: "svg", interactive: false, className: "deck-wax-seal" })}${esc(houseObj.name)} ×${row.stake}</span>`
                : rowLocked
                  ? `<span class="deck-tag is-sealed" style="--c:${rowSealTeam?.colour || "#e2b43a"}">${waxSealHtml(rowSealId, { mode: "svg", interactive: false, className: "deck-wax-seal" })}Sealed</span>`
                  : ""}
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

  const mySealId = squadSealHouse(me);
  const mySealTeam = teamById(mySealId);
  const stampNow = justLockedStamp;
  justLockedStamp = false;

  const sideCountWord = me?.squad.length === MAX_SQUAD ? "Locked six (Wildcard)" : "Locked five";
  const seated = me ? `
    <div class="bet-strip">
      <div class="bet-strip-left">
        ${hasFullSide ? waxSealHtml(mySealId, { mode: "baked", interactive: true, className: "bet-strip-wax" }) : ""}
        <p><b>${esc(me.name)}</b><span>${hasFullSide ? `${sideCountWord} (${squadCost(me.squad)}/${BANK} pts)` : `${me.squad.length}/${maxSquadFor(me.squad)} locked`}${me.house && me.stake ? `  ·  ${esc(teamById(me.house)?.name)} ×${me.stake}` : ""}</span></p>
      </div>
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

      ${inCeremony ? `
        <div class="pack-stage is-ceremony">
          <div id="pack-stage-slot" class="pack-stage-slot" aria-label="Sealed foil pouch waiting for your house wax seal."></div>
          <div class="wax-ceremony" id="wax-ceremony">
            <p class="wax-kicker">Lock-in ceremony</p>
            <h3>Press your house seal</h3>
            <p class="hint">Hold the wax stamp to seal the pouch. The gold strip then tears and your locked side deals into the fan.</p>
            <button type="button" class="wax-stamp" id="wax-stamp" style="--c:${ceremony.colour}" aria-label="Press and hold to stamp your house wax seal">
              <i aria-hidden="true"></i>
              <b>Hold to stamp</b>
              <em id="wax-stamp-meter" aria-hidden="true"></em>
            </button>
            <button type="button" class="ghost" id="wax-tap">Tap to stamp</button>
          </div>
          <p class="stage-cue" id="ceremony-cue">Press and hold the wax seal. Tap works too.</p>
        </div>
      ` : isDrafting ? `
        ${draftHudHtml}
        ${playmatHtml(picks, webgl, esc, reduce)}
        <p class="stage-cue">${esc(draftHintText)}</p>
        ${draftActionsHtml}
      ` : `
        <div class="locked-banner" style="--seal-c:${mySealTeam?.colour || "#e2b43a"}">
          <div class="locked-banner-copy">
            <p class="locked-banner-kicker">${hasFullSide ? `Sealed in wax · ${esc(mySealTeam?.name || "Estate")}` : "Table status"}</p>
            <h3>Your side</h3>
            <p class="hint">${me?.squad.length === MAX_SQUAD ? "Six-card Wildcard deck locked for the duel." : locked && !hasFullSide ? "The table closed on Boxing Day at 10:00." : "Locked for the duel."} Tap any champion to hold the 3D card in the light.</p>
          </div>
          ${hasFullSide ? `
            <div class="locked-wax-wrap">
              ${waxSealHtml(mySealId, { mode: "baked", interactive: true, stamp: stampNow, tapStamp: true, source: "locked-squad", className: "locked-wax-seal" })}
              <span class="locked-wax-label">Sealed</span>
            </div>` : ""}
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
          <p class="hint">${rows.length ? `${rows.length} ${rows.length === 1 ? "player" : "players"} seated. Open a wax envelope, then tap a champion for the 3D Loupe.` : "Decks appear here as everyone locks in."}</p>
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
      <div id="card-entrance" class="card-entrance" hidden>
        <video id="card-entrance-film" playsinline muted autoplay></video>
        <button type="button" class="card-entrance-skip" id="card-entrance-skip">Skip</button>
      </div>
      <div class="loupe-shell">
        <div class="loupe-top">
          <span id="loupe-house" class="loupe-house"></span>
          <div class="loupe-top-actions">
            <button type="button" class="loupe-zoom" id="loupe-zoom" hidden aria-label="Reset zoom">1.0× ↺</button>
            <button type="button" class="loupe-close" data-loupe-close aria-label="Close card">Close</button>
          </div>
        </div>
        <div id="loupe-card-slot" class="loupe-card-slot" aria-label="Spin to inspect, pinch or double-tap to zoom">
          <div id="loupe-fallback" class="loupe-fallback" hidden></div>
          <button type="button" class="loupe-download" id="loupe-download" aria-label="Download card PNG">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14"/>
            </svg>
          </button>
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
          <p class="loupe-hint" id="loupe-hint">Spin to inspect · Pinch or double-tap to zoom</p>
        </div>
      </div>
    </div>`;
}

const FINALE_STEPS = [
  { name: "curtain", delay: 0 },
  { name: "house-reveal", delay: 900 },
  { name: "trophy-burst", delay: 2050 },
  { name: "laurels", delay: 3200 },
  { name: "standings", delay: 4300 }
];

function computeFinaleData(state, cup, spice) {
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
  return { fantasy, rows, mvp, awardTeam, ordered, leader, tied, champ, gamblerTied, gambler, field };
}

function finaleTrophyFallbackSvg(accent) {
  return `
    <svg viewBox="0 0 120 150" aria-hidden="true">
      <defs>
        <linearGradient id="ft-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff6d6" />
          <stop offset="48%" stop-color="#e2b43a" />
          <stop offset="100%" stop-color="#8c6012" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="134" rx="44" ry="8" fill="${accent}" opacity="0.28" />
      <rect x="26" y="116" width="68" height="16" rx="4" fill="#10251c" stroke="#e2b43a" stroke-width="1.5" />
      <path d="M52 84h16l6 32H46z" fill="url(#ft-gold)" />
      <path d="M26 24h68c0 34-12 58-34 62C38 82 26 58 26 24z" fill="url(#ft-gold)" />
      <path d="M26 32C12 32 10 54 24 62M94 32c14 0 16 22 2 30" fill="none" stroke="url(#ft-gold)" stroke-width="5" stroke-linecap="round" />
      <circle cx="60" cy="54" r="11" fill="${accent}" stroke="#fff4cc" stroke-width="2" />
    </svg>`;
}

export function finaleHtml(state, cup, spice, esc) {
  const { rows, mvp, awardTeam, ordered, tied, champ, gamblerTied, gambler, field } = computeFinaleData(state, cup, spice);
  const winColor = champ?.colour || "#e2b43a";
  const hero = champ ? heroOf(champ) : null;
  const poster = champ ? `assets/videos/${champ.id}-champions-poster.jpg` : "assets/veranda.jpg";
  const sealTeamId = champ ? champ.id : "estate";

  const mvpPrimary = mvp[0] || null;
  const mvpColor = mvpPrimary ? teamColour(mvpPrimary.teamId) : "#e2b43a";
  const mvpPortraitsHtml = mvp.length
    ? `<div class="finale-mvp-portraits">${mvp.slice(0, 3).map((p) => `
        <span class="finale-mvp-portrait" style="--laurel-c:${teamColour(p.teamId)}">
          <img src="${esc(cardMeta(p.id).art)}" alt="${esc(p.name)}" width="120" height="120" loading="lazy">
        </span>`).join("")}</div>`
    : `<div class="finale-mvp-placeholder" aria-hidden="true">${waxSealHtml("estate", { mode: "svg", interactive: false, size: "38px" })}</div>`;

  const gamblerSealId = gambler ? squadSealHouse(gambler) : "estate";
  const gamblerSquadHtml = gambler?.squad?.length
    ? `<div class="finale-gambler-squad" aria-label="${esc(gambler.name)}'s squad">${gambler.squad.slice(0, 6).map((pid) => {
        const p = person(pid);
        return p ? `<img src="${esc(cardMeta(pid).art)}" alt="${esc(p.name)}" width="56" height="56" loading="lazy">` : "";
      }).join("")}</div>`
    : "";

  const houseRowsHtml = ordered.map((team, idx) => {
    const isTop = idx === 0 && ((cup[team.id] || 0) > 0 || awardTeam?.id === team.id);
    const ptsText = `${formatPoints(cup[team.id] || 0)} cup${spice[team.id] > 0 ? ` · ${formatPoints(spice[team.id])} spice` : ""}`;
    return `
      <li class="${isTop ? "is-top" : ""}" style="--row-c:${team.colour}">
        <i class="finale-rank">${idx + 1}</i>
        ${waxSealHtml(team.id, { mode: "svg", interactive: false, className: "finale-row-wax" })}
        <span class="finale-row-main">
          <b>${esc(team.name)}</b>
          <small>${esc(heroOf(team).title)}${awardTeam?.id === team.id ? " · Cup Winners 2026" : ""}</small>
        </span>
        <strong class="finale-row-score">${esc(ptsText)}</strong>
      </li>`;
  }).join("");

  const boardRowsHtml = rows.length
    ? `<ol class="finale-board-list">${rows.map((row, index) => {
        const sealId = squadSealHouse(row);
        const houseObj = row.house ? teamById(row.house) : null;
        const rowColor = houseObj?.colour || teamById(sealId)?.colour || "#e2b43a";
        const sub = houseObj && row.stake
          ? `${houseObj.name} ×${row.stake}${row.paid ? ` (+${row.paid})` : ""}`
          : row.squad.length ? `${row.squad.length} champions sealed` : "Seated";
        return `
          <li class="${index === 0 && row.score > 0 ? "is-top" : ""}" style="--row-c:${rowColor}">
            <i class="finale-rank">${index + 1}</i>
            ${waxSealHtml(sealId, { mode: "svg", interactive: false, className: "finale-row-wax" })}
            <span class="finale-row-main">
              <b>${esc(row.name)}</b>
              <small>${esc(sub)}</small>
            </span>
            <strong class="finale-row-score">${row.score}</strong>
          </li>`;
      }).join("")}</ol>`
    : `<p class="finale-empty">The cloth is clear.</p>`;

  const fieldRowsHtml = field.map((player, index) => {
    const col = teamColour(player.teamId);
    return `
      <li class="${index === 0 && player.points > 0 ? "is-top" : ""}" style="--row-c:${col}">
        <i class="finale-rank">${index + 1}</i>
        <img class="finale-field-avatar" src="${esc(cardMeta(player.id).art)}" alt="" width="64" height="64" loading="lazy">
        <span class="finale-row-main">
          <b>${esc(player.name)}</b>
          <small>${esc(player.teamName)}</small>
        </span>
        <strong class="finale-row-score">${player.points}</strong>
      </li>`;
  }).join("");

  const awardDownloadHtml = awardTeam
    ? `<a class="award-dl" href="assets/awards/${awardTeam.id}-winner.png?v=3" download="${esc(awardTeam.name)} Cup Winners 2026.png">Download ${esc(awardTeam.name)} trophy</a>`
    : "";

  return `
    <header class="finale-bar" aria-label="Finale cinema controls">
      <ol class="finale-steps" aria-hidden="true">
        ${FINALE_STEPS.map((s, i) => `<li data-finale-pip="${i}" title="${s.name}"></li>`).join("")}
      </ol>
      <div class="finale-bar-actions">
        <button type="button" class="finale-ctrl" id="finale-skip">Skip</button>
        <button type="button" class="finale-ctrl is-primary" id="finale-replay">Replay</button>
        <form method="dialog" class="finale-close-form"><button type="submit" class="finale-ctrl" id="finale-close" value="close">Close</button></form>
      </div>
    </header>

    <section class="finale-beat finale-curtain" data-finale-beat="0">
      <p class="finale-kicker">Boxing Day Finale · Port Edward MMXXVI</p>
      <p class="finale-chrome-title">Caribbean Estates</p>
      <span class="finale-chrome-rule" aria-hidden="true"></span>
    </section>

    <section class="finale-beat finale-hero" data-finale-beat="1" style="--win-c:${winColor}">
      <div class="finale-hero-media">
        <img class="finale-hero-poster" src="${poster}" alt="" width="720" height="1280">
        ${champ ? `<video class="finale-hero-film" playsinline muted loop preload="metadata" poster="${poster}" data-finale-film="assets/videos/${champ.id}-champions.mp4" aria-hidden="true"></video>` : ""}
      </div>
      <div class="finale-hero-scrim" aria-hidden="true"></div>
      <div class="finale-hero-content">
        <div class="finale-hero-copy">
          <p class="finale-house-tag">${champ ? esc(awardTeam ? `Cup Winners 2026 · ${hero.title}` : `Leading House · ${hero.title}`) : tied ? "Shared Crown · Dead Heat" : "Boxing Day Preview"}</p>
          <h2 id="finale-title">${champ ? esc(champ.name) : "The Night"}</h2>
          <p class="finale-hero-sub">${champ ? `${esc(champ.name)} takes the Caribbean Estates Cup. ${esc(hero.line)}` : tied ? "Two houses stand level at the summit of the board." : "The cup awaits its champion on Boxing Day."}</p>
          ${champ ? `<p class="finale-hero-roster">${esc(champ.players.map((p) => p.name).join("  ·  "))}</p>` : ""}
        </div>
        <div class="finale-seal-stage">
          <div id="finale-wax-host" class="finale-wax-hero" data-seal-team="${sealTeamId}" aria-label="${esc(champ ? `${champ.name} sculpted wax seal` : "Caribbean Estates wax seal")}"></div>
          <p class="finale-seal-cue">Drag seal</p>
        </div>
      </div>
    </section>

    <section class="finale-beat finale-trophy-card" data-finale-beat="2" style="--win-c:${winColor}">
      <div class="finale-trophy-head">
        <p>${champ ? `${esc(champ.name)} · Trophy & Medal` : "2026 Championship Cup"}</p>
        <span>Drag to turn</span>
      </div>
      <div id="finale-trophy-stage" class="finale-trophy-stage" aria-label="3D Championship Cup and winning house medal spotlight. Drag to spin.">
        <canvas id="finale-trophy-canvas"></canvas>
        <div class="finale-trophy-fallback" hidden>
          ${finaleTrophyFallbackSvg(winColor)}
          ${waxSealHtml(sealTeamId, { mode: "svg", interactive: false, size: "72px" })}
        </div>
      </div>
    </section>

    <section class="finale-beat finale-awards" data-finale-beat="3">
      <article class="finale-laurel" style="--laurel-c:${mvpColor}">
        <p class="finale-laurel-kicker">Most Valuable Player</p>
        <div class="finale-laurel-head">
          ${mvpPortraitsHtml}
          <h3>${mvp.length ? esc(mvp.map((player) => player.name).join(" & ")) : "Still quiet"}</h3>
        </div>
        <p class="finale-laurel-meta">${mvp.length ? `${esc(mvp.map((player) => player.teamName).filter((name, index, list) => list.indexOf(name) === index).join(", "))} · ${mvp[0].points} pts` : "Play a game and the field starts scoring."}</p>
      </article>
      <article class="finale-laurel is-gambler">
        <p class="finale-laurel-kicker">The Gambler</p>
        <div class="finale-laurel-head">
          ${waxSealHtml(gamblerSealId, { mode: "svg", interactive: false, className: "finale-gambler-seal" })}
          <h3>${gambler ? esc(gambler.name) : gamblerTied ? "Shared" : "No score yet"}</h3>
        </div>
        <p class="finale-laurel-meta">${gambler ? `${gambler.score} pts on the board` : gamblerTied ? `${esc(rows[0].name)} and ${esc(rows[1].name)} are level on ${rows[0].score}.` : "The laurel waits until a side scores."}</p>
        ${gamblerSquadHtml}
      </article>
    </section>

    <section class="finale-beat finale-standings" data-finale-beat="4">
      <div class="finale-card">
        <h3>The Cup</h3>
        <ol class="finale-house-list">${houseRowsHtml}</ol>
      </div>
      <div class="finale-card">
        <h3>The Board</h3>
        ${boardRowsHtml}
      </div>
      <div class="finale-card">
        <h3>On the Field</h3>
        <ol class="finale-field-list">${fieldRowsHtml}</ol>
      </div>
      <div class="finale-footer-actions">
        ${awardDownloadHtml}
        <button type="button" class="gold" id="finale-replay-foot">Replay cinema</button>
        <form method="dialog" class="finale-close-form"><button type="submit" class="ghost" id="finale-close-foot" value="close">Close</button></form>
      </div>
    </section>`;
}

// 4-house metallic confetti particle burst (heavily weighted toward the winning house)
function startFinaleConfetti(canvas, winnerColor, reduced) {
  if (!canvas || reduced) return { stop() {} };
  const ctx = canvas.getContext("2d");
  if (!ctx) return { stop() {} };

  const allHouseColors = teams.map((t) => t.colour);
  const winHex = winnerColor || "#e2b43a";
  const pickColor = () => {
    const r = Math.random();
    if (r < 0.56) return winHex;
    if (r < 0.7) return "#fff2bf";
    return allHouseColors[Math.floor(Math.random() * allHouseColors.length)];
  };

  let width = 1;
  let height = 1;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth || 390;
    height = window.innerHeight || 844;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  const count = width < 520 ? 115 : 165;
  const pieces = [];
  for (let i = 0; i < count; i += 1) {
    const cannon = i % 3; // 0 = left cannon, 1 = right cannon, 2 = top gala shower
    let x;
    let y;
    let vx;
    let vy;
    if (cannon === 0) {
      x = width * (0.04 + Math.random() * 0.14);
      y = height * (0.72 + Math.random() * 0.18);
      vx = 180 + Math.random() * 340;
      vy = -(480 + Math.random() * 380);
    } else if (cannon === 1) {
      x = width * (0.82 + Math.random() * 0.14);
      y = height * (0.72 + Math.random() * 0.18);
      vx = -(180 + Math.random() * 340);
      vy = -(480 + Math.random() * 380);
    } else {
      x = width * Math.random();
      y = -20 - Math.random() * height * 0.35;
      vx = (Math.random() - 0.5) * 140;
      vy = 90 + Math.random() * 190;
    }
    pieces.push({
      x,
      y,
      vx,
      vy,
      w: 6 + Math.random() * 7,
      h: 4 + Math.random() * 9,
      color: pickColor(),
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 10,
      tilt: Math.random() * Math.PI * 2,
      vTilt: 4 + Math.random() * 8,
      wobble: Math.random() * Math.PI * 2,
      isGold: Math.random() < 0.22
    });
  }

  let frame = 0;
  let stopped = false;
  const started = performance.now();
  let lastNow = started;
  const DURATION = 5400;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    ctx.clearRect(0, 0, width, height);
  };

  const tick = (now) => {
    if (stopped) return;
    const elapsed = now - started;
    if (elapsed > DURATION) {
      stop();
      return;
    }
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
    lastNow = now;
    const fade = elapsed > DURATION - 1300 ? Math.max(0, (DURATION - elapsed) / 1300) : 1;

    ctx.clearRect(0, 0, width, height);
    for (const p of pieces) {
      p.vy += 420 * dt; // gravity
      p.vx *= Math.pow(0.985, dt * 60);
      p.vy *= Math.pow(0.992, dt * 60);
      p.wobble += 3.2 * dt;
      p.x += (p.vx + Math.sin(p.wobble) * 34) * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;
      p.tilt += p.vTilt * dt;

      if (p.y > height + 40) continue;
      const scaleY = Math.cos(p.tilt);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.max(0.18, Math.abs(scaleY)));
      ctx.globalAlpha = fade * (0.78 + 0.22 * Math.abs(scaleY));
      ctx.fillStyle = p.isGold && Math.abs(scaleY) > 0.85 ? "#fff9e0" : p.color;
      ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      ctx.restore();
    }
  };

  frame = requestAnimationFrame(tick);
  return { stop };
}

// 3D Trophy & Winning House Enamel Medal Spotlight tinted to winner's house color
function mountFinaleTrophy(stageEl, winnerTeam, reduced) {
  const canvas = stageEl?.querySelector("#finale-trophy-canvas");
  const fallback = stageEl?.querySelector(".finale-trophy-fallback");
  if (!stageEl || !canvas || !canWaxWebGL()) {
    if (canvas) canvas.hidden = true;
    if (fallback) fallback.hidden = false;
    return { stop() {} };
  }
  canvas.hidden = false;
  if (fallback) fallback.hidden = true;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    });
  } catch {
    canvas.hidden = true;
    if (fallback) fallback.hidden = false;
    return { stop() {} };
  }

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const accentHex = winnerTeam?.colour || "#e2b43a";
  const accentColor = new THREE.Color(accentHex);

  // Studio environment cube tinted subtly by the winning house color
  const envRoom = new THREE.Scene();
  const envBox = new THREE.BoxGeometry(16, 16, 16);
  const envMats = [
    0xffeec2,
    accentColor.clone().lerp(new THREE.Color(0xffffff), 0.35),
    0xfff6dc,
    0x0c0a07,
    0xfff1cc,
    accentColor.clone().multiplyScalar(0.45)
  ].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide }));
  envRoom.add(new THREE.Mesh(envBox, envMats));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(envRoom, 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
  envBox.dispose();
  envMats.forEach((m) => m.dispose());

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
  camera.position.set(0, 0.55, 5.2);
  camera.lookAt(0, 0.25, 0);

  scene.add(new THREE.AmbientLight(0xfff4df, 0.32));
  const key = new THREE.DirectionalLight(0xfff4d6, 3.2);
  key.position.set(-2.4, 4.5, 4.0);
  scene.add(key);
  const houseSpot = new THREE.PointLight(accentColor, 7.5, 11);
  houseSpot.position.set(2.2, 1.9, 2.2);
  scene.add(houseSpot);
  const houseRim = new THREE.DirectionalLight(accentColor, 2.4);
  houseRim.position.set(3.2, 1.8, -3.0);
  scene.add(houseRim);

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4d581,
    metalness: 1.0,
    roughness: 0.16,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.65
  });
  const darkGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xc59532,
    metalness: 0.96,
    roughness: 0.24,
    clearcoat: 0.7,
    envMapIntensity: 1.3
  });
  const plinthMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1e17,
    metalness: 0.08,
    roughness: 0.24,
    clearcoat: 0.85
  });
  const gemMat = new THREE.MeshPhysicalMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.28,
    metalness: 0.12,
    roughness: 0.1,
    clearcoat: 1.0
  });

  const rig = new THREE.Group();
  rig.position.set(0, -0.58, 0);
  scene.add(rig);

  // Octagonal plinth + house-tinted halo collar
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.26, 8), plinthMat);
  plinth.rotation.y = Math.PI / 8;
  plinth.position.y = 0.0;
  const plinthRim = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.72, 0.035, 8), darkGoldMat);
  plinthRim.rotation.y = Math.PI / 8;
  plinthRim.position.y = 0.14;
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.02, 12, 72),
    new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.72 })
  );
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.y = -0.11;
  rig.add(plinth, plinthRim, haloRing);

  // Turned championship chalice
  const profile = [
    [0.01, 0.16], [0.46, 0.16], [0.46, 0.21], [0.34, 0.27], [0.16, 0.42],
    [0.13, 0.54], [0.23, 0.62], [0.14, 0.72], [0.28, 0.88], [0.48, 1.05],
    [0.58, 1.32], [0.64, 1.62], [0.69, 1.76], [0.64, 1.79], [0.58, 1.62],
    [0.45, 1.18], [0.01, 0.94]
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const cupMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 72), goldMat);
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.665, 0.024, 14, 72), goldMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 1.77;
  rig.add(cupMesh, rimRing);

  // Winning house cabochon jewel set into front of knop
  const gemMount = new THREE.Group();
  const gemBezel = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 10, 28), darkGoldMat);
  const gemStone = new THREE.Mesh(new THREE.SphereGeometry(0.072, 24, 16), gemMat);
  gemStone.scale.set(1, 1, 0.5);
  gemMount.add(gemBezel, gemStone);
  gemMount.position.set(0, 0.62, 0.22);
  rig.add(gemMount);

  // Twin S-scroll handles
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.62, 1.64, 0),
      new THREE.Vector3(side * 0.92, 1.70, 0),
      new THREE.Vector3(side * 0.98, 1.44, 0),
      new THREE.Vector3(side * 0.80, 1.14, 0),
      new THREE.Vector3(side * 0.44, 0.98, 0)
    ]);
    rig.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.036, 12, false), goldMat));
  });

  // Companion Winning House Enamel Medal angled beside the chalice
  let frame = 0;
  let stopped = false;
  const medalGroup = new THREE.Group();
  const medalCanvas = document.createElement("canvas");
  medalCanvas.width = 256;
  medalCanvas.height = 256;
  const mctx = medalCanvas.getContext("2d");
  const drawMedalFallback = () => {
    const g = mctx.createRadialGradient(128, 110, 16, 128, 128, 128);
    g.addColorStop(0, accentHex);
    g.addColorStop(0.75, "#0d241b");
    g.addColorStop(1, "#06110d");
    mctx.fillStyle = g;
    mctx.fillRect(0, 0, 256, 256);
    mctx.fillStyle = "#f7efe0";
    mctx.textAlign = "center";
    mctx.textBaseline = "middle";
    mctx.font = "650 74px Fraunces, Georgia, serif";
    mctx.fillText(winnerTeam ? winnerTeam.name.slice(0, 1) : "CE", 128, 134);
  };
  drawMedalFallback();
  const medalTex = new THREE.CanvasTexture(medalCanvas);
  medalTex.colorSpace = THREE.SRGBColorSpace;
  if (winnerTeam?.crest) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (stopped) return;
      mctx.clearRect(0, 0, 256, 256);
      mctx.save();
      mctx.beginPath();
      mctx.arc(128, 128, 122, 0, Math.PI * 2);
      mctx.clip();
      mctx.drawImage(img, 0, 0, 256, 256);
      mctx.restore();
      medalTex.needsUpdate = true;
      if (reduced) renderer.render(scene, camera);
    };
    img.src = winnerTeam.crest;
  }

  const medalDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 56), goldMat);
  const medalFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.35, 48),
    new THREE.MeshPhysicalMaterial({ map: medalTex, roughness: 0.34, metalness: 0.06, clearcoat: 0.85 })
  );
  medalFace.rotation.x = -Math.PI / 2;
  medalFace.position.y = 0.045;
  const medalRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.024, 12, 56), darkGoldMat);
  medalRim.rotation.x = Math.PI / 2;
  medalGroup.add(medalDrum, medalFace, medalRim);
  medalGroup.position.set(1.18, 0.42, 0.34);
  medalGroup.rotation.set(1.18, -0.35, 0);
  rig.add(medalGroup);

  // Floating house-tinted golden dust motes
  const moteCount = 56;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i += 1) {
    motePos[i * 3] = (Math.random() - 0.5) * 3.8;
    motePos[i * 3 + 1] = Math.random() * 2.4 - 0.2;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: accentColor.clone().lerp(new THREE.Color(0xfff4cf), 0.5),
    size: 0.055,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  rig.add(motes);

  // Drag-to-spin interaction
  let dragging = false;
  let lastX = 0;
  let targetYaw = -0.22;
  let userYaw = -0.22;
  let spinVel = 0;
  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    spinVel = 0;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    targetYaw += dx * 0.012;
    spinVel = Math.max(-6, Math.min(6, dx * 0.14));
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove, { passive: true });
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  const fit = () => {
    const w = Math.max(120, stageEl.clientWidth || 320);
    const h = Math.max(120, stageEl.clientHeight || 200);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w < 380 ? 5.9 : 5.1;
    camera.updateProjectionMatrix();
  };
  fit();
  const watch = new ResizeObserver(fit);
  watch.observe(stageEl);

  let lastNow = 0;
  let elapsed = 0;

  const renderFrame = (now) => {
    if (stopped) return;
    if (!reduced) frame = requestAnimationFrame(renderFrame);
    const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001)) : 0.016;
    lastNow = now;
    elapsed += dt;

    if (!dragging && Math.abs(spinVel) > 0.01) {
      targetYaw += spinVel * dt;
      spinVel *= Math.exp(-3.2 * dt);
    }
    userYaw += (targetYaw - userYaw) * (1 - Math.exp(-10 * dt));
    rig.rotation.y = userYaw + (reduced ? 0 : elapsed * 0.34);

    if (!reduced) {
      medalGroup.position.y = 0.42 + Math.sin(elapsed * 1.4) * 0.06;
      medalGroup.rotation.y = -0.35 + Math.sin(elapsed * 0.9) * 0.35;
      const arr = moteGeo.attributes.position.array;
      for (let i = 0; i < moteCount; i += 1) {
        arr[i * 3 + 1] += 0.14 * dt;
        if (arr[i * 3 + 1] > 2.2) arr[i * 3 + 1] = -0.2;
      }
      moteGeo.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
  };

  if (reduced) {
    renderFrame(performance.now());
  } else {
    frame = requestAnimationFrame(renderFrame);
  }

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      scene.traverse((obj) => {
        obj.geometry?.dispose?.();
        const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
        for (const m of mats) {
          m.map?.dispose?.();
          m.dispose?.();
        }
      });
      envTex?.dispose?.();
      renderer.dispose();
    }
  };
}

export function stopFinaleCinema() {
  if (!activeFinale) return;
  activeFinale.stop();
  activeFinale = null;
}

export function mountFinaleCinema(dialog, state, cup, spice) {
  stopFinaleCinema();
  if (!dialog) return;

  const { champ } = computeFinaleData(state, cup, spice);
  const winColor = champ?.colour || "#e2b43a";
  const sealTeamId = champ ? champ.id : "estate";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  dialog.style.setProperty("--win-c", winColor);
  dialog.scrollTop = 0;

  const confettiCanvas = dialog.querySelector("#finale-confetti");
  const skipBtn = dialog.querySelector("#finale-skip");
  const replayBtn = dialog.querySelector("#finale-replay");
  const replayFootBtn = dialog.querySelector("#finale-replay-foot");
  const waxHost = dialog.querySelector("#finale-wax-host");
  const trophyStage = dialog.querySelector("#finale-trophy-stage");
  const film = dialog.querySelector(".finale-hero-film");
  const beats = [...dialog.querySelectorAll("[data-finale-beat]")];
  const pips = [...dialog.querySelectorAll("[data-finale-pip]")];

  let timers = [];
  let confetti = null;
  let waxHandle = null;
  let trophyHandle = null;
  let stopped = false;

  const clearTimers = () => {
    for (const id of timers) window.clearTimeout(id);
    timers = [];
  };

  const emitStep = (stepName, index, extra = {}) => {
    window.dispatchEvent(new CustomEvent("ce:finale-step", {
      detail: {
        step: stepName,
        index,
        total: FINALE_STEPS.length,
        winnerId: champ?.id || null,
        winnerName: champ?.name || null,
        reduced: reduce,
        skipped: false,
        complete: index >= FINALE_STEPS.length - 1,
        ...extra
      }
    }));
  };

  const startHouseFilm = () => {
    if (!film || reduce) return;
    const src = film.dataset.finaleFilm;
    if (!src) return;
    if (!film.getAttribute("src")) film.src = src;
    film.muted = true;
    film.defaultMuted = true;
    film.playsInline = true;
    try { film.currentTime = 0; } catch { /* not ready */ }
    const playPromise = film.play();
    film.onplaying = () => film.classList.add("is-playing");
    film.onerror = () => film.classList.remove("is-playing");
    if (playPromise?.catch) playPromise.catch(() => film.classList.remove("is-playing"));
  };

  const stopHouseFilm = () => {
    if (!film) return;
    film.pause();
    film.classList.remove("is-playing");
  };

  const updatePips = (activeIdx, finished) => {
    pips.forEach((pip, idx) => {
      pip.classList.toggle("is-done", finished || idx < activeIdx);
      pip.classList.toggle("is-active", !finished && idx === activeIdx);
    });
  };

  const revealUpTo = (index, stepName, extra = {}) => {
    if (stopped) return;
    dialog.dataset.finaleStep = stepName;
    beats.forEach((el, idx) => {
      el.classList.toggle("is-revealed", idx <= index);
    });
    const complete = index >= FINALE_STEPS.length - 1;
    dialog.dataset.finaleComplete = complete ? "true" : "false";
    updatePips(index, complete);
    if (skipBtn) skipBtn.hidden = complete;
    emitStep(stepName, index, extra);
  };

  // Mount live 3D wax seal & 3D trophy highlight (2 temporary WebGL contexts disposed on close)
  if (waxHost) {
    waxHandle = mountWaxSeal(waxHost, sealTeamId, {
      mode: "live",
      interactive: true,
      stamp: false,
      source: "finale"
    });
  }
  if (trophyStage) {
    trophyHandle = mountFinaleTrophy(trophyStage, champ, reduce);
  }

  const runSequence = (isReplay = false, forceAnimate = false) => {
    clearTimers();
    confetti?.stop();
    confetti = null;
    stopHouseFilm();
    dialog.scrollTop = 0;

    if (reduce && !forceAnimate) {
      dialog.dataset.finaleReduced = "true";
      revealUpTo(FINALE_STEPS.length - 1, "standings", { reduced: true, replay: isReplay });
      waxHandle?.stamp("finale");
      return;
    }

    dialog.dataset.finaleReduced = "false";
    beats.forEach((el) => el.classList.remove("is-revealed"));
    dialog.dataset.finaleComplete = "false";
    if (skipBtn) skipBtn.hidden = false;

    FINALE_STEPS.forEach((step, idx) => {
      const id = window.setTimeout(() => {
        if (stopped) return;
        revealUpTo(idx, step.name, { replay: isReplay });
        if (step.name === "house-reveal") {
          startHouseFilm();
          waxHandle?.stamp("finale");
        } else if (step.name === "trophy-burst") {
          confetti?.stop();
          confetti = startFinaleConfetti(confettiCanvas, winColor, false);
        }
      }, step.delay);
      timers.push(id);
    });
  };

  const onSkip = () => {
    clearTimers();
    confetti?.stop();
    confetti = null;
    revealUpTo(FINALE_STEPS.length - 1, "standings", { skipped: true });
    startHouseFilm();
  };

  const onReplay = () => {
    runSequence(true, true);
  };

  skipBtn?.addEventListener("click", onSkip);
  replayBtn?.addEventListener("click", onReplay);
  replayFootBtn?.addEventListener("click", onReplay);

  activeFinale = {
    stop() {
      if (stopped) return;
      stopped = true;
      clearTimers();
      confetti?.stop();
      stopHouseFilm();
      waxHandle?.dispose();
      trophyHandle?.stop();
      stopWaxSeals(dialog);
      skipBtn?.removeEventListener("click", onSkip);
      replayBtn?.removeEventListener("click", onReplay);
      replayFootBtn?.removeEventListener("click", onReplay);
      delete dialog.dataset.finaleStep;
      delete dialog.dataset.finaleComplete;
      delete dialog.dataset.finaleReduced;
    }
  };

  runSequence(false, false);
}

export function bindBets(root, state, hooks) {
  stopBetsTable();
  hydrateWaxSeals(root);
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
  const downloadBtn = root.querySelector("#loupe-download");
  let loupeCardId = null;

  const defaultLoupeHint = "Spin to inspect · Pinch or double-tap to zoom";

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

  const entrance = root.querySelector("#card-entrance");
  const entranceFilm = root.querySelector("#card-entrance-film");
  const stopEntrance = () => {
    if (entranceFilm) {
      entranceFilm.onended = null;
      entranceFilm.onerror = null;
      entranceFilm.pause();
      entranceFilm.removeAttribute("src");
    }
    if (entrance) entrance.hidden = true;
  };
  const playEntrance = (id) => {
    const src = ENTRANCE_FILM[id];
    if (!src || !entrance || !entranceFilm) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    entrance.hidden = false;
    entranceFilm.muted = true;
    entranceFilm.defaultMuted = true;
    entranceFilm.playsInline = true;
    entranceFilm.setAttribute("playsinline", "");
    entranceFilm.src = src;
    const skip = () => stopEntrance();
    entranceFilm.onended = skip;
    entranceFilm.onerror = skip;
    const attempt = entranceFilm.play();
    if (attempt && attempt.catch) attempt.catch(skip);
  };

  const closeLoupe = () => {
    if (!loupe || loupe.hidden) return;
    stopEntrance();
    loupe.hidden = true;
    loupe.classList.remove("is-zoomed");
    canvas?.classList.remove("is-loupe");
    resetLoupeControls();
    loupeCardId = null;
    gl?.closeLoupe();
  };

  const openLoupe = (id) => {
    const card = roster.get(id);
    if (!card || !loupe) return;
    loupeCardId = id;
    showcaseId = id;
    loupe.dataset.rarity = card.rarity || "common";
    loupe.style.setProperty("--c", card.colour);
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
    playEntrance(id);
    document.dispatchEvent(new CustomEvent("ce:card-reveal", { detail: { rarity: cardMeta(id).rarity } }));
  };

  const focusChip = (idx) => {
    root.querySelectorAll("[data-fan-focus]").forEach((b) => {
      b.classList.toggle("is-focused", Number(b.dataset.fanFocus) === idx);
    });
    gl?.focusFanCard(idx);
  };

  const currentMe = me();
  const hasFull = Boolean(currentMe && currentMe.squad.length >= SQUAD);
  const draft = loadDraft();
  const ceremony = loadCeremony();
  const inCeremony = Boolean(
    ceremony
    && currentMe
    && ceremony.ids.every((id) => currentMe.squad.includes(id))
  );
  const isDrafting = !isLocked() && !inCeremony && (!hasFull || draft.editing);
  const orderedStage = inCeremony ? ceremony.ids : (isDrafting ? orderFan(draft.picks) : []);
  let activeFocusIdx = orderedStage.length ? Math.floor(orderedStage.length / 2) : 0;

  lastSeated = isDrafting ? [...draft.picks] : [...(currentMe?.squad || [])];
  lastWildOpen = isDrafting ? hasWild(draft.picks) : hasWild(currentMe?.squad || []);

  const finishCeremony = () => {
    saveCeremony(null);
    hooks.render();
  };

  const runTearAndDeal = () => {
    if (!ceremony) return;
    saveCeremony({ ...ceremony, phase: "tearing" });
    const cue = root.querySelector("#ceremony-cue");
    const panel = root.querySelector("#wax-ceremony");
    if (panel) panel.hidden = true;
    if (cue) cue.textContent = prefersReducedMotion() ? "Dealing your locked side…" : "The gold strip tears — dealing your locked side.";
    if (!gl) {
      finishCeremony();
      return;
    }
    gl.beginTear(ceremony.ids);
    const started = performance.now();
    const waitFan = () => {
      const mode = gl.stageMode();
      if (mode === "fan" || performance.now() - started > 2600) {
        window.setTimeout(finishCeremony, prefersReducedMotion() ? 80 : 720);
        return;
      }
      requestAnimationFrame(waitFan);
    };
    requestAnimationFrame(waitFan);
  };

  if (gl) {
    gl.bindSlots(root, (idx, id) => {
      if (inCeremony) return;
      if (idx === activeFocusIdx) {
        openLoupe(id);
        return;
      }
      activeFocusIdx = idx;
      focusChip(idx);
    });
    if (inCeremony) {
      gl.showSealed({ colour: ceremony.colour, ids: ceremony.ids });
      if (ceremony.phase === "tearing" || ceremony.phase === "deal") runTearAndDeal();
    } else if (isDrafting) {
      if (orderedStage.length) gl.showPackFan(orderedStage, false);
      else gl.showEmpty();
    } else {
      gl.showEmpty();
    }
  } else if (inCeremony && (ceremony.phase === "tearing" || ceremony.phase === "deal" || prefersReducedMotion())) {
    finishCeremony();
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
    justLockedStamp = true;
    saveDraft(null);
    lastSeated = [];
    lastWildOpen = false;
    if (prefersReducedMotion()) {
      saveCeremony(null);
      emitWaxStamp(squadSealHouse(next), "squad-lock");
      save();
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    saveCeremony({
      ids: ordered,
      phase: "stamp",
      colour: next.house ? teamColour(next.house) : "#e2b43a"
    });
    save();
    window.scrollTo({ top: 0, behavior: "smooth" });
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
    if (pending) {
      saveDraft(null);
      justLockedStamp = true;
      if (!prefersReducedMotion()) {
        const seated = state.league.bettors[email];
        saveCeremony({
          ids: pending,
          phase: "stamp",
          colour: seated?.house ? teamColour(seated.house) : "#e2b43a"
        });
      } else {
        emitWaxStamp(squadSealHouse(state.league.bettors[email]), "squad-lock");
      }
    }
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
  root.querySelector("#card-entrance-skip")?.addEventListener("click", (event) => {
    event.stopPropagation();
    stopEntrance();
  });
  entrance?.addEventListener("click", () => stopEntrance());

  zoomBtn?.addEventListener("click", () => {
    gl?.resetLoupeZoom();
  });

  const stopLoupePointer = (e) => {
    e.stopPropagation();
  };
  downloadBtn?.addEventListener("pointerdown", stopLoupePointer);
  downloadBtn?.addEventListener("pointerup", stopLoupePointer);
  downloadBtn?.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const card = loupeCardId ? roster.get(loupeCardId) : null;
    if (!card || downloadBtn.disabled) return;
    downloadBtn.disabled = true;
    downloadBtn.classList.add("is-busy");
    try {
      await downloadCardKeepsake(card);
    } finally {
      downloadBtn.disabled = false;
      downloadBtn.classList.remove("is-busy");
    }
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

  const stampBtn = root.querySelector("#wax-stamp");
  const tapStamp = root.querySelector("#wax-tap");
  const meter = root.querySelector("#wax-stamp-meter");
  let stampHold = 0;
  let stampRaf = 0;
  const setStampUi = (amount) => {
    gl?.setSealPress(amount);
    if (meter) meter.style.transform = `scaleX(${amount})`;
    stampBtn?.classList.toggle("is-pressing", amount > 0.02 && amount < 1);
  };
  let stampDone = false;
  const completeStamp = () => {
    if (stampDone) return;
    stampDone = true;
    stampHold = 0;
    if (stampRaf) cancelAnimationFrame(stampRaf);
    stampRaf = 0;
    setStampUi(1);
    emitWaxStamp(squadSealHouse(me()), "squad-lock");
    runTearAndDeal();
  };
  const tickStamp = (now) => {
    if (!stampHold) return;
    const amount = Math.min(1, (now - stampHold) / 720);
    setStampUi(amount);
    if (amount >= 1) {
      completeStamp();
      return;
    }
    stampRaf = requestAnimationFrame(tickStamp);
  };
  stampBtn?.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    stampHold = performance.now();
    stampRaf = requestAnimationFrame(tickStamp);
  });
  const cancelStamp = () => {
    if (!stampHold) return;
    stampHold = 0;
    if (stampRaf) cancelAnimationFrame(stampRaf);
    stampRaf = 0;
    setStampUi(0);
  };
  stampBtn?.addEventListener("pointerup", cancelStamp);
  stampBtn?.addEventListener("pointerleave", cancelStamp);
  stampBtn?.addEventListener("pointercancel", cancelStamp);
  stampBtn?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      completeStamp();
    }
  });
  tapStamp?.addEventListener("click", completeStamp);

  const paintDeckSnaps = () => {
    if (!gl) return;
    root.querySelectorAll("[data-deck-snap]").forEach((img) => {
      const email = img.dataset.deckSnap;
      const row = state.league?.bettors?.[email];
      if (!row?.squad?.length) return;
      const url = gl.captureFanSnapshot(orderFan(row.squad), 420, 280);
      if (!url) return;
      img.src = url;
      const live = Boolean(img.closest(".deck-fan")?.classList.contains("is-live"));
      img.hidden = live;
      if (!live) img.closest(".deck-fan")?.querySelector(".deck-hand")?.setAttribute("hidden", "");
    });
  };
  if (gl) {
    requestAnimationFrame(() => window.setTimeout(paintDeckSnaps, 240));
    window.setTimeout(paintDeckSnaps, 1400);
  }

  root.querySelectorAll("[data-deck-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const email = btn.dataset.deckOpen;
      const ui = loadDeckUi();
      if (!ui.opened.includes(email)) ui.opened.push(email);
      ui.live = email;
      saveDeckUi(ui);
      hooks.render();
    });
  });

  root.querySelectorAll("[data-deck-live-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ui = loadDeckUi();
      ui.live = btn.dataset.deckLiveBtn;
      if (!ui.opened.includes(ui.live)) ui.opened.push(ui.live);
      saveDeckUi(ui);
      hooks.render();
    });
  });

  const liveFan = root.querySelector("[data-deck-live]");
  if (gl && liveFan) {
    const email = liveFan.dataset.deckLive;
    const squad = state.league?.bettors?.[email]?.squad || [];
    gl.bindMiniFan(liveFan, orderFan(squad), (_idx, id) => openLoupe(id));
  }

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
