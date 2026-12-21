import { teams, players, teamById } from "./house.js?v=15";
import { formatPoints } from "./score.js";
import {
  BANK, SQUAD, MAX_SQUAD, cardMeta, rarityRank, hasWild, maxSquadFor,
  isLocked, countdown, playerFantasy, squadCost, cleanBettor, orderFan, standings, mvpOf, scoreOf
} from "./league.js?v=5";
import { mountBetsTable, stopBetsTable, canWebGL } from "./cards.js?v=5";

const ME = "ce-bettor";
const DRAFT_STORE = "ce-draft-v2";
const CEREMONY_STORE = "ce-lock-ceremony";
const DECK_UI_STORE = "ce-deck-ui";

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

function loadDraft() {
  try {
    const raw = sessionStorage.getItem(DRAFT_STORE);
    if (!raw) return { picks: [], editing: false, filter: "all", pendingLock: null };
    const parsed = JSON.parse(raw);
    const known = new Set(players().map((p) => p.id));
    const picks = Array.isArray(parsed?.picks)
      ? [...new Set(parsed.picks.filter((id) => known.has(id)))]
      : [];
    const filter = parsed?.filter === "all" || teamById(parsed?.filter) ? parsed.filter : "all";
    const pendingLock = Array.isArray(parsed?.pendingLock)
      ? [...new Set(parsed.pendingLock.filter((id) => known.has(id)))]
      : null;
    return {
      picks,
      editing: Boolean(parsed?.editing),
      filter,
      pendingLock
    };
  } catch {
    return { picks: [], editing: false, filter: "all", pendingLock: null };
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
  if (rarity === "elder") return "Elder";
  if (rarity === "wild") return "Wild";
  return "Common";
}

function teamColour(id) {
  return teamById(id)?.colour || "#e2b43a";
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

  const picks = isDrafting ? draft.picks : [];
  const usedPts = squadCost(picks);
  const leftPts = Math.max(0, BANK - usedPts);
  const draftWild = hasWild(picks);
  const draftLimit = maxSquadFor(picks);
  const canLockDraft = picks.length >= SQUAD && picks.length <= draftLimit && usedPts <= BANK;
  const orderedPicks = orderFan(picks);

  const coinPips = Array.from({ length: BANK }, (_, i) =>
    `<i class="coin-pip${i < leftPts ? " is-full" : ""}" aria-hidden="true"></i>`
  ).join("");

  const draftHudHtml = isDrafting ? `
    <div class="draft-hud liquid" aria-label="Draft budget and team slots">
      <div class="draft-stat">
        <span class="draft-label">Balance</span>
        <div class="draft-balance-row">
          <b class="draft-val">${leftPts}<em>/${BANK} pts</em></b>
          <span class="coin-bar" aria-hidden="true">${coinPips}</span>
        </div>
      </div>
      <div class="draft-stat is-slots">
        <span class="draft-label">Team slots</span>
        <b class="draft-val${draftWild ? " is-wild" : ""}">${picks.length}/${draftLimit}${draftWild ? ` <em>Wild +1</em>` : ""}</b>
      </div>
    </div>` : "";

  const fanChipsHtml = isDrafting && orderedPicks.length ? `
    <div class="fan-strip" role="group" aria-label="Your drafted champions">
      ${orderedPicks.map((id, idx) => {
        const p = person(id);
        const meta = cardMeta(id);
        return `<span class="fan-chip-wrap" data-rarity="${meta.rarity}" style="--c:${teamColour(p.teamId)}">
          <button type="button" class="fan-chip" data-fan-focus="${idx}" data-inspect="${id}">
            <b>${esc(p.name)}</b>
            <span>${meta.price}</span>
          </button>
          <button type="button" class="fan-remove" data-draft-remove="${id}" aria-label="Remove ${esc(p.name)}">×</button>
        </span>`;
      }).join("")}
    </div>` : "";

  const draftHintText = !picks.length
    ? "Pick 5 champions below within 10 points. Any Wildcard unlocks a 6th slot."
    : draftWild && picks.length === SQUAD && leftPts >= 1
      ? `Wildcard active — lock your 5 now, or spend ${leftPts} pt${leftPts === 1 ? "" : "s"} left on a 6th player!`
      : picks.length < SQUAD
        ? `Pick ${SQUAD - picks.length} more champion${SQUAD - picks.length === 1 ? "" : "s"} (${leftPts} pt${leftPts === 1 ? "" : "s"} left). Tap a card above to inspect in 3D.`
        : `Squad ready (${picks.length}/${draftLimit} · ${usedPts}/${BANK} pts). Lock in when you're happy.`;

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
    <div class="hand-stage${me.squad.length === MAX_SQUAD ? " is-six" : ""}" aria-label="Your locked side">
      ${orderFan(me.squad).map((id) => {
        const p = person(id);
        const meta = cardMeta(id);
        const pts = Math.round(fantasy.totals[id] || 0);
        return `<button type="button" class="card-slot hand-card-slot" data-hand-card="${id}" data-inspect="${id}" data-rarity="${meta.rarity}" aria-label="${esc(p.name)}, ${esc(rarityName(id))}, ${esc(p.teamName)}. Tap to inspect in 3D.">
          ${webgl ? "" : fallbackCardHtml(id, esc)}
          ${pts ? `<em class="card-pts">${esc(formatPoints(pts))}</em>` : ""}
        </button>`;
      }).join("")}
    </div>` : "";

  const filterBarHtml = `
    <div class="market-filters" role="group" aria-label="Filter by house">
      <button type="button" class="market-tab${draft.filter === "all" ? " is-on" : ""}" data-market-filter="all">All (20)</button>
      ${teams.map((t) => `<button type="button" class="market-tab${draft.filter === t.id ? " is-on" : ""}" data-market-filter="${t.id}" style="--c:${t.colour}"><i></i>${esc(t.name)}</button>`).join("")}
    </div>
    <p class="market-key"><span>Ultra <b>4</b></span><span>S rank <b>3</b></span><span>Rare / Elder <b>2</b></span><span>Wild <b>1</b> (+6th slot)</span><span>Common <b>1</b></span></p>`;

  const visibleTeams = draft.filter === "all" ? teams : teams.filter((t) => t.id === draft.filter);

  const marketHtml = visibleTeams.map((team) => `
    <section class="house-mint">
      <header>
        <img src="${esc(team.crest)}" alt="" width="88" height="88">
        <h3>${esc(team.name)}</h3>
      </header>
      <div class="mint-rail" data-rail-id="${team.id}">
        ${team.players.map((player) => {
          const meta = cardMeta(player.id);
          const inDraft = isDrafting && picks.includes(player.id);
          const heldLocked = !isDrafting && me?.squad?.includes(player.id);
          const check = isDrafting ? pickCheck(player.id, picks) : { ok: true, reason: "" };
          const dimmed = isDrafting && !inDraft && !check.ok;
          const pts = Math.round(fantasy.totals[player.id] || 0);
          return `<div class="market-item${inDraft ? " is-picked" : ""}${dimmed ? " is-dim" : ""}" style="--c:${team.colour}">
            <button type="button" class="card-slot table-card-slot${inDraft || heldLocked ? " is-held" : ""}" data-table-card="${player.id}" ${isDrafting ? `data-draft-toggle="${player.id}"` : `data-inspect="${player.id}"`} data-rarity="${meta.rarity}" style="--c:${team.colour}" aria-pressed="${inDraft ? "true" : "false"}" aria-label="${esc(player.name)}, ${esc(rarityName(player.id))}, costs ${meta.price}. ${isDrafting ? (inDraft ? "In team. Tap to remove." : check.ok ? "Tap to add to team." : check.reason) : "Tap to inspect in 3D."}">
              ${webgl ? "" : fallbackCardHtml(player.id, esc)}
              ${inDraft ? `<span class="held-mark">In team ✓</span>` : heldLocked ? `<span class="held-mark">Yours</span>` : ""}
              ${pts ? `<em class="card-pts">${esc(formatPoints(pts))}</em>` : ""}
            </button>
            ${isDrafting ? `<button type="button" class="inspect-mini" data-inspect="${player.id}" aria-label="Inspect ${esc(player.name)} in 3D"><span>${inDraft ? "Remove above" : `${meta.price} pt${meta.price === 1 ? "" : "s"}`}</span><b>3D</b></button>` : ""}
          </div>`;
        }).join("")}
      </div>
    </section>`).join("");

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
        <div class="pack-stage${orderedPicks.length ? " is-open" : " is-empty"}">
          <div id="pack-stage-slot" class="pack-stage-slot" aria-label="${orderedPicks.length ? "Your drafted team fanned in 3D. Drag to tilt." : "Empty draft bench. Pick champions below."}">
            ${!orderedPicks.length ? `
              <div class="draft-empty-prompt">
                <b>${BANK} points · ${SQUAD} slots</b>
                <p>Tap champions below to draft your team.<br>Add any Wildcard to unlock a 6th slot.</p>
              </div>` : ""}
          </div>
          <p class="stage-cue">${esc(draftHintText)}</p>
        </div>
        ${fanChipsHtml}
        ${draftActionsHtml}
      ` : `
        <div class="locked-banner">
          <h3>Your side</h3>
          <p class="hint">${me?.squad.length === MAX_SQUAD ? "Six-card Wildcard side locked for Boxing Day." : locked && !hasFullSide ? "The table closed on Boxing Day at 10:00." : "Locked for Boxing Day."} Tap any champion to hold the 3D card in the light.</p>
        </div>
        ${lockedHandHtml}
        ${draftActionsHtml}
      `}

      <p id="bet-status" class="hint bet-status" role="status"></p>
      ${seated}

      <div class="table-section">
        <div class="section-head">
          <h3>${isDrafting ? "Draft your team" : "The twenty"}</h3>
          <p class="hint">${isDrafting ? "Tap any card to buy or refund. Tap 3D to inspect relighting up close." : "Tap any champion to hold the card under the light."}</p>
        </div>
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
    hooks.render();
    requestAnimationFrame(() => {
      window.scrollTo({ top: y, behavior: "instant" });
      document.querySelectorAll("[data-rail-id]").forEach((el) => {
        if (rails[el.dataset.railId] != null) el.scrollLeft = rails[el.dataset.railId];
      });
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
    if (prefersReducedMotion()) {
      saveCeremony(null);
      save();
      return;
    }
    saveCeremony({
      ids: ordered,
      phase: "stamp",
      colour: next.house ? teamColour(next.house) : "#e2b43a"
    });
    save();
    if (prefersReducedMotion()) {
      document.dispatchEvent(new CustomEvent("ce:wax-stamp"));
    }
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "instant" : "smooth" });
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

  root.querySelector("#draft-lock")?.addEventListener("click", () => {
    lockSquad(loadDraft().picks);
  });

  root.querySelector("#draft-clear")?.addEventListener("click", () => {
    const cur = loadDraft();
    cur.picks = [];
    cur.pendingLock = null;
    saveDraft(cur);
    hooks.render();
  });

  root.querySelector("#draft-edit")?.addEventListener("click", () => {
    const current = me();
    if (!current || isLocked()) return;
    saveDraft({ picks: [...current.squad], editing: true, filter: "all", pendingLock: null });
    hooks.render();
  });

  root.querySelector("#draft-cancel")?.addEventListener("click", () => {
    saveDraft(null);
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
      if (!prefersReducedMotion()) {
        const seated = state.league.bettors[email];
        saveCeremony({
          ids: pending,
          phase: "stamp",
          colour: seated?.house ? teamColour(seated.house) : "#e2b43a"
        });
      }
    }
    remember(email);
    save();
    if (pending?.length >= SQUAD && prefersReducedMotion()) {
      document.dispatchEvent(new CustomEvent("ce:wax-stamp"));
    }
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
      if (btn.classList.contains("is-focused") || orderedStage.length === 1) {
        openLoupe(id);
        return;
      }
      activeFocusIdx = idx;
      focusChip(idx);
    });
  });
  const midChip = root.querySelector(`[data-fan-focus="${activeFocusIdx}"]`);
  if (midChip) midChip.classList.add("is-focused");

  root.querySelectorAll("[data-inspect]").forEach((btn) => {
    if (btn.hasAttribute("data-fan-focus")) return;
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
    document.dispatchEvent(new CustomEvent("ce:wax-stamp"));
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
