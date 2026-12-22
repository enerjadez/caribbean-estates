import { teams, poses, bounties, games, groups, players, teamById, tagChoices, tagPresets, gameHaystack, gameMatchesTags } from "./house.js?v=18";
import { wordForDate } from "./words.js";
import { formatPoints, scoringOf, packScore, draftFromSaved, cupPointsForSaved, gameHasScore, previewLine } from "./score.js?v=4";
import { loadState, saveState, emptyState, sharedBoard, applyShared, mergeBoards, liveCustomGames, cleanCustomGame, cleanFinished, cleanStarredGames } from "./store.js?v=26";
import { pullBoard, pushBoard, unlockCaptain, lockCaptain } from "./cloud.js?v=6";
import { wallHtml, bindWall, installWall, wallSpice } from "./gallery.js?v=12";
import { mountStage, stopStage, toggleStage, stageIsPaused, playGift, stopGift, heroOf } from "./show.js?v=5";
import { betsHtml, bindBets, finaleHtml, mountFinaleCinema, stopFinaleCinema } from "./bets.js?v=19";
import { mountTokens, stopTokens, stopPack } from "./tokens.js?v=18";
import { mountCurtainCloth, stopCurtain } from "./curtain.js?v=2";
import { isLocked } from "./league.js?v=10";
import { mountSky, setSkyLead, setSkyCovered } from "./sky.js?v=2";
import { installDock, syncDock } from "./dock.js?v=2";
import { installSound, notifyCupLead } from "./sound.js?v=2";
import { waxSealHtml, hydrateWaxSeals, stopWaxSeals } from "./wax.js?v=1";
import { mountSpin } from "./spin.js?v=9";
import { openWrapped, closeWrapped, wrappedIsOpen, houseAwardsHtml, bindHouseAwards } from "./wrapped.js?v=5";
import { winnerHouseOf } from "./awards.js?v=4";
import { installMotion, enterPanel, rememberScores, rollScores, closeDialogInstant, reducedMotion } from "./motion.js?v=1";

const QUESTS_LOCKED = true;
const view = { page: "home", gameId: null, group: "All", query: "", tags: [], night: false, preset: "all", voter: null, reading: null, poster: "", letterDraft: "", letterStatus: "", dropping: false, addTags: [], addCustomTag: "", addStatus: "", jackpotId: null, expandedId: null, moreTags: false, starred: false, saveStatus: "" };
const watch = { running: false, startedAt: 0, elapsed: 0, timer: 0 };
const drafts = { games: {}, spirit: null, pose: {} };
let state = loadState();
let base = sharedBoard(state);
let captainWait = null;
let pendingImport = null;
let painted = false;
let publishing = false;
let chain = Promise.resolve();

const viewRoot = document.querySelector("#view");
const pinDialog = document.querySelector("#pin-dialog");
const pinForm = document.querySelector("#pin-form");
const pinInput = document.querySelector("#pin");
const pinError = document.querySelector("#pin-error");
const importDialog = document.querySelector("#import-dialog");
const crestDialog = document.querySelector("#crest-dialog");
const crestArt = document.querySelector("#crest-dialog-art");
const crestTitle = document.querySelector("#crest-dialog-title");
const crestPlace = document.querySelector("#crest-dialog-place");
const crestScore = document.querySelector("#crest-dialog-score");
const crestRoster = document.querySelector("#crest-dialog-roster");
const captainBtn = document.querySelector("#captain-btn");
const SKY_URL = "https://api.open-meteo.com/v1/forecast?latitude=-31.07645&longitude=30.19613&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Africa%2FJohannesburg&forecast_days=4";
const SKY_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
let skyPromise = null;
let lastCupLeader = "";

function todayKey() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isCaptain() {
  return sessionStorage.getItem("ce-captain") === "1";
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

function secretWord(date = todayKey()) {
  return state.word.overrides?.[date] || wordForDate(date);
}

function poseToday() {
  const index = Math.abs(todayKey().split("-").reduce((sum, part) => sum + Number(part), 0)) % poses.length;
  return poses[index];
}

function catalog() {
  return [...games, ...liveCustomGames(state.customGames)];
}

function findGame(id) {
  return catalog().find((item) => item.id === id);
}

function cupTotals() {
  const totals = Object.fromEntries(teams.map((team) => [team.id, 0]));
  for (const game of catalog()) {
    const awarded = cupPointsForSaved(game, state.games[game.id] || {});
    for (const team of teams) totals[team.id] += Number(awarded[team.id] || 0);
  }
  for (const team of teams) totals[team.id] += Number(state.spirit?.[team.id] || 0);
  for (const winner of Object.values(state.word.winners || {})) {
    if (winner?.teamId && totals[winner.teamId] != null) totals[winner.teamId] += 4;
  }
  return totals;
}

function spiceTotals() {
  const totals = Object.fromEntries(teams.map((team) => [team.id, 0]));
  for (const byTeam of Object.values(state.pose || {})) {
    for (const [teamId, seconds] of Object.entries(byTeam || {})) {
      if (totals[teamId] == null) continue;
      totals[teamId] += Math.min(3, Math.floor(Number(seconds) / 10) || 0);
    }
  }
  for (const bounty of bounties) {
    const row = state.bounties?.[bounty.id] || {};
    for (const team of teams) {
      if (row[team.id]?.confirmed) totals[team.id] += 2;
    }
  }
  const wall = wallSpice(state);
  for (const team of teams) totals[team.id] += wall[team.id] || 0;
  return totals;
}

function teamOptions(selected) {
  return teams.map((team) => `<option value="${team.id}" ${team.id === selected ? "selected" : ""}>${esc(team.name)}</option>`).join("");
}

function playerOptions() {
  return players().map((player) => `<option value="${player.id}">${esc(player.name)} · ${esc(player.teamName)}</option>`).join("");
}

function prettyDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

function orderedTeams(cup, spice) {
  return [...teams].sort((a, b) => (cup[b.id] - cup[a.id]) || (spice[b.id] - spice[a.id]) || a.name.localeCompare(b.name));
}

function cupHolder() {
  const cup = cupTotals();
  const spice = spiceTotals();
  const ordered = orderedTeams(cup, spice);
  const [first, second] = ordered;
  if (!(cup[first.id] > 0)) return null;
  if (second && cup[second.id] === cup[first.id] && spice[second.id] === spice[first.id]) return null;
  return first;
}

function votesFor(date, playerId) {
  const raw = state.votes?.[date]?.[playerId];
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list.filter((id) => findGame(id));
}

function votePoll(date) {
  const rows = new Map();
  for (const player of players()) {
    for (const id of votesFor(date, player.id)) {
      const row = rows.get(id) || { id, name: findGame(id).name, count: 0, names: [] };
      row.count += 1;
      row.names.push(player.name);
      rows.set(id, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const VOTE_LIMIT = 3;

function fillVoteDialog(gameId) {
  const game = findGame(gameId);
  const dialog = document.querySelector("#vote-dialog");
  if (!game || !dialog) return;
  view.reading = gameId;
  document.querySelector("#vote-dialog-group").textContent = game.group;
  document.querySelector("#vote-dialog-title").textContent = game.name;
  document.querySelector("#vote-dialog-about").textContent = game.about || game.blurb;
  document.querySelector("#vote-dialog-how").textContent = game.how;
  const status = document.querySelector("#vote-dialog-status");
  const button = document.querySelector("#vote-toggle");
  const mine = view.voter ? votesFor(todayKey(), view.voter) : [];
  const picked = mine.includes(gameId);
  button.textContent = picked ? "Take my vote off" : "Vote to play this";
  if (!view.voter) status.textContent = "Tap your name on the page first.";
  else if (picked) status.textContent = "This is one of your three.";
  else if (mine.length >= VOTE_LIMIT) status.textContent = "Three games is the lot. Take one off to swap.";
  else status.textContent = `${mine.length} of ${VOTE_LIMIT} picked.`;
}

function castVote(gameId) {
  const status = document.querySelector("#vote-dialog-status");
  if (!view.voter) {
    if (status) status.textContent = "Tap your name on the page first.";
    return;
  }
  const date = todayKey();
  const mine = votesFor(date, view.voter);
  const picked = mine.includes(gameId);
  if (!picked && mine.length >= VOTE_LIMIT) {
    if (status) status.textContent = "Three games is the lot. Take one off to swap.";
    return;
  }
  const next = picked ? mine.filter((id) => id !== gameId) : [...mine, gameId];
  const day = { ...(state.votes[date] || {}) };
  if (next.length) day[view.voter] = next;
  else delete day[view.voter];
  state.votes[date] = day;
  saveState(state);
  publish();
  render();
  if (document.querySelector("#vote-dialog")?.open) fillVoteDialog(gameId);
}

function lettersHtml() {
  const letters = [...(state.letters || [])].sort((a, b) => (b.at || 0) - (a.at || 0));
  const items = letters.length
    ? `<ul class="letter-list">${letters.map((letter) => `<li>${esc(letter.text)}</li>`).join("")}</ul>`
    : `<p class="hint">The box is empty.</p>`;
  return `
    <section class="letters" aria-labelledby="letters-title">
      <h2 id="letters-title" class="section-title">Letter box</h2>
      <form id="letter-form" aria-labelledby="letters-title">
        <div class="field">
          <label for="letter-text">An idea</label>
          <textarea id="letter-text" name="idea" maxlength="180" required aria-describedby="letter-help">${esc(view.letterDraft || "")}</textarea>
          <p id="letter-help" class="hint">No name is saved. Up to 180 characters. Everyone on this link can read it.</p>
        </div>
        <div class="letter-trap" aria-hidden="true">
          <label for="letter-company">Leave this empty</label>
          <input id="letter-company" name="company" tabindex="-1" autocomplete="off">
        </div>
        <button class="gold" type="submit">Drop it in</button>
        <p id="letter-status" class="hint" role="status">${esc(view.letterStatus || "")}</p>
      </form>
      ${items}
    </section>`;
}

function homeHtml() {
  const cup = cupTotals();
  const spice = spiceTotals();
  const ordered = orderedTeams(cup, spice);
  const bestCup = cup[ordered[0].id];
  const bestSpice = spice[ordered[0].id];
  const holders = ordered.filter((team) => cup[team.id] === bestCup && spice[team.id] === bestSpice);
  let leader = "";
  if (bestCup > 0 && holders.length === 1) leader = `${holders[0].name} holds the cup.`;
  if (bestCup > 0 && holders.length > 1) leader = `${holders.map((team) => team.name).join(" and ")} share the cup.`;
  const spot = { jamaica: "24%", barbados: "30%", trinidad: "42%", bahamas: "58%" };
  const sheets = teams.map((team, index) => {
    const hero = heroOf(team);
    return `
      <button type="button" class="sheet" data-crest="${team.id}" style="--c:${team.colour};--spot:${spot[team.id] || "40%"}" aria-roledescription="slide" aria-label="${esc(team.name)}, ${index + 1} of ${teams.length}. Tap to play.">
        <img src="assets/gifts/${team.id}-poster.jpg?v=2" alt="" width="720" height="1280" ${index === 0 ? "fetchpriority=\"high\"" : ""}>
        <span class="sheet-copy">
          <i>${esc(hero.title)}</i>
          <b>${esc(team.name)}</b>
          <em class="sheet-play">Tap to play</em>
        </span>
      </button>`;
  }).join("");
  const marks = teams.map((team, index) => `
    <button type="button" data-mark="${index}" aria-label="${esc(team.name)}"><span class="vh">${esc(team.name)}</span></button>`).join("");
  return `
    <section class="curtain" aria-roledescription="carousel" aria-label="The teams">
      <canvas id="curtain-gl" class="curtain-gl" aria-hidden="true"></canvas>
      <div class="curtain-controls">
        <button type="button" data-curtain="previous" aria-label="Previous sheet"><span aria-hidden="true">‹</span></button>
        <button type="button" data-curtain="next" aria-label="Next sheet"><span aria-hidden="true">›</span></button>
      </div>
      <div class="curtain-track">
        ${sheets}
      </div>
      <p class="vh" id="curtain-status" role="status"></p>
      <div class="curtain-marks" aria-label="Choose a team">${marks}</div>
      ${leader ? `<p class="curtain-leader">${esc(leader)}</p>` : ""}
    </section>`;
}

function houseHtml() {
  const cup = cupTotals();
  const spice = spiceTotals();
  const ordered = orderedTeams(cup, spice);
  const bestCup = cup[ordered[0].id];
  const bestSpice = spice[ordered[0].id];
  const holders = ordered.filter((team) => cup[team.id] === bestCup && spice[team.id] === bestSpice);
  const award = currentAward();
  let leader = "";
  if (bestCup > 0 && holders.length === 1) leader = `${holders[0].name} holds the cup.`;
  if (bestCup > 0 && holders.length > 1) leader = `${holders.map((team) => team.name).join(" and ")} share the cup.`;

  // Live tournament pulse telemetry across all four rooms
  const gamesDone = catalog().filter((g) => gamePlayed(g.id)).length;
  const bountiesDone = bounties.filter((b) => Object.values(state.bounties?.[b.id] || {}).some((row) => row?.confirmed)).length;
  const findsDone = new Set((state.gallery || []).map((s) => s.find).filter(Boolean)).size;
  const sidesCount = Object.values(state.league?.bettors || {}).filter((b) => (b?.squad || []).length > 0).length;

  const hallRoll = teams.map((team) => `
    <li style="--c:${team.colour}">
      <button type="button" class="hall-seal-btn" data-crest="${team.id}" aria-label="${esc(team.name)} wax seal emblem. Tap to open house.">
        ${waxSealHtml(team.id, { mode: "baked", interactive: true, tapStamp: true, source: "trophy-hall", className: "hall-wax-emblem" })}
        <span>${esc(team.name)}</span>
      </button>
    </li>`).join("");

  const engraved = ordered.map((team) => {
    const points = bestCup === 0 ? "" : formatPoints(cup[team.id]);
    const cupBit = points ? `<span data-roll="cup-${team.id}" data-roll-value="${cup[team.id]}">${esc(points)}</span> cup` : "";
    const spiceBit = spice[team.id] > 0 ? `<span data-roll="spice-${team.id}" data-roll-value="${spice[team.id]}">${esc(formatPoints(spice[team.id]))}</span> spice` : "";
    const meta = [cupBit, spiceBit].filter(Boolean).join(" · ");
    return `<li style="--c:${team.colour}">${waxSealHtml(team.id, { mode: "svg", interactive: false, className: "engraved-wax" })}<span>${esc(team.name)}</span>${meta ? `<strong>${meta}</strong>` : `<span>Waiting</span>`}</li>`;
  }).join("");

  const cards = ordered.map((team, idx) => {
    const holding = bestCup > 0 && holders.some((holder) => holder.id === team.id);
    const place = bestCup === 0
      ? ["I", "II", "III", "IV"][idx]
      : `#${ordered.findIndex((item) => cup[item.id] === cup[team.id] && spice[item.id] === spice[team.id]) + 1}`;
    const ribbon = !holding ? "" : holders.length > 1 ? "Shares the cup" : "Holds the cup";
    const file = award ? awardFile(team, award.winner) : null;
    const download = file ? `<a class="award-dl" href="${file.href}" download="${esc(file.download)}">${file.label}</a>` : "";
    const hero = heroOf(team);
    return `
      <div class="crest-tilt">
        <article class="crest${holding ? " is-holding" : ""}" style="--c:${team.colour};--ink:${team.ink}">
          <button type="button" class="crest-open" data-crest="${team.id}">
            <img src="${team.crest}" alt="" width="1024" height="1024" loading="lazy">
            ${waxSealHtml(team.id, { mode: "baked", interactive: true, tapStamp: true, source: "house-card", className: "crest-wax-badge" })}
            <span class="vh">${esc(team.name)} full screen</span>
          </button>
          <div class="crest-body">
            <hgroup>
              <div class="crest-head-row">
                <p class="crest-animal">${esc(hero.title)}</p>
                <p class="place">${place}</p>
              </div>
              <h3>${esc(team.name)}</h3>
              ${ribbon ? `<p class="ribbon">${ribbon}</p>` : ""}
            </hgroup>
            ${cup[team.id] > 0 || spice[team.id] > 0 ? `<p class="scoreline"><b data-roll="cup-${team.id}" data-roll-value="${cup[team.id]}">${formatPoints(cup[team.id])}</b> cup · <span data-roll="spice-${team.id}" data-roll-value="${spice[team.id]}">${formatPoints(spice[team.id])}</span> spice</p>` : ""}
            <ol class="roster">${team.players.map((player) => `<li>${esc(player.name)}</li>`).join("")}</ol>
            ${download}
          </div>
        </article>
      </div>`;
  }).join("");

  return `
    <section class="hall" aria-label="Trophy hall">
      <img class="hero-photo" src="assets/veranda.jpg" alt="" width="1280" height="720" fetchpriority="high">
      <div class="hall-veil">
        <div class="hall-head">
          <h2 class="hall-leader">${esc(leader || "The cup is waiting.")}</h2>
        </div>
        <div class="hall-stage">
          <canvas id="token-canvas" aria-label="3D 2026 Championship Cup and four enamel house medals. Drag to turn."></canvas>
          <div class="token-fallback" hidden>
            ${teams.map((team) => waxSealHtml(team.id, { mode: "svg", interactive: false, className: "token-fallback-seal" })).join("")}
          </div>
        </div>
        <div class="hall-foot">
          <p class="hall-cue">Drag the cup to turn it in the light</p>
          <ul class="hall-houses">${hallRoll}</ul>
        </div>
      </div>
    </section>

    <section class="hall-overview" aria-label="Tournament overview">
      <p class="sky hall-after" id="sky"><span class="sky-status" role="status">Coast…</span></p>
      <div class="house-pulse">
        <button type="button" class="pulse-tile" data-jump="games">
          <span>Games</span>
          <b>${gamesDone} / ${catalog().length}</b>
          <em>Open play</em>
        </button>
        <button type="button" class="pulse-tile" data-jump="quests">
          <span>Quests</span>
          <b>${QUESTS_LOCKED ? "Locked" : `${bountiesDone} / ${bounties.length}`}</b>
          <em>${QUESTS_LOCKED ? "Not open yet" : "Photo bounties"}</em>
        </button>
        <button type="button" class="pulse-tile" data-jump="wall">
          <span>The wall</span>
          <b>${findsDone} / 10</b>
          <em>Finds claimed</em>
        </button>
        <button type="button" class="pulse-tile" data-jump="bets">
          <span>The table</span>
          <b>${sidesCount}</b>
          <em>${sidesCount === 1 ? "Side locked" : "Sides locked"}</em>
        </button>
      </div>
      <ol class="engraved">${engraved}</ol>
      <p class="hall-prize">The winning team takes the Cup Winners 2026 trophy. Every other team takes a badge.</p>
    </section>

    <h2 id="teams-title" class="section-title">The four houses</h2>
    <section class="crest-grid" aria-labelledby="teams-title">${cards}</section>
    <div class="award-actions">
      ${award ? `<p>${esc(award.team.name)} takes the Cup Winners 2026 trophy.</p><button type="button" class="gold" id="award-open">See the awards</button>` : `<p class="hint">The captain uses the code to end it.</p>`}
      ${isLocked() || award ? `<button type="button" class="ghost" id="finale-open">${award ? "Boxing Day finale" : "The awards"}</button>` : ""}
      <button type="button" class="ghost" id="award-end">${award ? "Choose a different winner" : "End the tournament"}</button>
      <button type="button" class="ghost" id="preview-wrapped-house">Preview Wrapped</button>
    </div>
    ${houseAwardsHtml(state, cup, spice)}`;
}

function weekendHtml() {
  const date = todayKey();
  const mine = view.voter ? votesFor(date, view.voter) : [];
  const poll = votePoll(date);
  const top = poll[0]?.count || 1;
  const voteGrid = groups.filter((group) => group !== "All").map((group) => {
    const cards = catalog().filter((game) => game.group === group).map((game) => {
      const picked = mine.includes(game.id);
      const count = poll.find((row) => row.id === game.id)?.count || 0;
      return `<button type="button" class="vote-card${picked ? " is-mine" : ""}" data-read="${game.id}">
        <b>${esc(game.name)}</b>
        <span>${esc(game.blurb)}</span>
        <i>${picked ? "In your vote" : "Read it"}${count ? ` · ${count}` : ""}</i>
      </button>`;
    }).join("");
    return `<h3>${esc(group)}</h3><div class="vote-cards">${cards}</div>`;
  }).join("");
  const pollHtml = poll.length
    ? `<ol class="poll">${poll.map((row) => `<li>
        <div class="poll-top"><span>${esc(row.name)}</span><b>${row.count}</b></div>
        <p>${esc(row.names.join(", "))}</p>
        <span class="poll-track"><i style="--w:${Math.round((row.count / top) * 100)}"></i></span>
      </li>`).join("")}</ol>`
    : `<p class="hint">No votes yet. Open a game and say you want it.</p>`;
  const voters = teams.map((team) => `
    <div class="team-voters">
      <p>${esc(team.name)}</p>
      <div class="voter-row">
        ${team.players.map((player) => {
          const count = votesFor(date, player.id).length;
          return `<button class="voter${view.voter === player.id ? " on" : ""}" type="button" data-voter="${player.id}" aria-pressed="${view.voter === player.id}" style="--c:${team.colour};--on:${team.ink}">${esc(player.name)}${count ? ` · ${count}` : ""}</button>`;
        }).join("")}
      </div>
    </div>`).join("");
  return `
    <section class="council" id="vote" aria-labelledby="vote-title">
      <h2 id="vote-title" class="section-title">What shall we play</h2>
      <p class="hint">${esc(prettyDate(date))}. Tap your name. Open a game, read how it works, then vote to play it this weekend. Up to three. No captain code.</p>
      ${voters}
      <p class="hint" id="vote-hint" role="status">${view.voter ? "" : "Tap your name first."}</p>
      <div class="vote-grid">${voteGrid}</div>
      <h3 id="fav-title">Favourites</h3>
      <div aria-labelledby="fav-title">${pollHtml}</div>
    </section>
    ${lettersHtml()}`;
}

function leadersHtml() {
  const cup = cupTotals();
  const spice = spiceTotals();
  const ordered = orderedTeams(cup, spice);
  const best = cup[ordered[0].id];
  return `<ol class="leaders">${ordered.map((team) => {
    const holding = best > 0 && cup[team.id] === best && spice[team.id] === spice[ordered[0].id];
    const blank = best > 0 ? "" : ` data-roll-blank="1"`;
    return `<li class="${holding ? "is-lead" : ""}" style="--c:${team.colour}"><b>${esc(team.name)}</b><span data-roll="cup-${team.id}" data-roll-value="${cup[team.id]}"${blank}>${best > 0 ? formatPoints(cup[team.id]) : "—"}</span></li>`;
  }).join("")}</ol>`;
}

function gamePlayed(id) {
  return gameHasScore(state.games?.[id]);
}

function starredIds() {
  return cleanStarredGames(state.starredGames);
}

function isStarred(id) {
  return starredIds().includes(id);
}

function starButton(id, name) {
  const on = isStarred(id);
  return `<button type="button" class="star-btn" data-star="${esc(id)}" aria-pressed="${on ? "true" : "false"}" aria-label="${on ? "Unstar" : "Star"} ${esc(name)}">${on ? "★" : "☆"}</button>`;
}

async function toggleStar(id) {
  if (!findGame(id)) return;
  const next = new Set(starredIds());
  if (next.has(id)) next.delete(id);
  else next.add(id);
  state.starredGames = [...next];
  state.starredAt = Date.now();
  saveState(state);
  render();
  await publish();
}

function tagLabel(tag) {
  return String(tag || "").replace(/-/g, " ");
}

function presetOn(preset) {
  if (preset.id === "all") return view.preset === "all" && !view.tags.length && !view.night;
  if (preset.id === "night") return view.night && view.preset === "night";
  return view.preset === preset.id;
}

function rowTags(game) {
  const preferred = ["silly", "no-props", "all-ages", "quick", "chill"];
  const tags = game.tags || [];
  const picked = preferred.filter((tag) => tags.includes(tag)).slice(0, 2);
  return (picked.length ? picked : tags.slice(0, 2)).map(tagLabel);
}

function gamesHtml() {
  const pool = catalog();
  const extraTags = tagChoices.filter((tag) => !tagPresets.some((preset) => (preset.tags || []).includes(tag)));
  return `
    <section class="games-page" aria-labelledby="games-title">
      <h2 id="games-title">Play</h2>
      <p class="lede">Pick a game, or spin for five.</p>
      ${leadersHtml()}
      <search class="search games-search">
        <form id="game-find" aria-labelledby="games-title">
          <label class="sr-only" for="game-search">Find a game</label>
          <input id="game-search" type="search" name="q" value="${esc(view.query)}" enterkeyhint="search" placeholder="Search games" autocomplete="off">
        </form>
      </search>
      <div class="chips" role="toolbar" aria-label="Game groups">
        <button class="chip star-filter ${view.starred ? "on" : ""}" type="button" id="star-filter" aria-pressed="${view.starred}">★ Starred (${starredIds().filter((id) => findGame(id)).length})</button>
        ${groups.map((group) => `<button class="chip ${view.group === group ? "on" : ""}" type="button" data-group="${esc(group)}" aria-pressed="${view.group === group}">${esc(group)}</button>`).join("")}
      </div>
      <div class="chips tag-chips" role="toolbar" aria-label="Game tags">
        ${tagPresets.map((preset) => `<button class="chip ${presetOn(preset) ? "on" : ""}" type="button" data-preset="${esc(preset.id)}" aria-pressed="${presetOn(preset)}">${esc(preset.label)}</button>`).join("")}
        <button class="chip ${view.moreTags ? "on" : ""}" type="button" id="more-tags" aria-expanded="${view.moreTags}">More</button>
      </div>
      ${view.moreTags ? `<div class="chips tag-chips" role="toolbar" aria-label="More tags">${extraTags.map((tag) => `<button class="chip ${view.tags.includes(tag) ? "on" : ""}" type="button" data-tag="${esc(tag)}" aria-pressed="${view.tags.includes(tag)}">${esc(tagLabel(tag))}</button>`).join("")}</div>` : ""}
      <div class="game-tools">
        <p class="game-count" id="game-count" role="status">${pool.length} games</p>
        <button class="spin-btn" type="button" id="surprise-game">Spin</button>
        <button class="ghost" type="button" id="add-game-open">Add Game</button>
      </div>
      <ul class="library">
        ${pool.map((game) => {
          const open = view.expandedId === game.id;
          return `<li data-game-row="${esc(game.id)}" class="${view.jackpotId === game.id ? "is-jackpot" : ""}${open ? " is-open" : ""}">
            <div class="game-row">
              ${starButton(game.id, game.name)}
              <button type="button" data-expand="${esc(game.id)}" aria-expanded="${open}">
                <b>${esc(game.name)}</b>
                <span class="row-tags">${esc(game.group)}${rowTags(game).length ? ` · ${rowTags(game).join(" · ")}` : ""}</span>
                <i aria-hidden="true">${open ? "˅" : "›"}</i>
              </button>
            </div>
            ${open ? `<div class="game-expand"><p>${esc(game.blurb)}</p><p class="rules">${esc(game.how)}</p><button class="gold" type="button" data-open="${esc(game.id)}">${gamePlayed(game.id) ? "Scores in" : "Open game"}</button></div>` : ""}
          </li>`;
        }).join("")}
      </ul>
      <p class="hint" id="game-empty" hidden>Nothing in the library matches that.</p>
    </section>
    ${weekendHtml()}`;
}

function addGameDialogHtml() {
  const selected = new Set(view.addTags || []);
  return `
    <form id="add-game-form">
      <div class="field">
        <label for="add-game-name">Name</label>
        <input id="add-game-name" name="name" maxlength="40" required>
      </div>
      <div class="field">
        <label for="add-game-group">Category</label>
        <select id="add-game-group" name="group">
          ${groups.filter((group) => group !== "All").map((group) => `<option value="${group}">${group}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="add-game-how">How to play and how to win</label>
        <textarea id="add-game-how" name="how" maxlength="280" required></textarea>
      </div>
      <div class="field">
        <label for="add-game-score">Scoring</label>
        <select id="add-game-score" name="score">
          <option value="points">Tally per house, higher wins</option>
          <option value="points-low">Tally per house, lower wins</option>
          <option value="timed">Best time, fastest wins</option>
          <option value="timed-high">Best time, longest wins</option>
          <option value="placement">Podium, 1st to 4th</option>
          <option value="elimination">Last standing</option>
          <option value="elder_judge">Elder judge, 1 to 10</option>
        </select>
      </div>
      <div class="field">
        <label for="add-game-unit">What the captain writes</label>
        <input id="add-game-unit" name="unit" maxlength="20" placeholder="Points, seconds, correct…">
      </div>
      <div class="field">
        <label for="add-game-who">Invented by</label>
        <select id="add-game-who" name="who">
          <option value="">Your name</option>
          ${playerOptions()}
        </select>
      </div>
      <p class="hint">Tags</p>
      <div class="chips tag-chips" id="add-game-tags">
        ${tagChoices.map((tag) => `<button class="chip ${selected.has(tag) ? "on" : ""}" type="button" data-add-tag="${esc(tag)}" aria-pressed="${selected.has(tag)}">${esc(tagLabel(tag))}</button>`).join("")}
        ${(view.addTags || []).filter((tag) => !tagChoices.includes(tag)).map((tag) => `<button class="chip on" type="button" data-add-tag="${esc(tag)}" aria-pressed="true">${esc(tagLabel(tag))}</button>`).join("")}
      </div>
      <div class="field add-tag-row">
        <label for="add-game-custom-tag">Custom tag</label>
        <input id="add-game-custom-tag" name="customTag" maxlength="24" value="${esc(view.addCustomTag || "")}" placeholder="pool, kids, veranda">
        <button class="ghost" type="button" id="add-custom-tag">Add tag</button>
      </div>
      <p class="hint" id="add-game-status" role="status">${esc(view.addStatus || "")}</p>
      <div class="actions">
        <button class="gold" type="submit">Save this game</button>
        <button class="ghost" type="button" id="add-game-cancel">Cancel</button>
      </div>
    </form>`;
}

function customScoring(choice, unit) {
  const label = unit || "Score";
  if (choice === "placement") {
    return { mode: "placement", label: "Podium", hint: "Pick 1st through 4th. Each house once.", unit: unit || "place", higher: true, award: "rank" };
  }
  if (choice === "elimination") {
    return { mode: "elimination", label: "Last standing", hint: "Tap the winning house. Runner-up is optional.", unit: unit || "houses", higher: true, award: "rank", styleBonus: 1 };
  }
  if (choice === "elder_judge") {
    return { mode: "elder_judge", label: "Elder judge", hint: "Elders score each house from 1 to 10.", unit: unit || "score", higher: true, award: "rank", max: 10 };
  }
  if (choice === "timed" || choice === "timed-high") {
    const higher = choice === "timed-high";
    return { mode: "timed", label: higher ? "Longest time" : "Fastest time", hint: higher ? "Longest time wins." : "Fastest time wins.", unit: unit || "seconds", higher, award: "rank" };
  }
  const higher = choice !== "points-low" && choice !== "lower";
  const direct = choice === "cup" || choice === "points-direct";
  return {
    mode: "points",
    label,
    hint: direct ? "Type the cup points for each house." : (higher ? "Higher tally wins." : "Lower tally wins."),
    unit: unit || (direct ? "Cup points" : "Score"),
    higher,
    award: direct ? "direct" : "rank"
  };
}

function previewText(game, draft) {
  let line = previewLine(game, draft, teams);
  const who = Array.isArray(draft.who) ? draft.who : [];
  if (who.length) {
    const all = players();
    const names = who.map((pid) => all.find((p) => p.id === pid)?.name).filter(Boolean);
    if (names.length) line += ` · Bonus: ${names.join(", ")}`;
  }
  return line;
}

function houseChip(team, pressed, attr) {
  return `<button type="button" ${attr}="${team.id}" aria-pressed="${pressed ? "true" : "false"}" style="--c:${team.colour}">${esc(team.name)}</button>`;
}

function scoreFieldsHtml(game, draft) {
  const scoring = scoringOf(game);
  if (scoring.mode === "placement") {
    return [1, 2, 3, 4].map((place) => `
      <div class="place-row">
        <p>${place === 1 ? "1st" : place === 2 ? "2nd" : place === 3 ? "3rd" : "4th"} · ${formatPoints(scoring.pointsMap[place - 1])} cup</p>
        <div class="place-picks" role="group" aria-label="Place ${place}">
          ${teams.map((team) => houseChip(team, draft.places?.[place] === team.id || draft.places?.[String(place)] === team.id, `data-place="${place}" data-house`)).join("")}
        </div>
      </div>`).join("");
  }
  if (scoring.mode === "elimination") {
    return `
      <div class="elim-block">
        <p>Winner</p>
        <div class="elim-picks" role="group" aria-label="Winning house">
          ${teams.map((team) => houseChip(team, draft.winner === team.id, "data-winner")).join("")}
        </div>
      </div>
      <div class="elim-block">
        <p>Runner-up, optional</p>
        <div class="elim-picks" role="group" aria-label="Runner-up house">
          ${teams.map((team) => houseChip(team, draft.runnerUp === team.id, "data-runner")).join("")}
        </div>
      </div>
      <label class="style-toggle"><input type="checkbox" id="style-bonus" ${draft.styleBonus ? "checked" : ""}> Elder style bonus +${scoring.styleBonus}</label>`;
  }
  if (scoring.mode === "elder_judge") {
    return teams.map((team) => `
      <div class="score-house">
        <p class="score-house-name"><i class="swatch" style="background:${team.colour}"></i>${esc(team.name)}</p>
        <div class="judge-row" role="group" aria-label="${esc(team.name)} score">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button" data-rate="${team.id}" data-score="${n}" aria-pressed="${Number(draft.ratings?.[team.id]) === n ? "true" : "false"}">${n}</button>`).join("")}
        </div>
      </div>`).join("");
  }
  if (scoring.mode === "timed") {
    return `
      <div class="watch">
        <p class="watch-face" id="watch-face">0.0</p>
        <div class="watch-bar">
          <button type="button" id="watch-start">Start</button>
          <button type="button" id="watch-stop">Stop</button>
          <button type="button" id="watch-reset">Reset</button>
        </div>
      </div>
      ${teams.map((team) => `
        <div class="score-house">
          <p class="score-house-name"><i class="swatch" style="background:${team.colour}"></i>${esc(team.name)}, ${esc(scoring.unit)}</p>
          <div class="time-row">
            <input id="time-${team.id}" inputmode="decimal" data-time="${team.id}" value="${esc(draft.times?.[team.id] ?? "")}" aria-label="${esc(team.name)} ${esc(scoring.unit)}">
            <button type="button" data-stamp="${team.id}">Use watch</button>
          </div>
        </div>`).join("")}`;
  }
  return teams.map((team) => `
    <div class="score-house">
      <p class="score-house-name"><i class="swatch" style="background:${team.colour}"></i>${esc(team.name)}, ${esc(scoring.unit)}</p>
      <div class="score-step">
        <button type="button" data-step="${team.id}" data-dir="-1" aria-label="Fewer for ${esc(team.name)}">−</button>
        <input id="tally-${team.id}" inputmode="decimal" data-tally="${team.id}" value="${esc(draft.tallies?.[team.id] ?? "")}" aria-label="${esc(team.name)} ${esc(scoring.unit)}">
        <button type="button" data-step="${team.id}" data-dir="1" aria-label="More for ${esc(team.name)}">+</button>
      </div>
    </div>`).join("");
}

function watchSeconds() {
  const extra = watch.running ? (performance.now() - watch.startedAt) : 0;
  return (watch.elapsed + extra) / 1000;
}

function paintWatch() {
  const face = document.querySelector("#watch-face");
  if (face) face.textContent = watchSeconds().toFixed(1);
}

function stopWatchLoop() {
  if (watch.timer) cancelAnimationFrame(watch.timer);
  watch.timer = 0;
}

function startWatchLoop() {
  stopWatchLoop();
  const tick = () => {
    paintWatch();
    if (watch.running) watch.timer = requestAnimationFrame(tick);
  };
  watch.timer = requestAnimationFrame(tick);
}

function refreshScorePreview() {
  const preview = document.querySelector("#rank-preview");
  if (preview && view.gameId) preview.textContent = previewText(findGame(view.gameId), drafts.games[view.gameId] || {});
}

function canDeleteGame(game) {
  if (!game?.custom) return false;
  if (isCaptain()) return true;
  return !!(view.voter && game.createdBy && view.voter === game.createdBy);
}

function gameHtml(id) {
  const game = findGame(id);
  if (!game) return `<p>That game is not in the library.</p>`;
  if (!drafts.games[id]) {
    drafts.games[id] = draftFromSaved(game, state.games[id] || {});
  }
  const draft = drafts.games[id];
  const whoSet = new Set(Array.isArray(draft.who) ? draft.who : []);
  const scoring = scoringOf(game);
  const sense = scoring.hint || scoring.label;
  const bonusNote = game.pick
    ? " Tap who played from each house for bonus points — winning-house teammates still auto-get 1."
    : "";
  const saved = state.games[id] || {};
  const logged = gameHasScore(saved)
    ? `<p class="score-log"><span>Logged · ${esc(saved.log?.mode || scoring.mode)}</span>${esc(saved.breakdown || saved.log?.breakdown || previewText(game, draftFromSaved(game, saved)))}</p>`
    : "";

  const pillsFor = (team) => `
    <div class="who-pills" role="group" aria-label="${esc(team.name)} participants">
      ${team.players.map((p) => {
        const on = whoSet.has(p.id);
        return `<button type="button" class="who-pill${on ? " is-on" : ""}" data-who="${p.id}" aria-pressed="${on ? "true" : "false"}" style="--c:${team.colour};--ink:${team.ink}">${esc(p.name)}</button>`;
      }).join("")}
    </div>`;

  const foldPicker = !game.pick ? `
    <details class="who-fold"${whoSet.size ? " open" : ""}>
      <summary>Who played? (optional bonus for specific players)</summary>
      <p class="hint">Leave clear if the whole team played. Pick players here if only certain people competed — they earn the bonus and winning-house teammates still auto-get 1.</p>
      <div class="who-fold-grid">
        ${teams.map((team) => `<div><p class="who-team-name"><i class="swatch" style="background:${team.colour}"></i>${esc(team.name)}</p>${pillsFor(team)}</div>`).join("")}
      </div>
    </details>` : "";

  return `
    <button class="ghost back" type="button" data-tab="games">All games</button>
    <div class="game-title-row">
      ${starButton(game.id, game.name)}
      <h2 id="game-title">${esc(game.name)}</h2>
    </div>
    <p class="kicker">${esc(game.group)}${game.custom ? " · House original" : ""}</p>
    <p class="lede">${esc(game.about || game.blurb)}</p>
    <p class="rules">${esc(game.how)}</p>
    ${(game.tags || []).length ? `<ul class="game-tags">${game.tags.map((tag) => `<li>${esc(tagLabel(tag))}</li>`).join("")}</ul>` : ""}
    <p class="hint score-mode">${esc(scoring.label)}. ${esc(sense + bonusNote)}</p>
    ${logged}
    ${game.custom ? `<p class="hint">${game.createdByName ? `Invented by ${esc(game.createdByName)}.` : "Invented at the party."} ${canDeleteGame(game) ? "" : "The captain, or the person who added it, can remove it."}</p>` : ""}
    ${canDeleteGame(game) ? `<p><button class="ghost" type="button" id="delete-game">Remove this game</button></p>` : ""}
    <form id="score-form" class="score-sheet" aria-labelledby="game-title">
      ${scoreFieldsHtml(game, draft)}
      ${game.pick ? teams.map((team) => `<div class="who-pick"><span class="who-label">${esc(team.name)} played for bonus</span>${pillsFor(team)}</div>`).join("") : foldPicker}
      <p id="rank-preview" aria-live="polite">${esc(previewText(game, draft))}</p>
      <div class="actions">
        <button class="gold" type="submit">Award Points</button>
        <button class="ghost" type="button" id="clear-game">Undo result</button>
      </div>
      <p class="hint" id="save-status" role="status">${esc(view.saveStatus || "")}</p>
    </form>
    <section class="game-cup" aria-label="House Cup standings">
      <h3>House Cup</h3>
      ${leadersHtml()}
    </section>`;
}

function questsHtml() {
  if (QUESTS_LOCKED) {
    return `
      <section class="quests-locked" aria-labelledby="quests-locked-title">
        <div class="quests-lock-seal" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="11" y="21" width="26" height="19" rx="5" />
            <path d="M16 21v-5a8 8 0 0 1 16 0v5" />
            <circle cx="24" cy="30" r="2.2" fill="currentColor" stroke="none" />
            <path d="M24 32v3.5" />
          </svg>
        </div>
        <p class="quests-lock-kicker">Port Edward · 23–26 Dec</p>
        <h2 id="quests-locked-title">Quests are locked</h2>
        <p class="lede">Photo bounties and daily poses aren't available right now. They'll open once the house gathers on the coast.</p>
        <div class="quests-lock-actions">
          <button type="button" class="gold" data-jump="bets">Draft your team</button>
          <button type="button" class="ghost" data-jump="games">Browse games</button>
        </div>
      </section>`;
  }
  const date = todayKey();
  const pose = poseToday();
  if (!drafts.pose[date]) drafts.pose[date] = { ...(state.pose?.[date] || {}) };
  const poseDraft = drafts.pose[date];
  return `
    <section class="quest-feed" aria-labelledby="bounty-title">
      <header class="quest-intro">
        <h2 id="bounty-title">The feed</h2>
        <p class="lede">Each quest is a post. Add a photo or a short video, and a line if you want. Other phones see which teams got it, and the chat. The file stays on the phone that took it. Save it from that phone.</p>
        <div class="field">
          <label for="quest-as">Posting as</label>
          <select id="quest-as" name="poster">
            <option value="">Your name</option>
            ${players().map((player) => `<option value="${player.id}"${player.id === view.poster ? " selected" : ""}>${esc(player.name)} · ${esc(player.teamName)}</option>`).join("")}
          </select>
        </div>
      </header>
      ${bounties.map((bounty) => questPost(bounty)).join("")}
    </section>
    <details class="panel pose-fold">
      <summary>Today's pose · ${esc(pose.name)}</summary>
      <form id="pose-form" aria-labelledby="pose-title">
        <h2 id="pose-title">${esc(pose.name)}</h2>
        <p class="hint">Seated swap: ${esc(pose.seated)}. One spice for every 10 clean seconds, up to 3. Captain saves it.</p>
        <div class="team-grid">
          ${teams.map((team) => `<div class="field"><label for="pose-${team.id}">${esc(team.name)}, seconds</label><input id="pose-${team.id}" name="${team.id}" inputmode="numeric" data-pose="${team.id}" value="${esc(poseDraft[team.id] ?? "")}"></div>`).join("")}
        </div>
        <p id="pose-preview" aria-live="polite">${esc(posePreview(poseDraft))}</p>
        <button class="gold" type="submit">Save pose</button>
      </form>
    </details>`;
}

function posePreview(draft) {
  return teams.map((team) => {
    const spice = Math.min(3, Math.floor(Number(draft[team.id]) / 10) || 0);
    return `${team.name} ${spice} spice`;
  }).join(" · ");
}

function teamGot(cell) {
  return !!(cell?.posted || cell?.confirmed || cell?.photo || cell?.video);
}

function questPost(bounty) {
  const row = state.bounties?.[bounty.id] || {};
  const notes = state.questNotes?.[bounty.id] || [];
  const chips = teams.map((team) => {
    const cell = row[team.id];
    const got = teamGot(cell);
    const spice = cell?.confirmed ? " · spice" : "";
    return `<li class="${got ? "is-in" : ""}" style="--c:${team.colour};--ink:${team.ink}">${esc(team.name)}${spice}</li>`;
  }).join("");
  const shots = teams.map((team) => {
    const cell = row[team.id];
    if (!cell?.photo && !cell?.video) return "";
    const fileName = `${team.name} ${bounty.name}`;
    const caption = cell.caption ? `<span>${esc(cell.caption)}</span>` : "";
    const media = cell.photo
      ? `<img src="${cell.photo}" alt="${esc(`${team.name}, ${bounty.name}`)}" width="720" height="540">`
      : `<p class="hint" data-video-wait>Opening the video…</p><video data-video="${esc(bounty.id)}:${esc(team.id)}" data-name="${esc(fileName)}.mp4" controls playsinline preload="metadata" hidden></video>`;
    const save = cell.photo
      ? `<a class="award-dl" href="${cell.photo}" download="${esc(fileName)}.jpg">Save the photo</a>`
      : `<a class="award-dl" data-save hidden>Save the video</a>`;
    return `<figure>${media}<figcaption><b>${esc(team.name)}</b>${caption}</figcaption>${save}</figure>`;
  }).join("");
  const lines = teams.map((team) => {
    const cell = row[team.id];
    if (!cell?.caption || cell.photo || cell.video) return "";
    return `<p class="quest-line"><b>${esc(team.name)}</b> ${esc(cell.caption)}</p>`;
  }).join("");
  const chat = notes.length
    ? `<ol class="quest-chat">${notes.map((note) => {
        const team = teamById(note.teamId);
        return `<li style="--c:${team?.colour || "var(--gold)"}"><b>${esc(note.name)}</b> ${esc(note.text)}</li>`;
      }).join("")}</ol>`
    : `<p class="hint">No lines yet.</p>`;
  return `
    <article class="quest">
      <header>
        <p class="kicker">2 spice · once a team</p>
        <h3 id="quest-${bounty.id}">${esc(bounty.name)}</h3>
      </header>
      <div class="quest-body">
        <p>${esc(bounty.detail)}</p>
        <ul class="captures">${chips}</ul>
        ${shots ? `<div class="quest-shots">${shots}</div>` : ""}
        ${lines}
        ${chat}
      </div>
      <footer>
        <form data-bounty="${bounty.id}" aria-labelledby="quest-${bounty.id}">
          <div class="field"><label for="team-${bounty.id}">Team</label><select id="team-${bounty.id}" name="team">${teamOptions()}</select></div>
          <div class="field"><label for="file-${bounty.id}">Photo or video</label><input id="file-${bounty.id}" name="photo" type="file" accept="image/*,video/*"></div>
          <div class="field"><label for="cap-${bounty.id}">A line about it</label><input id="cap-${bounty.id}" name="caption" maxlength="80" enterkeyhint="done" value="${esc(row[teams[0].id]?.caption || "")}"></div>
          <p class="hint" id="quest-status-${bounty.id}" role="status"></p>
          <div class="actions">
            <button class="gold" type="submit">Add to the feed</button>
            <button class="ghost" type="button" data-spice="${bounty.id}">Count 2 spice</button>
          </div>
        </form>
        <form data-chat="${bounty.id}" aria-labelledby="quest-${bounty.id}">
          <div class="field"><label for="chat-${bounty.id}">Chat</label><input id="chat-${bounty.id}" name="text" maxlength="80" enterkeyhint="send" autocomplete="off"></div>
          <button class="gold" type="submit">Send</button>
        </form>
      </footer>
    </article>`;
}

function cupLeaderLine() {
  const cup = cupTotals();
  const spice = spiceTotals();
  const ordered = orderedTeams(cup, spice);
  const bestCup = cup[ordered[0].id];
  const bestSpice = spice[ordered[0].id];
  const holders = ordered.filter((team) => cup[team.id] === bestCup && spice[team.id] === bestSpice);
  if (bestCup <= 0) return "";
  if (holders.length === 1) return `${holders[0].name} holds the cup.`;
  if (holders.length > 1) return `${holders.map((team) => team.name).join(" and ")} share the cup.`;
  return "";
}

function syncCupLeadSound() {
  if (view.page !== "home") return;
  const leader = cupLeaderLine();
  if (leader && leader !== lastCupLeader) {
    notifyCupLead(leader);
  }
  lastCupLeader = leader;
}

function openFinale() {
  const dialog = document.querySelector("#finale-dialog");
  const body = document.querySelector("#finale-body");
  if (!dialog || !body) return;
  const cup = cupTotals();
  const spice = spiceTotals();
  body.innerHTML = finaleHtml(state, cup, spice, esc);
  if (!dialog.open) dialog.showModal();
  mountFinaleCinema(dialog, state, cup, spice);
  document.dispatchEvent(new CustomEvent("ce:finale-step", { detail: { reason: "finale-open" } }));
}

document.querySelector("#finale-dialog")?.addEventListener("close", (event) => {
  if (!event.currentTarget.open) stopFinaleCinema();
});

function maybeFinale() {
  if (!isLocked()) return;
  try {
    if (sessionStorage.getItem("ce-finale") === "1") return;
  } catch { /* private mode */ }
  if (document.querySelector("dialog[open]")) return;
  try { sessionStorage.setItem("ce-finale", "1"); } catch { /* still show it */ }
  openFinale();
}

function setSync(message) {
  const status = document.querySelector("#sync-status");
  if (status) status.textContent = message;
}

function captainDockHtml() {
  if (!isCaptain()) return "";
  const finished = cleanFinished(state.finished);
  return `
    <section class="captain-dock" aria-labelledby="captain-dock-title">
      <h2 id="captain-dock-title">Captain</h2>
      <p class="hint">Finish crowns the house and launches Wrapped on every phone. Preview stays on this screen.</p>
      ${finished
        ? `<button type="button" class="ghost" id="reopen-tournament">Reopen Tournament</button>`
        : `<button type="button" class="finish-btn" id="finish-tournament">Finish the tournament</button>`}
      <button type="button" class="gold" id="preview-wrapped">Preview Wrapped</button>
    </section>`;
}

function paintFinishBanner() {
  const banner = document.querySelector("#finish-banner");
  if (!banner) return;
  const finished = cleanFinished(state.finished);
  banner.hidden = !finished;
}

function launchWrapped(preview = false) {
  openWrapped({
    state,
    cup: cupTotals(),
    spice: spiceTotals(),
    preview
  });
}

function maybeLaunchWrapped() {
  const finished = cleanFinished(state.finished);
  if (!finished) return;
  if (wrappedIsOpen()) return;
  if (document.querySelector("dialog[open]")) return;
  const key = `ce-wrapped-${finished.at || finished.winnerHouse}`;
  try {
    if (localStorage.getItem(key) === "1") return;
    localStorage.setItem(key, "1");
  } catch { /* still launch once this session */ }
  launchWrapped(false);
}

let lastPaintedPage = "";
let lastPaintedGame = null;

function render() {
  const pageKey = `${view.page}:${view.gameId || ""}`;
  const pageChanged = painted && pageKey !== `${lastPaintedPage}:${lastPaintedGame || ""}`;
  rememberScores(cupTotals(), spiceTotals());
  const paint = () => {
    for (const url of mediaUrls) URL.revokeObjectURL(url);
    mediaUrls = [];
    captainBtn.textContent = isCaptain() ? "Lock" : "Captain";
    paintFinishBanner();
    stopStage();
    stopCurtain();
    stopTokens();
    stopPack();
    stopWaxSeals(viewRoot);
    document.body.classList.toggle("at-home", view.page === "home");
    document.body.classList.toggle("at-wall", view.page === "wall");
    const dock = captainDockHtml();
    if (view.page === "home") viewRoot.innerHTML = dock + homeHtml();
    else if (view.page === "house") viewRoot.innerHTML = dock + houseHtml();
    else if (view.page === "games") viewRoot.innerHTML = dock + gamesHtml();
    else if (view.page === "quests") viewRoot.innerHTML = dock + questsHtml();
    else if (view.page === "bets") viewRoot.innerHTML = dock + betsHtml(state, cupTotals(), spiceTotals(), esc);
    else if (view.page === "wall") viewRoot.innerHTML = dock + wallHtml(state, esc);
    else viewRoot.innerHTML = dock + gameHtml(view.gameId);
    if (pageChanged && !reducedMotion()) viewRoot.style.opacity = "0";
    const current = view.page === "game" ? "games" : view.page;
    document.querySelectorAll("nav [data-tab], #more-sheet [data-tab]").forEach((button) => {
      const on = button.dataset.tab === current;
      button.classList.toggle("on", on);
      button.setAttribute("aria-current", on ? "page" : "false");
    });
    syncDock(current);
    setSkyLead(cupHolder()?.colour);
    setSkyCovered(view.page === "home");
    if (view.page === "games") {
      applyFilters();
      highlightJackpot();
    }
    if (view.page === "game") {
      paintWatch();
      if (watch.running) startWatchLoop();
    } else {
      watch.running = false;
      stopWatchLoop();
    }
    if (view.page === "home") {
      bindCurtain();
      syncCupLeadSound();
    }
    if (view.page === "house") bindHome();
    if (view.page === "house") bindHouseAwards(viewRoot, state, cupTotals(), spiceTotals());
    bindCaptainDock();
    if (view.page === "bets") bindBets(viewRoot, state, { save: () => saveState(state), publish, render, openFinale });
    if (view.page === "wall") bindWall(viewRoot, state, wallHooks);
    if (view.page === "quests" && !QUESTS_LOCKED) hydrateQuestMedia();
    viewRoot.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        view.page = btn.dataset.jump;
        view.gameId = null;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
    if (document.querySelector("#award-dialog")?.open) fillAwardRecap();
    rollScores(viewRoot);
    lastPaintedPage = view.page;
    lastPaintedGame = view.gameId;
    if (pageChanged && !reducedMotion()) enterPanel(viewRoot);
  };
  paint();
  painted = true;
}

function coastWeekday(iso) {
  if (typeof Temporal !== "undefined") return Temporal.PlainDate.from(iso).toLocaleString("en-ZA", { weekday: "short" });
  const [year, month, day] = iso.split("-").map(Number);
  const shift = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
  const adjusted = month < 3 ? year - 1 : year;
  const index = (adjusted + Math.floor(adjusted / 4) - Math.floor(adjusted / 100) + Math.floor(adjusted / 400) + shift[month - 1] + day) % 7;
  return SKY_WEEK[index];
}

function coastTodayIso() {
  if (typeof Temporal !== "undefined") return Temporal.Now.zonedDateTimeISO("Africa/Johannesburg").toPlainDate().toString();
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function skyWord(code) {
  if (code === 0 || code === 1) return "Clear";
  if (code === 2) return "Bright";
  if (code === 3) return "Cloud";
  if (code === 45 || code === 48) return "Mist";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Cold";
  if (code >= 80 && code <= 82) return "Showers";
  if (code >= 95) return "Storm";
  return "Sky";
}

function loadSky() {
  if (!skyPromise) {
    skyPromise = fetch(SKY_URL, { priority: "low" }).then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    }).catch((error) => {
      skyPromise = null;
      throw error;
    });
  }
  return skyPromise;
}

function drawSky(root, data) {
  const today = coastTodayIso();
  const now = document.createElement("span");
  now.className = "sky-now";
  const temp = Math.round(data.current.temperature_2m);
  const wind = Math.round(data.current.wind_speed_10m);
  now.textContent = `Coast ${temp}° ${skyWord(data.current.weather_code)} · ${wind} km/h`;
  const days = document.createElement("span");
  days.className = "sky-days";
  days.textContent = data.daily.time.map((iso, index) => {
    const label = iso === today ? "Today" : coastWeekday(iso);
    const high = Math.round(data.daily.temperature_2m_max[index]);
    const low = Math.round(data.daily.temperature_2m_min[index]);
    const chance = data.daily.precipitation_probability_max[index];
    const wet = chance >= 40 ? ` ${chance}%` : "";
    const range = iso === today ? `${high}°/${low}°` : `${high}°`;
    return `${label} ${range}${wet}`;
  }).join(" · ");
  root.replaceChildren(now, days);
}

async function paintSky() {
  const root = document.querySelector("#sky");
  if (!root) return;
  try {
    const data = await loadSky();
    if (!root.isConnected) return;
    drawSky(root, data);
  } catch {
    const status = root.isConnected ? root.querySelector(".sky-status") : null;
    if (status) status.textContent = "Coast forecast did not load.";
  }
}

let crestScroll = null;

function enlivenCards() {
  if (crestScroll) {
    window.removeEventListener("scroll", crestScroll);
    document.removeEventListener("scroll", crestScroll);
  }
  crestScroll = null;
  if (!window.matchMedia("(max-width: 800px)").matches) return;
  for (const card of document.querySelectorAll(".crest")) {
    card.style.transform = "";
    const art = card.querySelector("img");
    if (art) art.style.translate = "";
  }
}

let cupTimer = 0;

function playCup() {
  const scene = document.querySelector(".cup-scene");
  if (!scene || scene.classList.contains("is-playing")) return;
  window.clearTimeout(cupTimer);
  scene.classList.remove("is-shown", "is-playing");
  void scene.offsetWidth;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    scene.classList.add("is-shown");
    return;
  }
  scene.classList.add("is-playing");
  cupTimer = window.setTimeout(() => {
    if (!scene.isConnected) return;
    scene.classList.remove("is-playing");
    scene.classList.add("is-shown");
  }, 1700);
}

function bindCurtain() {
  const root = document.querySelector(".curtain");
  const track = document.querySelector(".curtain-track");
  if (!root || !track) return;
  const slides = [...track.querySelectorAll(".sheet")];
  const marks = [...root.querySelectorAll("[data-mark]")];
  const status = document.querySelector("#curtain-status");
  const previous = root.querySelector("[data-curtain=previous]");
  const next = root.querySelector("[data-curtain=next]");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let settled = -1;
  let pending = null;
  const nearest = () => {
    let best = 0;
    let distance = Infinity;
    slides.forEach((slide, index) => {
      const gap = Math.abs(slide.offsetLeft - track.scrollLeft);
      if (gap < distance) {
        distance = gap;
        best = index;
      }
    });
    return best;
  };
  const paint = (index) => {
    marks.forEach((mark, markIndex) => {
      const on = markIndex === index;
      if (on) mark.setAttribute("aria-current", "true");
      else mark.removeAttribute("aria-current");
    });
  };
  const go = (index) => {
    const wrapped = (index + slides.length) % slides.length;
    pending = wrapped;
    paint(wrapped);
    const slide = slides[wrapped];
    const left = slide.offsetLeft;
    track.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
    window.setTimeout(settle, reduce ? 40 : 700);
  };
  const wide = window.matchMedia("(min-width: 801px)");
  const spread = () => root.classList.toggle("is-spread", wide.matches);
  wide.addEventListener("change", spread);
  previous?.addEventListener("click", () => go((pending ?? nearest()) - 1));
  next?.addEventListener("click", () => go((pending ?? nearest()) + 1));
  marks.forEach((mark) => mark.addEventListener("click", () => go(Number(mark.dataset.mark))));
  let frame = 0;
  track.addEventListener("scroll", () => {
    if (pending !== null || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      paint(nearest());
    });
  });
  const settle = () => {
    const index = nearest();
    if (pending !== null && index !== pending) return;
    pending = null;
    paint(index);
    if (index === settled) return;
    const announce = settled !== -1;
    settled = index;
    if (announce && status) status.textContent = `Sheet ${index + 1} of ${slides.length}`;
  };
  if ("onscrollend" in track) track.addEventListener("scrollend", settle);
  else {
    let timer = 0;
    track.addEventListener("scroll", () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 140);
    });
  }
  spread();
  paint(0);
  settled = 0;
  mountCurtainCloth(root, track);
}

function bindStage() {
  const canvas = document.querySelector("#stage-canvas");
  if (canvas) mountStage(canvas);
  const still = document.querySelector("#stage-still");
  const paintStill = (paused) => {
    if (!still) return;
    still.textContent = paused ? "Drift" : "Still";
    still.setAttribute("aria-pressed", String(paused));
    document.body.classList.toggle("is-still", paused);
  };
  paintStill(stageIsPaused());
  still?.addEventListener("click", () => paintStill(toggleStage()));
}

function bindHome() {
  document.querySelector("#cup-play")?.addEventListener("click", playCup);
  document.querySelector("#award-end")?.addEventListener("click", async () => {
    if (!(await ensureCaptain())) return;
    openAwardPick();
  });
  document.querySelector("#award-open")?.addEventListener("click", () => openAwardRecap());
  const fine = window.matchMedia("(pointer: fine)").matches;
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
  paintSky();
  enlivenCards();
  const tokenCanvas = document.querySelector("#token-canvas");
  if (tokenCanvas) mountTokens(tokenCanvas);
  hydrateWaxSeals(viewRoot);
  document.querySelector("#finale-open")?.addEventListener("click", () => openFinale());
  document.querySelector("#preview-wrapped-house")?.addEventListener("click", () => launchWrapped(true));
  const grid = document.querySelector(".crest-grid");
  if (!fine || !motion || !grid) return;
  grid.addEventListener("pointermove", (event) => {
    const card = event.target.closest(".crest");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty("--ry", `${(-16 + px * 18).toFixed(2)}deg`);
    card.style.setProperty("--rx", `${(12 + -py * 14).toFixed(2)}deg`);
  });
  grid.addEventListener("pointerleave", () => {
    grid.querySelectorAll(".crest").forEach((card) => {
      card.style.removeProperty("--ry");
      card.style.removeProperty("--rx");
    });
  });
}

function publish(replace = false) {
  const job = chain.then(() => writeThrough(replace));
  chain = job.catch(() => false);
  return job;
}

async function writeThrough(replace) {
  publishing = true;
  try {
    let remote;
    try {
      remote = await pullBoard();
    } catch {
      setSync("Saved on this phone. The shared link did not answer.");
      return false;
    }
    const before = JSON.stringify(sharedBoard(state));
    const local = JSON.parse(before);
    const merged = replace ? local : mergeBoards(remote, local, base);
    merged.revision = (Number(remote.revision) || 0) + 1;
    merged.updatedAt = new Date().toISOString();
    try {
      await pushBoard(merged);
    } catch {
      setSync("Saved on this phone. The shared link did not update.");
      return false;
    }
    if (JSON.stringify(sharedBoard(state)) !== before) return true;
    applyShared(state, merged);
    base = sharedBoard(state);
    saveState(state);
    setSync("Saved.");
    return true;
  } finally {
    publishing = false;
  }
}

async function refresh() {
  if (publishing || document.hidden) return;
  let remote;
  try {
    remote = await pullBoard();
  } catch {
    return;
  }
  if ((Number(remote.revision) || 0) <= (Number(state.revision) || 0)) return;
  if (JSON.stringify(sharedBoard(state)) !== JSON.stringify(base)) return;
  applyShared(state, remote);
  base = sharedBoard(state);
  saveState(state);
  setSync("Updated.");
  const active = document.activeElement;
  const typing = active && viewRoot.contains(active) && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName);
  if (!typing) render();
  maybeFinale();
  maybeLaunchWrapped();
}

async function boot() {
  render();
  setSync("Opening the shared board…");
  try {
    const remote = await pullBoard();
    const remoteRev = Number(remote.revision) || 0;
    const localRev = Number(state.revision) || 0;
    const localHas = Object.keys(state.games || {}).length || (state.guesses || []).length || Object.keys(state.votes || {}).length || (state.letters || []).length || (state.gallery || []).length || Object.keys(state.league?.bettors || {}).length || state.award || (state.customGames || []).length;
    if (remoteRev > localRev && localHas && !state.updatedAt) {
      applyShared(state, mergeBoards(remote, sharedBoard(state), remote));
      base = remote;
      saveState(state);
      setSync("This phone had a private copy. A captain save shares it.");
      render();
    } else if (remoteRev > localRev || (remoteRev === localRev && remote.updatedAt && remote.updatedAt !== state.updatedAt)) {
      applyShared(state, remote);
      base = sharedBoard(state);
      saveState(state);
      setSync("Updated.");
      render();
    } else if (localRev > remoteRev) {
      base = remote;
      setSync("This phone is ahead. A captain save shares it.");
    } else {
      base = sharedBoard(state);
      setSync("");
    }
  } catch {
    setSync("The shared link is quiet. Showing this phone.");
  }
  maybeFinale();
  maybeLaunchWrapped();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 15000);
}

function filteredGames() {
  const query = view.query.trim().toLowerCase();
  const stars = new Set(starredIds());
  return catalog().filter((game) => {
    const groupOk = view.group === "All" || game.group === view.group;
    const textOk = !query || gameHaystack(game).includes(query);
    const tagOk = gameMatchesTags(game, view.tags, view.night);
    const starOk = !view.starred || stars.has(game.id);
    return groupOk && textOk && tagOk && starOk;
  });
}

function applyFilters() {
  const shownIds = new Set(filteredGames().map((game) => game.id));
  let shown = 0;
  document.querySelectorAll("[data-game-row]").forEach((row) => {
    const on = shownIds.has(row.dataset.gameRow);
    row.hidden = !on;
    if (on) shown += 1;
  });
  const empty = document.querySelector("#game-empty");
  if (empty) empty.hidden = shown !== 0;
  const count = document.querySelector("#game-count");
  if (count) count.textContent = shown === 1 ? "1 game" : `${shown} games`;
}

function applyPreset(id) {
  const preset = tagPresets.find((item) => item.id === id);
  if (!preset || id === "all") {
    view.tags = [];
    view.night = false;
    view.preset = "all";
    return;
  }
  if (view.preset === id) {
    view.tags = [];
    view.night = false;
    view.preset = "all";
    return;
  }
  view.preset = id;
  view.night = id === "night";
  view.tags = [...(preset.tags || [])];
}

function toggleTag(tag) {
  view.preset = "";
  view.night = false;
  if (view.tags.includes(tag)) view.tags = view.tags.filter((item) => item !== tag);
  else view.tags = [...view.tags, tag];
}

function highlightJackpot() {
  if (!view.jackpotId) return;
  const row = document.querySelector(`[data-game-row="${CSS.escape(view.jackpotId)}"]`);
  if (!row) return;
  row.classList.add("is-jackpot");
  row.scrollIntoView({ block: "center", behavior: "smooth" });
}

function jumpToSpunGame(id) {
  const game = findGame(id);
  if (!game) return;
  closeDialogInstant(document.querySelector("#spin-dialog"));
  const visible = filteredGames().some((item) => item.id === id);
  if (!visible) {
    view.group = "All";
    view.query = "";
    view.tags = [];
    view.night = false;
    view.preset = "all";
    view.starred = false;
  }
  view.page = "games";
  view.gameId = null;
  view.jackpotId = id;
  view.expandedId = id;
  render();
}

const spinHouse = mountSpin({
  filtered: () => filteredGames(),
  all: () => catalog(),
  starred: () => catalog().filter((game) => isStarred(game.id)),
  isStarred,
  toggleStar,
  find: (id) => findGame(id),
  jump: jumpToSpunGame
});

function surpriseGame() {
  view.jackpotId = null;
  spinHouse.open();
}

function openAddGame() {
  const dialog = document.querySelector("#add-game-dialog");
  const body = document.querySelector("#add-game-body");
  if (!dialog || !body) return;
  view.addStatus = "";
  body.innerHTML = addGameDialogHtml();
  if (!dialog.open) dialog.showModal();
  document.querySelector("#add-game-name")?.focus();
}

function refreshAddTags() {
  const box = document.querySelector("#add-game-tags");
  if (!box) return;
  const selected = new Set(view.addTags || []);
  box.innerHTML = `
    ${tagChoices.map((tag) => `<button class="chip ${selected.has(tag) ? "on" : ""}" type="button" data-add-tag="${esc(tag)}" aria-pressed="${selected.has(tag)}">${esc(tagLabel(tag))}</button>`).join("")}
    ${(view.addTags || []).filter((tag) => !tagChoices.includes(tag)).map((tag) => `<button class="chip on" type="button" data-add-tag="${esc(tag)}" aria-pressed="true">${esc(tagLabel(tag))}</button>`).join("")}`;
}

function addCustomTagFromField() {
  const field = document.querySelector("#add-game-custom-tag");
  const tag = String(field?.value || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24);
  if (!tag) return;
  if (!(view.addTags || []).includes(tag) && (view.addTags || []).length < 8) view.addTags = [...(view.addTags || []), tag];
  view.addCustomTag = "";
  if (field) field.value = "";
  refreshAddTags();
}

async function saveNewGame(form) {
  const data = new FormData(form);
  const name = String(data.get("name") || "").replace(/\s+/g, " ").trim();
  const how = String(data.get("how") || "").replace(/\s+/g, " ").trim();
  const status = document.querySelector("#add-game-status");
  if (!name || !how) {
    if (status) status.textContent = "Give it a name and the short rules.";
    return;
  }
  const score = String(data.get("score") || "points");
  const who = players().find((player) => player.id === data.get("who"));
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  const unit = String(data.get("unit") || "").trim();
  const scoring = customScoring(score, unit);
  const draft = cleanCustomGame({
    id: `custom-${stamp}-${rand}`,
    name,
    group: data.get("group"),
    how,
    about: how,
    blurb: how.slice(0, 90),
    unit: unit || scoring.unit,
    entry: scoring.award === "direct" ? "points" : "rank",
    higher: scoring.higher,
    pick: false,
    tags: view.addTags || [],
    scoring,
    createdBy: who?.id || "",
    createdByName: who?.name || "",
    at: Date.now()
  });
  if (!draft) {
    if (status) status.textContent = "That game could not be saved.";
    return;
  }
  const live = liveCustomGames(state.customGames);
  if (live.length >= 40) {
    if (status) status.textContent = "The house already has 40 invented games. Remove one first.";
    return;
  }
  state.customGames = [...(state.customGames || []), draft];
  view.addTags = [];
  view.addCustomTag = "";
  saveState(state);
  document.querySelector("#add-game-dialog")?.close();
  view.page = "game";
  view.gameId = draft.id;
  render();
  await publish();
}

async function deleteCustomGame() {
  const game = findGame(view.gameId);
  if (!canDeleteGame(game)) {
    if (!isCaptain() && !(await ensureCaptain())) return;
    if (!canDeleteGame(findGame(view.gameId)) && !isCaptain()) return;
  }
  const current = findGame(view.gameId);
  if (!current?.custom) return;
  if (!isCaptain() && view.voter !== current.createdBy) return;
  state.customGames = (state.customGames || []).map((item) => (
    item.id === current.id ? { ...item, deleted: true, deletedAt: Date.now() } : item
  ));
  if (state.games?.[current.id]) delete state.games[current.id];
  saveState(state);
  view.page = "games";
  view.gameId = null;
  render();
  publish();
}

function ensureCaptain() {
  if (isCaptain()) return Promise.resolve(true);
  pinError.hidden = true;
  pinInput.value = "";
  pinInput.removeAttribute("aria-invalid");
  pinDialog.showModal();
  pinInput.focus();
  return new Promise((resolve) => {
    captainWait = resolve;
  });
}

function guessHint(guess, word) {
  if (guess === word) return "Exact.";
  if (guess[0] && guess[0] === word[0]) return "Same first letter.";
  if (guess.length === word.length) return "Same length.";
  return guess.length > word.length ? "Shorter than that." : "Longer than that.";
}

function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 720 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.62));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("photo"));
    };
    image.src = url;
  });
}

function openMedia() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ce-quest-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function mediaKey(bountyId, teamId) {
  return `${bountyId}:${teamId}`;
}

function mediaRequest(mode, key, value) {
  return openMedia().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction("files", mode);
    const store = tx.objectStore("files");
    let request = null;
    if (value !== undefined) request = store.put(value, key);
    else if (mode === "readwrite") store.delete(key);
    else request = store.get(key);
    tx.oncomplete = () => {
      db.close();
      resolve(request?.result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  }));
}

let mediaUrls = [];

async function hydrateQuestMedia() {
  for (const url of mediaUrls) URL.revokeObjectURL(url);
  mediaUrls = [];
  const nodes = [...document.querySelectorAll("[data-video]")];
  if (!nodes.length) return;
  for (const node of nodes) {
    if (!node.isConnected) return;
    const blob = await mediaRequest("readonly", node.dataset.video);
    if (!blob || !node.isConnected) continue;
    const url = URL.createObjectURL(blob);
    mediaUrls.push(url);
    node.src = url;
    node.hidden = false;
    node.previousElementSibling?.remove();
    const link = node.parentElement?.querySelector("[data-save]");
    if (link) {
      link.href = url;
      link.download = node.dataset.name || "quest.mp4";
      link.hidden = false;
    }
  }
}

async function rememberFile(bountyId, teamId, file, caption) {
  const key = mediaKey(bountyId, teamId);
  state.bounties[bountyId] = state.bounties[bountyId] || {};
  const previous = state.bounties[bountyId][teamId] || {};
  const next = { ...previous, posted: true, confirmed: false };
  if (caption) next.caption = caption;
  if (file.type.startsWith("video/")) {
    if (file.size > 12 * 1024 * 1024) throw new Error("big");
    await mediaRequest("readwrite", key, file);
    delete next.photo;
    next.video = true;
  } else {
    next.photo = await compressPhoto(file);
    delete next.video;
    await mediaRequest("readwrite", key).catch(() => {});
  }
  state.bounties[bountyId][teamId] = next;
  try {
    saveState(state);
  } catch {
    state.bounties[bountyId][teamId] = previous;
    throw new Error("quota");
  }
}

captainBtn.addEventListener("click", () => {
  if (isCaptain()) {
    sessionStorage.removeItem("ce-captain");
    lockCaptain();
    render();
    return;
  }
  ensureCaptain().then(() => render());
});

pinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const opened = await unlockCaptain(pinInput.value.trim());
  if (opened) {
    sessionStorage.setItem("ce-captain", "1");
    pinDialog.close();
    return;
  }
  pinError.hidden = false;
  pinError.textContent = "That code does not open the board.";
  pinInput.setAttribute("aria-invalid", "true");
  pinInput.focus();
});

document.querySelector("#pin-cancel").addEventListener("click", () => pinDialog.close());

pinDialog.addEventListener("close", () => {
  captainWait?.(isCaptain());
  captainWait = null;
  pinDialog.returnValue = "";
});

function bindCaptainDock() {
  document.querySelector("#finish-tournament")?.addEventListener("click", async () => {
    if (!(await ensureCaptain())) return;
    const cup = cupTotals();
    const spice = spiceTotals();
    const winner = teamById(winnerHouseOf(state, cup, spice));
    const line = document.querySelector("#finish-winner-line");
    if (line) line.textContent = winner ? `${winner.name} will be crowned.` : "The leading house will be crowned.";
    document.querySelector("#finish-dialog")?.showModal();
  });
  document.querySelector("#reopen-tournament")?.addEventListener("click", async () => {
    if (!(await ensureCaptain())) return;
    document.querySelector("#reopen-dialog")?.showModal();
  });
  document.querySelector("#preview-wrapped")?.addEventListener("click", () => launchWrapped(true));
}

function currentAward() {
  const team = teamById(state.award?.winner);
  if (!team) return null;
  return { winner: team.id, at: state.award.at || null, team };
}

function awardFile(team, winnerId) {
  const win = team.id === winnerId;
  return {
    href: `assets/awards/${team.id}-${win ? "winner" : "play"}.png?v=3`,
    download: win ? `${team.name} Cup Winners 2026.png` : `${team.name} participation 2026.png`,
    label: win ? "Download the trophy" : "Download the badge",
    kind: win ? "Cup Winners 2026" : "Participation"
  };
}

function fillAwardRecap() {
  const award = currentAward();
  const dialog = document.querySelector("#award-dialog");
  if (!award) {
    if (dialog?.open) dialog.close();
    return;
  }
  document.querySelector("#award-dialog-lead").textContent = `${award.team.name} takes the Cup Winners 2026 trophy. Every other team takes a participation badge.`;
  const list = document.querySelector("#award-dialog-list");
  list.replaceChildren();
  const cup = cupTotals();
  const spice = spiceTotals();
  const vault = document.createElement("div");
  vault.innerHTML = houseAwardsHtml(state, cup, spice);
  list.append(vault);
  bindHouseAwards(list, state, cup, spice);
  const ordered = [award.team, ...teams.filter((team) => team.id !== award.winner)];
  for (const team of ordered) {
    const file = awardFile(team, award.winner);
    const row = document.createElement("div");
    row.className = "award-row";
    const name = document.createElement("p");
    const strong = document.createElement("b");
    strong.textContent = team.name;
    name.append(strong, document.createTextNode(` · ${file.kind}`));
    const link = document.createElement("a");
    link.className = "award-dl";
    link.href = file.href;
    link.download = file.download;
    link.textContent = file.label;
    row.append(name, link);
    list.append(row);
  }
}

function openAwardRecap() {
  const pick = document.querySelector("#award-pick");
  if (pick?.open) closeDialogInstant(pick);
  fillAwardRecap();
  const dialog = document.querySelector("#award-dialog");
  if (currentAward() && dialog && !dialog.open) dialog.showModal();
}

function openAwardPick() {
  const box = document.querySelector("#award-picks");
  box.replaceChildren();
  for (const team of teams) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "award-pick";
    button.style.setProperty("--c", team.colour);
    button.style.setProperty("--ink", team.ink);
    button.textContent = team.name;
    button.addEventListener("click", () => {
      closeDialogInstant(document.querySelector("#award-pick"));
      state.award = { winner: team.id, at: new Date().toISOString() };
      saveState(state);
      publish();
      render();
      openAwardRecap();
    });
    box.append(button);
  }
  document.querySelector("#award-pick")?.showModal();
}

function openCrest(teamId) {
  const team = teamById(teamId);
  const dialog = document.querySelector("#gift-dialog");
  const canvas = document.querySelector("#gift-canvas");
  const fallback = document.querySelector("#gift-fallback");
  if (!team || !dialog || !canvas) return;
  const hero = heroOf(team);
  const title = document.querySelector("#gift-title");
  const animal = document.querySelector("#gift-hero");
  const line = document.querySelector("#gift-line");
  const names = document.querySelector("#gift-names");
  if (title) title.textContent = team.name;
  if (animal) animal.textContent = hero.title;
  if (line) line.textContent = hero.line;
  if (names) names.textContent = team.players.map((player) => player.name).join("  ");
  dialog.style.setProperty("--c", team.colour);
  dialog.classList.remove("is-plain", "is-live", "is-held");
  dialog.classList.toggle("is-live", !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (fallback) {
    fallback.hidden = true;
    fallback.removeAttribute("src");
  }
  const stills = document.querySelector("#gift-stills");
  const stillA = document.querySelector("#gift-still-a");
  const stillB = document.querySelector("#gift-still-b");
  const film = document.querySelector("#gift-film");
  dialog.showModal();
  const showCrest = () => {
    if (!dialog.open || !fallback) return;
    fallback.src = `assets/gifts/${team.id}-poster.jpg?v=2`;
    fallback.alt = `${team.name} ${hero.title}`;
    fallback.hidden = false;
    fallback.onerror = () => {
      fallback.onerror = null;
      fallback.src = team.crest;
    };
    dialog.classList.add("is-plain");
  };
  const showStills = () => {
    if (!stills || !stillA || !stillB) return showCrest();
    stillA.src = `assets/gifts/${team.id}-a.jpg?v=1`;
    stillB.src = `assets/gifts/${team.id}-b.jpg?v=1`;
    stillA.alt = "";
    stillB.alt = `${team.name} ${hero.title}`;
    stills.hidden = false;
    canvas.hidden = false;
    playGift(team, canvas, true);
  };
  if (stills) stills.hidden = true;
  canvas.hidden = true;
  if (!film) return showCrest();
  film.hidden = false;
  film.muted = true;
  film.defaultMuted = true;
  film.playsInline = true;
  film.setAttribute("playsinline", "");
  film.preload = "metadata";
  const crowned = currentAward()?.winner === team.id;
  film.poster = crowned ? `assets/videos/${team.id}-champions-poster.jpg` : `assets/gifts/${team.id}-poster.jpg?v=2`;
  const src = crowned ? `assets/videos/${team.id}-champions.mp4` : `assets/gifts/${team.id}.mp4?v=5`;
  const fail = () => {
    if (!dialog.open) return;
    film.pause();
    film.hidden = true;
    film.removeAttribute("src");
    showCrest();
  };
  const start = () => {
    if (!dialog.open || film.hidden) return;
    try { film.currentTime = 0; } catch { /* metadata not in yet */ }
    const attempt = film.play();
    if (attempt && attempt.catch) attempt.catch(fail);
  };
  film.onerror = fail;
  film.src = src;
  start();
}

document.querySelector("#gift-dialog")?.addEventListener("close", () => {
  stopGift();
  const stills = document.querySelector("#gift-stills");
  const film = document.querySelector("#gift-film");
  if (stills) stills.hidden = true;
  if (film) {
    film.pause();
    film.hidden = true;
    film.removeAttribute("src");
    film.load();
  }
  document.querySelector("#gift-dialog")?.classList.remove("is-plain", "is-live", "is-held");
});

document.querySelector("#gift-film")?.addEventListener("ended", () => {
  document.querySelector("#gift-dialog")?.classList.add("is-held");
});

if (!("closedBy" in HTMLDialogElement.prototype)) {
  document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
    let pressedOutside = false;
    const outside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
    };
    dialog.addEventListener("pointerdown", (event) => {
      pressedOutside = outside(event);
    });
    dialog.addEventListener("pointerup", (event) => {
      if (pressedOutside && outside(event)) dialog.close();
    });
  });
}

importDialog.addEventListener("close", () => {
  if (importDialog.returnValue === "replace" && pendingImport) {
    state = {
      ...emptyState(),
      ...pendingImport,
      word: { ...emptyState().word, ...(pendingImport.word || {}) },
      finished: cleanFinished(pendingImport.finished)
    };
    drafts.games = {};
    drafts.spirit = null;
    drafts.pose = {};
    saveState(state);
    render();
    publish(true);
  }
  pendingImport = null;
  importDialog.returnValue = "";
});

document.addEventListener("click", (event) => {
  const tab = event.target.closest("[data-tab]");
  if (tab) {
    view.page = tab.dataset.tab;
    view.gameId = null;
    render();
    return;
  }
  const star = event.target.closest("[data-star]");
  if (star && !star.closest("#spin-dialog")) {
    event.preventDefault();
    toggleStar(star.dataset.star);
    return;
  }
  if (event.target.closest("#star-filter")) {
    view.starred = !view.starred;
    render();
    return;
  }
  const open = event.target.closest("[data-open]");
  if (open) {
    view.page = "game";
    view.gameId = open.dataset.open;
    view.saveStatus = "";
    render();
    return;
  }
  const expand = event.target.closest("[data-expand]");
  if (expand && view.page === "games") {
    view.expandedId = view.expandedId === expand.dataset.expand ? null : expand.dataset.expand;
    render();
    return;
  }
  if (event.target.id === "more-tags") {
    view.moreTags = !view.moreTags;
    render();
    return;
  }
  const group = event.target.closest("[data-group]");
  if (group) {
    view.group = group.dataset.group;
    render();
    return;
  }
  const preset = event.target.closest("[data-preset]");
  if (preset && view.page === "games") {
    applyPreset(preset.dataset.preset);
    render();
    return;
  }
  const tag = event.target.closest("[data-tag]");
  if (tag && view.page === "games") {
    toggleTag(tag.dataset.tag);
    render();
    return;
  }
  const addTag = event.target.closest("[data-add-tag]");
  if (addTag) {
    const next = addTag.dataset.addTag;
    if ((view.addTags || []).includes(next)) view.addTags = view.addTags.filter((item) => item !== next);
    else if ((view.addTags || []).length < 8) view.addTags = [...(view.addTags || []), next];
    refreshAddTags();
    return;
  }
  if (event.target.id === "add-custom-tag") {
    addCustomTagFromField();
    return;
  }
  if (event.target.id === "add-game-cancel") {
    document.querySelector("#add-game-dialog")?.close();
    return;
  }
  const crest = event.target.closest("[data-crest]");
  if (crest) {
    openCrest(crest.dataset.crest);
    return;
  }
  const read = event.target.closest("[data-read]");
  if (read && view.page === "games") {
    fillVoteDialog(read.dataset.read);
    document.querySelector("#vote-dialog")?.showModal();
    return;
  }
  const voter = event.target.closest("[data-voter]");
  if (voter && view.page === "games") {
    view.voter = voter.dataset.voter;
    render();
    document.querySelector(`[data-voter="${CSS.escape(view.voter)}"]`)?.focus();
    if (document.querySelector("#vote-dialog")?.open && view.reading) fillVoteDialog(view.reading);
  }
});

document.querySelector("#vote-toggle")?.addEventListener("click", () => {
  if (view.reading) castVote(view.reading);
});

viewRoot.addEventListener("input", (event) => {
  if (event.target.id === "game-search") {
    view.query = event.target.value;
    applyFilters();
    return;
  }
  if (event.target.id === "letter-text") {
    view.letterDraft = event.target.value;
    event.target.setCustomValidity("");
    return;
  }
  const tally = event.target.dataset.tally;
  if (tally && view.gameId) {
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {}));
    draft.tallies = { ...(draft.tallies || {}), [tally]: event.target.value };
    refreshScorePreview();
  }
  const time = event.target.dataset.time;
  if (time && view.gameId) {
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {}));
    draft.times = { ...(draft.times || {}), [time]: event.target.value };
    refreshScorePreview();
  }
  const spirit = event.target.dataset.spirit;
  if (spirit) drafts.spirit[spirit] = event.target.value;
  if (event.target.id === "style-bonus" && view.gameId) {
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {}));
    draft.styleBonus = event.target.checked;
    refreshScorePreview();
    return;
  }
  const pose = event.target.dataset.pose;
  if (pose) {
    drafts.pose[todayKey()][pose] = event.target.value;
    const preview = document.querySelector("#pose-preview");
    if (preview) preview.textContent = posePreview(drafts.pose[todayKey()]);
  }
});

document.addEventListener("submit", async (event) => {
  if (event.target.id === "add-game-form") {
    event.preventDefault();
    await saveNewGame(event.target);
  }
});

viewRoot.addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.id === "game-find") {
    event.preventDefault();
    return;
  }
  if (form.id === "letter-form") {
    event.preventDefault();
    if (view.dropping) return;
    const field = form.querySelector("#letter-text");
    const trap = String(new FormData(form).get("company") || "").trim();
    const text = String(new FormData(form).get("idea") || "").replace(/\s+/g, " ").trim();
    if (trap) return;
    if (!text) {
      field.setCustomValidity("Write an idea first.");
      field.reportValidity();
      field.focus();
      return;
    }
    field.setCustomValidity("");
    view.dropping = true;
    const submit = form.querySelector("button[type=submit]");
    if (submit) submit.disabled = true;
    state.letters = [...(state.letters || []), {
      id: (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      text: text.slice(0, 180),
      at: Date.now()
    }];
    view.letterDraft = "";
    view.letterStatus = "In the box.";
    saveState(state);
    render();
    const saved = await publish();
    view.letterStatus = saved
      ? "In the box. Everyone on the link can read it."
      : "In the box on this phone. The shared link did not update.";
    view.dropping = false;
    const typing = document.activeElement && viewRoot.contains(document.activeElement) && document.activeElement.tagName === "TEXTAREA";
    if (!typing) render();
    return;
  }
  if (form.id === "score-form") {
    event.preventDefault();
    if (!(await ensureCaptain())) return;
    const game = findGame(view.gameId);
    const packed = packScore(game, drafts.games[view.gameId] || {}, teams);
    if (!packed) {
      const status = document.querySelector("#save-status");
      if (status) status.textContent = "Fill the houses that played, then award points.";
      return;
    }
    drafts.games[view.gameId] = draftFromSaved(game, packed);
    state.games[view.gameId] = packed;
    view.saveStatus = "Saving to the shared link…";
    saveState(state);
    render();
    const saved = await publish();
    view.saveStatus = saved ? "Saved. Every phone on this link can see it." : "Saved on this phone. The shared link did not update.";
    const status = document.querySelector("#save-status");
    if (status) status.textContent = view.saveStatus;
    else render();
    return;
  }
  if (form.id === "spirit-form") {
    event.preventDefault();
    if (!(await ensureCaptain())) return;
    const next = {};
    for (const team of teams) {
      const value = Number(drafts.spirit?.[team.id]);
      if (!Number.isNaN(value)) next[team.id] = Math.min(3, Math.max(0, value));
    }
    state.spirit = next;
    drafts.spirit = { ...next };
    saveState(state);
    publish();
    render();
    return;
  }
  if (form.id === "guess-form") {
    event.preventDefault();
    const data = new FormData(form);
    const player = players().find((item) => item.id === data.get("player"));
    const text = String(data.get("guess") || "").trim().toLowerCase().replace(/[^a-z]/g, "");
    const hint = document.querySelector("#guess-hint");
    if (!player || !text) return;
    const date = todayKey();
    if (state.word.winners?.[date]) return;
    const word = secretWord(date);
    const hintText = guessHint(text, word);
    state.guesses.push({ date, playerId: player.id, name: player.name, teamId: player.teamId, text, hint: hintText, at: Date.now() });
    if (text === word) state.word.winners[date] = { playerId: player.id, name: player.name, teamId: player.teamId };
    saveState(state);
    publish();
    if (hint && text !== word) {
      hint.textContent = hintText;
      form.querySelector("#guess").value = "";
      const list = document.createElement("p");
      list.className = "line";
      list.innerHTML = `<span>${esc(player.name)}</span><span>${esc(text)}</span><span>${esc(hintText)}</span>`;
      form.after(list);
      return;
    }
    render();
    return;
  }
  if (form.id === "word-form") {
    event.preventDefault();
    if (!(await ensureCaptain())) return;
    const word = new FormData(form).get("word").toString().trim().toLowerCase().replace(/[^a-z]/g, "");
    if (!word) return;
    const date = todayKey();
    state.word.overrides[date] = word;
    delete state.word.winners[date];
    saveState(state);
    publish();
    render();
    return;
  }
  if (form.id === "pose-form") {
    event.preventDefault();
    if (!(await ensureCaptain())) return;
    const date = todayKey();
    const next = {};
    for (const team of teams) {
      const value = drafts.pose[date]?.[team.id];
      if (value === "" || value == null) continue;
      const seconds = Number(value);
      if (!Number.isNaN(seconds)) next[team.id] = Math.max(0, Math.round(seconds));
    }
    state.pose[date] = next;
    saveState(state);
    publish();
    render();
    return;
  }
  const bountyId = form.dataset.bounty;
  if (bountyId) {
    event.preventDefault();
    const data = new FormData(form);
    const teamId = String(data.get("team") || "");
    const caption = String(data.get("caption") || "").replace(/\s+/g, " ").trim().slice(0, 80);
    const status = form.querySelector("[role=status]");
    state.bounties[bountyId] = state.bounties[bountyId] || {};
    const cell = state.bounties[bountyId][teamId] || {};
    if (!cell.photo && !cell.video && !caption) {
      if (status) status.textContent = "Add a photo, a video, or a line.";
      return;
    }
    state.bounties[bountyId][teamId] = { ...cell, posted: true, ...(caption ? { caption } : {}) };
    saveState(state);
    publish();
    render();
    return;
  }
  const chatId = form.dataset.chat;
  if (chatId) {
    event.preventDefault();
    const text = String(new FormData(form).get("text") || "").replace(/\s+/g, " ").trim().slice(0, 80);
    const player = players().find((item) => item.id === view.poster);
    const status = form.querySelector("[role=status]");
    if (!player) {
      const note = form.querySelector("[role=status]") || form.insertAdjacentElement("beforeend", Object.assign(document.createElement("p"), { className: "hint", role: "status" }));
      note.textContent = "Choose your name at the top.";
      return;
    }
    if (!text) return;
    state.questNotes = state.questNotes || {};
    const list = state.questNotes[chatId] || [];
    list.push({ id: `${Date.now()}-${player.id}`, name: player.name, teamId: player.teamId, text, at: Date.now() });
    state.questNotes[chatId] = list.slice(-12);
    saveState(state);
    publish();
    render();
    if (status) status.textContent = "";
  }
});

viewRoot.addEventListener("change", async (event) => {
  if (event.target.id === "import-file") {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!(await ensureCaptain())) return;
    try {
      pendingImport = JSON.parse(await file.text());
    } catch {
      pendingImport = null;
      return;
    }
    importDialog.showModal();
    return;
  }
  if (event.target.id === "quest-as") {
    view.poster = event.target.value;
    return;
  }
  if (event.target.name === "team" && event.target.form?.dataset.bounty) {
    const cell = state.bounties?.[event.target.form.dataset.bounty]?.[event.target.value];
    const input = event.target.form.querySelector("[name=caption]");
    if (input) input.value = cell?.caption || "";
    return;
  }
  if (event.target.type === "file" && event.target.form?.dataset.bounty) {
    const file = event.target.files?.[0];
    if (!file) return;
    const form = event.target.form;
    const bountyId = form.dataset.bounty;
    const teamId = new FormData(form).get("team");
    const caption = String(new FormData(form).get("caption") || "").replace(/\s+/g, " ").trim().slice(0, 80);
    const status = form.querySelector("[role=status]");
    try {
      await rememberFile(bountyId, teamId, file, caption);
      publish();
      render();
    } catch (error) {
      if (status) status.textContent = error?.message === "big"
        ? "That video is too long for this phone. Try a shorter one."
        : "That file could not be stored on this phone.";
    }
  }
});

viewRoot.addEventListener("click", async (event) => {
  const step = event.target.closest("[data-step]");
  if (step && view.gameId) {
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {}));
    const id = step.dataset.step;
    const current = Number(draft.tallies?.[id] || 0);
    const next = Math.max(0, current + Number(step.dataset.dir || 0));
    draft.tallies = { ...(draft.tallies || {}), [id]: next };
    const field = document.querySelector(`[data-tally="${CSS.escape(id)}"]`);
    if (field) field.value = String(next);
    refreshScorePreview();
    return;
  }
  const placeBtn = event.target.closest("[data-place][data-house]");
  if (placeBtn && view.gameId) {
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {}));
    const place = placeBtn.dataset.place;
    const house = placeBtn.dataset.house;
    draft.places = { ...(draft.places || {}) };
    for (const key of Object.keys(draft.places)) {
      if (draft.places[key] === house) draft.places[key] = "";
    }
    draft.places[place] = draft.places[place] === house ? "" : house;
    render();
    return;
  }
  const winnerBtn = event.target.closest("[data-winner]");
  if (winnerBtn && view.gameId) {
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {}));
    draft.winner = draft.winner === winnerBtn.dataset.winner ? "" : winnerBtn.dataset.winner;
    if (draft.runnerUp === draft.winner) draft.runnerUp = "";
    render();
    return;
  }
  const runnerBtn = event.target.closest("[data-runner]");
  if (runnerBtn && view.gameId) {
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {}));
    const next = runnerBtn.dataset.runner;
    draft.runnerUp = draft.runnerUp === next || next === draft.winner ? "" : next;
    render();
    return;
  }
  const rateBtn = event.target.closest("[data-rate]");
  if (rateBtn && view.gameId) {
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {}));
    draft.ratings = { ...(draft.ratings || {}), [rateBtn.dataset.rate]: Number(rateBtn.dataset.score) };
    render();
    return;
  }
  if (event.target.id === "watch-start") {
    if (!watch.running) {
      watch.running = true;
      watch.startedAt = performance.now();
      startWatchLoop();
    }
    return;
  }
  if (event.target.id === "watch-stop") {
    if (watch.running) {
      watch.elapsed += performance.now() - watch.startedAt;
      watch.running = false;
      stopWatchLoop();
      paintWatch();
    }
    return;
  }
  if (event.target.id === "watch-reset") {
    watch.running = false;
    watch.elapsed = 0;
    watch.startedAt = 0;
    stopWatchLoop();
    paintWatch();
    return;
  }
  const stamp = event.target.closest("[data-stamp]");
  if (stamp && view.gameId) {
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {}));
    const value = Number(watchSeconds().toFixed(1));
    draft.times = { ...(draft.times || {}), [stamp.dataset.stamp]: value };
    const field = document.querySelector(`[data-time="${CSS.escape(stamp.dataset.stamp)}"]`);
    if (field) field.value = String(value);
    refreshScorePreview();
    return;
  }
  const whoBtn = event.target.closest("[data-who]");
  if (whoBtn && view.gameId) {
    const pid = whoBtn.dataset.who;
    const draft = drafts.games[view.gameId] || (drafts.games[view.gameId] = {});
    const set = new Set(Array.isArray(draft.who) ? draft.who : []);
    if (set.has(pid)) set.delete(pid);
    else set.add(pid);
    draft.who = [...set];
    const on = set.has(pid);
    whoBtn.classList.toggle("is-on", on);
    whoBtn.setAttribute("aria-pressed", on ? "true" : "false");
    const preview = document.querySelector("#rank-preview");
    if (preview) preview.textContent = previewText(findGame(view.gameId), draft);
    return;
  }
  const spice = event.target.closest("[data-spice]");
  if (spice) {
    if (!(await ensureCaptain())) return;
    const form = spice.form;
    const bountyId = spice.dataset.spice;
    const teamId = String(new FormData(form).get("team") || "");
    const status = form.querySelector("[role=status]");
    const cell = state.bounties?.[bountyId]?.[teamId];
    if (!cell?.photo && !cell?.video && !cell?.posted) {
      if (status) status.textContent = "Add a photo or a video first.";
      return;
    }
    state.bounties[bountyId][teamId] = { ...cell, posted: true, confirmed: true };
    saveState(state);
    publish();
    render();
    return;
  }
  if (event.target.id === "export-board") {
    if (!(await ensureCaptain())) return;
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "caribbean-estates-board.json";
    link.click();
    URL.revokeObjectURL(link.href);
  }
  if (event.target.id === "clear-game" && view.gameId) {
    if (!(await ensureCaptain())) return;
    drafts.games[view.gameId] = draftFromSaved(findGame(view.gameId), {});
    delete state.games[view.gameId];
    view.saveStatus = "Result undone.";
    saveState(state);
    publish();
    render();
  }
  if (event.target.id === "surprise-game") {
    surpriseGame();
    return;
  }
  if (event.target.id === "add-game-open") {
    openAddGame();
    return;
  }
  if (event.target.id === "delete-game") {
    deleteCustomGame();
  }
});

document.querySelector("#open-wrapped")?.addEventListener("click", () => launchWrapped(false));

document.querySelector("#finish-cancel")?.addEventListener("click", () => {
  document.querySelector("#finish-dialog")?.close();
});

document.querySelector("#finish-confirm")?.addEventListener("click", async () => {
  if (!(await ensureCaptain())) return;
  const cup = cupTotals();
  const spice = spiceTotals();
  const winnerHouse = winnerHouseOf(state, cup, spice);
  const at = new Date().toISOString();
  state.award = { winner: winnerHouse, at };
  state.finished = { at, by: "captain", winnerHouse };
  saveState(state);
  closeDialogInstant(document.querySelector("#finish-dialog"));
  publish();
  render();
  launchWrapped(false);
});

document.querySelector("#reopen-cancel")?.addEventListener("click", () => {
  document.querySelector("#reopen-dialog")?.close();
});

document.querySelector("#reopen-confirm")?.addEventListener("click", async () => {
  if (!(await ensureCaptain())) return;
  const finishedAt = state.finished?.at;
  state.finished = null;
  if (finishedAt && state.award?.at === finishedAt) state.award = null;
  saveState(state);
  document.querySelector("#reopen-dialog")?.close();
  closeWrapped();
  publish();
  render();
});

const wallHooks = {
  openCamera() {},
  save() { saveState(state); },
  publish,
  render
};
installWall(() => state, wallHooks);
installMotion();
installDock();
try { mountSky(); } catch { /* the CSS gradient stays */ }

installSound();
boot();
