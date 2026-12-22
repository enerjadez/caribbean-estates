import { cleanLeague } from "./league.js?v=10";
import { finds } from "./finds.js?v=1";
import { games as builtInGames, groups } from "./house.js?v=18";

const KEY = "caribbean-estates-v1";

export function emptyState() {
  return {
    games: {},
    spirit: {},
    word: { overrides: {}, winners: {} },
    guesses: [],
    pose: {},
    bounties: {},
    votes: {},
    questNotes: {},
    letters: [],
    gallery: [],
    league: { bettors: {} },
    award: null,
    customGames: [],
    finished: null,
    starredGames: [],
    starredAt: 0,
    revision: 0,
    updatedAt: null
  };
}

export function cleanStarredGames(list) {
  const out = [];
  const seen = new Set();
  for (const raw of list || []) {
    const id = String(raw || "").trim().slice(0, 80);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= 120) break;
  }
  return out;
}

function starredStamp(board) {
  return Number(board?.starredAt) || 0;
}

function mergeStarredGames(remoteBoard = {}, localBoard = {}, baseBoard = {}) {
  const remote = cleanStarredGames(remoteBoard.starredGames);
  const local = cleanStarredGames(localBoard.starredGames);
  const base = cleanStarredGames(baseBoard.starredGames);
  const remoteSet = new Set(remote);
  const localSet = new Set(local);
  const baseSet = new Set(base);
  const added = local.filter((id) => !baseSet.has(id));
  const removed = base.filter((id) => !localSet.has(id));
  const next = new Set(remote);
  for (const id of added) next.add(id);
  for (const id of removed) next.delete(id);
  if (!local.length && !remote.length && starredStamp(localBoard) >= starredStamp(remoteBoard)) {
    return [];
  }
  return cleanStarredGames([...next]);
}

const BUILTIN_IDS = new Set(builtInGames.map((game) => game.id));
const GROUP_SET = new Set(groups.filter((group) => group !== "All"));

function clip(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanTag(value) {
  return clip(value, 24).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
}

export function cleanCustomGame(game) {
  if (!game || typeof game !== "object") return null;
  const id = clip(game.id, 80);
  if (!/^custom-[a-z0-9-]{6,72}$/.test(id) || BUILTIN_IDS.has(id)) return null;
  const name = clip(game.name, 40);
  if (!name) return null;
  const group = GROUP_SET.has(game.group) ? game.group : "Yard";
  const tags = [];
  const seen = new Set();
  for (const raw of game.tags || []) {
    const tag = cleanTag(raw);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
    if (tags.length >= 8) break;
  }
  const entry = game.entry === "points" ? "points" : "rank";
  const how = clip(game.how, 280) || "Play it, then write the score.";
  const blurb = clip(game.blurb, 90) || how;
  const about = clip(game.about, 400) || how;
  const unit = clip(game.unit, 20) || (entry === "points" ? "Cup points" : "Score");
  const modes = new Set(["placement", "points", "timed", "elimination", "elder_judge"]);
  const scoring = modes.has(game.scoring?.mode)
    ? {
      mode: game.scoring.mode,
      label: clip(game.scoring.label, 40) || unit,
      hint: clip(game.scoring.hint, 140),
      unit: clip(game.scoring.unit, 20) || unit,
      higher: game.scoring.higher !== false,
      award: game.scoring.award === "direct" ? "direct" : "rank",
      styleBonus: Number(game.scoring.styleBonus) || 1,
      max: game.scoring.max == null ? null : Number(game.scoring.max)
    }
    : {
      mode: entry === "points" ? "points" : (/second/i.test(unit) ? "timed" : "points"),
      label: unit,
      hint: "",
      unit,
      higher: game.higher !== false,
      award: entry === "points" ? "direct" : "rank",
      styleBonus: 1,
      max: /judge/i.test(unit) ? 10 : null
    };
  return {
    id,
    name,
    group,
    blurb,
    about,
    how,
    unit,
    entry,
    higher: game.higher !== false,
    pick: !!game.pick,
    tags,
    scoring,
    custom: true,
    createdBy: clip(game.createdBy, 40),
    createdByName: clip(game.createdByName, 40),
    at: Number(game.at) || 0,
    deleted: !!game.deleted,
    deletedAt: Number(game.deletedAt) || 0
  };
}

export function cleanCustomGames(list) {
  const out = [];
  const seen = new Set();
  for (const item of list || []) {
    const game = cleanCustomGame(item);
    if (!game || seen.has(game.id)) continue;
    seen.add(game.id);
    out.push(game);
  }
  return out.sort((a, b) => (a.at || 0) - (b.at || 0) || a.id.localeCompare(b.id)).slice(-60);
}

export function liveCustomGames(list) {
  return cleanCustomGames(list).filter((game) => !game.deleted);
}

const BACKUP_KEY = "__houseOriginals";

function readCustomBackup(games) {
  const raw = games?.[BACKUP_KEY]?.json;
  if (!raw) return [];
  try {
    return cleanCustomGames(JSON.parse(raw));
  } catch {
    return [];
  }
}

function cleanGamesMap(games) {
  const out = {};
  for (const [id, saved] of Object.entries(games || {})) {
    if (id === BACKUP_KEY) {
      if (saved && typeof saved === "object") out[id] = saved;
      continue;
    }
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) continue;
    if (!Object.keys(saved).length) continue;
    out[id] = saved;
  }
  return out;
}

function withCustomBackup(games, customGames) {
  const next = cleanGamesMap(games);
  const clean = cleanCustomGames(customGames);
  if (clean.length) next[BACKUP_KEY] = { json: JSON.stringify(clean) };
  else delete next[BACKUP_KEY];
  return next;
}

function customGamesFromBoard(board, fallback = []) {
  if (board && Object.prototype.hasOwnProperty.call(board, "customGames")) {
    return cleanCustomGames(board.customGames);
  }
  const backup = readCustomBackup(board?.games);
  if (backup.length) return backup;
  return cleanCustomGames(fallback);
}

function cleanNotes(notes) {
  const out = {};
  for (const [id, list] of Object.entries(notes || {})) {
    const next = [];
    for (const note of list || []) {
      const text = String(note?.text || "").replace(/\s+/g, " ").trim().slice(0, 80);
      const name = String(note?.name || "").trim().slice(0, 40);
      if (!text || !name) continue;
      next.push({
        id: String(note.id || `${note.at || 0}-${name}`),
        name,
        teamId: String(note.teamId || ""),
        text,
        at: Number(note.at) || 0
      });
    }
    if (next.length) out[id] = next.slice(-12);
  }
  return out;
}

function cleanLetters(list) {
  const out = [];
  const seen = new Set();
  for (const letter of list || []) {
    const text = String(letter?.text || "").replace(/\s+/g, " ").trim().slice(0, 180);
    const id = String(letter?.id || "").trim().slice(0, 80);
    if (!text || !id || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, text, at: Number(letter.at) || 0 });
  }
  return out.sort((a, b) => a.at - b.at).slice(-40);
}

const FIND_IDS = new Set(finds.map((find) => find.id));

export function cleanGallery(list) {
  const shots = [];
  const seen = new Set();
  for (const shot of list || []) {
    const id = String(shot?.id || "").trim().slice(0, 40);
    const path = String(shot?.path || "").trim();
    const name = String(shot?.name || "").replace(/\s+/g, " ").trim().slice(0, 24);
    const playerId = String(shot?.playerId || "").trim().slice(0, 40);
    const teamId = String(shot?.teamId || "").trim().slice(0, 20);
    const find = FIND_IDS.has(shot?.find) ? shot.find : "";
    if (!id || !name || !/^[\w-]{4,80}$/.test(path) || seen.has(id)) continue;
    seen.add(id);
    shots.push({ id, playerId, name, teamId, at: Number(shot.at) || 0, path, find });
  }
  shots.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const taken = new Set();
  for (const shot of shots) {
    if (!shot.find || taken.has(shot.find)) shot.find = "";
    else taken.add(shot.find);
  }
  return shots.sort((a, b) => b.at - a.at).slice(0, 80);
}

function cleanAward(award) {
  if (!award || typeof award.winner !== "string") return null;
  const winner = award.winner.trim();
  if (!winner) return null;
  return { winner, at: typeof award.at === "string" ? award.at : null };
}

const HOUSE_IDS = new Set(["jamaica", "barbados", "trinidad", "bahamas"]);

export function cleanFinished(finished) {
  if (finished == null) return null;
  if (typeof finished !== "object" || Array.isArray(finished)) return null;
  const winnerHouse = String(finished.winnerHouse || "").trim();
  if (!HOUSE_IDS.has(winnerHouse)) return null;
  const at = typeof finished.at === "string" && finished.at ? finished.at : null;
  const by = String(finished.by || "captain").trim().slice(0, 40) || "captain";
  return { at, by, winnerHouse };
}

function hasFinishedKey(board) {
  return !!board && Object.prototype.hasOwnProperty.call(board, "finished");
}

function mergeFinished(remoteBoard, localBoard, baseBoard) {
  const localHas = hasFinishedKey(localBoard);
  const remoteHas = hasFinishedKey(remoteBoard);
  const localVal = cleanFinished(localBoard?.finished);
  const remoteVal = cleanFinished(remoteBoard?.finished);
  const baseVal = cleanFinished(baseBoard?.finished);
  const localChanged = localHas && changed(localBoard.finished ?? null, baseBoard?.finished ?? null);
  if (localChanged) return localVal;
  if (remoteHas) return remoteVal;
  // Older clients omit `finished` entirely. Keep the last known crown so a
  // stale phone cannot wipe the Captain's finish on the next save.
  return localVal || baseVal || null;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    return {
      ...emptyState(),
      ...parsed,
      word: { ...emptyState().word, ...(parsed.word || {}) },
      votes: { ...(parsed.votes || {}) },
      questNotes: cleanNotes(parsed.questNotes),
      letters: cleanLetters(parsed.letters),
      gallery: cleanGallery(parsed.gallery),
      league: cleanLeague(parsed.league),
      award: cleanAward(parsed.award),
      games: cleanGamesMap(parsed.games),
      customGames: customGamesFromBoard(parsed, parsed.customGames),
      finished: cleanFinished(parsed.finished),
      starredGames: cleanStarredGames(parsed.starredGames),
      starredAt: Number(parsed.starredAt) || 0,
      revision: Number(parsed.revision) || 0,
      updatedAt: parsed.updatedAt || null
    };
  } catch {
    return emptyState();
  }
}

export function saveState(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function sharedBoard(state) {
  const bounties = {};
  for (const [id, row] of Object.entries(state.bounties || {})) {
    const next = {};
    for (const [teamId, cell] of Object.entries(row || {})) {
        const share = {};
      if (cell?.confirmed) share.confirmed = true;
      if (cell?.posted || cell?.confirmed) share.posted = true;
      const caption = String(cell?.caption || "").replace(/\s+/g, " ").trim().slice(0, 80);
      if (caption) share.caption = caption;
      if (Object.keys(share).length) next[teamId] = share;
    }
    if (Object.keys(next).length) bounties[id] = next;
  }
  return structuredClone({
    games: withCustomBackup(state.games, state.customGames),
    spirit: state.spirit || {},
    word: {
      overrides: { ...(state.word?.overrides || {}) },
      winners: { ...(state.word?.winners || {}) }
    },
    guesses: [...(state.guesses || [])],
    pose: state.pose || {},
    bounties,
    votes: state.votes || {},
    questNotes: cleanNotes(state.questNotes),
    letters: cleanLetters(state.letters),
    gallery: cleanGallery(state.gallery),
    league: cleanLeague(state.league),
    award: cleanAward(state.award),
    customGames: cleanCustomGames(state.customGames),
    finished: cleanFinished(state.finished),
    starredGames: cleanStarredGames(state.starredGames),
    starredAt: Number(state.starredAt) || 0,
    revision: Number(state.revision) || 0,
    updatedAt: state.updatedAt || null
  });
}

export function applyShared(state, board) {
  const localMedia = {};
  for (const [id, row] of Object.entries(state.bounties || {})) {
    for (const [teamId, cell] of Object.entries(row || {})) {
      if (!cell?.photo && !cell?.video) continue;
      localMedia[id] = localMedia[id] || {};
      localMedia[id][teamId] = {};
      if (cell.photo) localMedia[id][teamId].photo = cell.photo;
      if (cell.video) localMedia[id][teamId].video = true;
    }
  }
  state.games = cleanGamesMap(board.games);
  state.customGames = customGamesFromBoard(board, state.customGames);
  if (Object.prototype.hasOwnProperty.call(board, "starredGames")) {
    state.starredGames = cleanStarredGames(board.starredGames);
    state.starredAt = Number(board.starredAt) || state.starredAt || 0;
  }
  state.spirit = board.spirit || {};
  state.word = {
    overrides: { ...(board.word?.overrides || {}) },
    winners: { ...(board.word?.winners || {}) }
  };
  state.guesses = [...(board.guesses || [])];
  state.pose = board.pose || {};
  state.votes = { ...(board.votes || {}) };
  state.questNotes = cleanNotes(board.questNotes);
  state.letters = cleanLetters(board.letters);
  state.gallery = cleanGallery(board.gallery);
  state.league = cleanLeague(board.league);
  state.award = cleanAward(board.award);
  if (hasFinishedKey(board)) state.finished = cleanFinished(board.finished);
  state.bounties = {};
  for (const [id, row] of Object.entries(board.bounties || {})) {
    state.bounties[id] = {};
    for (const [teamId, cell] of Object.entries(row || {})) {
      const caption = String(cell?.caption || "").trim();
      state.bounties[id][teamId] = {
        confirmed: !!cell?.confirmed,
        posted: !!(cell?.posted || cell?.confirmed),
        ...(caption ? { caption } : {})
      };
    }
  }
  for (const [id, row] of Object.entries(localMedia)) {
    state.bounties[id] = state.bounties[id] || {};
    for (const [teamId, media] of Object.entries(row)) {
      const cell = state.bounties[id][teamId] || { confirmed: false, posted: true };
      state.bounties[id][teamId] = { ...cell, ...media, posted: true };
    }
  }
  state.revision = Number(board.revision) || 0;
  state.updatedAt = board.updatedAt || null;
}

function changed(local, base) {
  return JSON.stringify(local ?? null) !== JSON.stringify(base ?? null);
}

function mergeMaps(remote = {}, local = {}, base = {}) {
  const keys = new Set([...Object.keys(remote || {}), ...Object.keys(local || {})]);
  const out = {};
  for (const key of keys) {
    const value = changed(local?.[key], base?.[key]) ? local?.[key] : remote?.[key];
    if (value != null) out[key] = value;
  }
  return out;
}

function mergeDeep(remote = {}, local = {}, base = {}) {
  const keys = new Set([...Object.keys(remote || {}), ...Object.keys(local || {})]);
  const out = {};
  for (const key of keys) {
    const row = mergeMaps(remote?.[key], local?.[key], base?.[key]);
    if (Object.keys(row).length || changed(local?.[key], base?.[key])) out[key] = row;
  }
  return out;
}

function mergeLetterLists(remote = [], local = []) {
  const map = new Map();
  for (const letter of [...(remote || []), ...(local || [])]) {
    const [clean] = cleanLetters([letter]);
    if (clean) map.set(clean.id, clean);
  }
  return cleanLetters([...map.values()]);
}

function mergeNoteLists(remote = [], local = []) {
  const map = new Map();
  for (const note of [...(remote || []), ...(local || [])]) {
    if (!note?.id || !note.text) continue;
    map.set(String(note.id), note);
  }
  return [...map.values()].sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-12);
}

function mergeNoteMap(remote = {}, local = {}) {
  const keys = new Set([...Object.keys(remote || {}), ...Object.keys(local || {})]);
  const out = {};
  for (const key of keys) {
    const list = mergeNoteLists(remote?.[key], local?.[key]);
    if (list.length) out[key] = list;
  }
  return out;
}

function mergeBettors(remote = {}, local = {}, base = {}) {
  const keys = new Set([...Object.keys(remote || {}), ...Object.keys(local || {})]);
  const out = {};
  for (const key of keys) {
    const nextRemote = remote?.[key];
    const nextLocal = local?.[key];
    const nextBase = base?.[key];
    const localChanged = changed(nextLocal, nextBase);
    const remoteChanged = changed(nextRemote, nextBase);
    let pick = nextRemote || nextLocal;
    if (localChanged && !remoteChanged) pick = nextLocal;
    else if (!localChanged && remoteChanged) pick = nextRemote;
    else if (localChanged && remoteChanged) {
      pick = String(nextLocal?.at || "") >= String(nextRemote?.at || "") ? nextLocal : nextRemote;
    }
    if (pick) out[key] = pick;
  }
  return out;
}

function guessKey(guess) {
  return `${guess.date}|${guess.playerId}|${guess.text}|${guess.at}`;
}

function mergeGallery(remote = [], local = []) {
  const map = new Map();
  for (const shot of [...(remote || []), ...(local || [])]) {
    if (shot?.id) map.set(String(shot.id), shot);
  }
  return cleanGallery([...map.values()]);
}

function mergeGuesses(remote = [], local = []) {
  const map = new Map();
  for (const guess of [...(remote || []), ...(local || [])]) map.set(guessKey(guess), guess);
  return [...map.values()].sort((a, b) => (a.at || 0) - (b.at || 0));
}

function customStamp(game) {
  return Math.max(Number(game?.deletedAt) || 0, Number(game?.at) || 0);
}

function mergeCustomGames(remote, local = [], base = [], remoteBoard = {}, localBoard = {}) {
  if (!Object.prototype.hasOwnProperty.call(remoteBoard, "customGames")) {
    return cleanCustomGames([
      ...(base || []),
      ...(local || []),
      ...readCustomBackup(remoteBoard.games),
      ...readCustomBackup(localBoard.games)
    ]);
  }
  const remoteMap = new Map(cleanCustomGames(remote).map((game) => [game.id, game]));
  const localMap = new Map(cleanCustomGames(local).map((game) => [game.id, game]));
  const baseMap = new Map(cleanCustomGames(base).map((game) => [game.id, game]));
  const ids = new Set([...remoteMap.keys(), ...localMap.keys(), ...baseMap.keys()]);
  const out = [];
  for (const id of ids) {
    const nextRemote = remoteMap.get(id);
    const nextLocal = localMap.get(id);
    const nextBase = baseMap.get(id);
    const localChanged = changed(nextLocal, nextBase);
    const remoteChanged = changed(nextRemote, nextBase);
    let pick = nextRemote || nextLocal;
    if (localChanged && !remoteChanged) pick = nextLocal;
    else if (!localChanged && remoteChanged) pick = nextRemote;
    else if (localChanged && remoteChanged) {
      pick = customStamp(nextLocal) >= customStamp(nextRemote) ? nextLocal : nextRemote;
    }
    if (pick) out.push(pick);
  }
  return cleanCustomGames(out);
}

function extraBoardFields(remote = {}, local = {}) {
  const known = new Set([
    "games", "spirit", "word", "guesses", "pose", "bounties", "votes",
    "questNotes", "letters", "gallery", "league", "award", "customGames",
    "starredGames", "starredAt", "finished", "revision", "updatedAt"
  ]);
  const extra = {};
  for (const source of [remote, local]) {
    for (const [key, value] of Object.entries(source || {})) {
      if (known.has(key) || value == null) continue;
      extra[key] = value;
    }
  }
  return extra;
}

export function mergeBoards(remote, local, base) {
  const safeRemote = remote || {};
  const safeLocal = local || {};
  const safeBase = base || {};
  const merged = {
    ...extraBoardFields(safeRemote, safeLocal),
    games: cleanGamesMap(mergeDeep(cleanGamesMap(safeRemote.games), cleanGamesMap(safeLocal.games), cleanGamesMap(safeBase.games))),
    spirit: mergeMaps(safeRemote.spirit, safeLocal.spirit, safeBase.spirit),
    word: {
      overrides: mergeMaps(safeRemote.word?.overrides, safeLocal.word?.overrides, safeBase.word?.overrides),
      winners: mergeMaps(safeRemote.word?.winners, safeLocal.word?.winners, safeBase.word?.winners)
    },
    guesses: mergeGuesses(safeRemote.guesses, safeLocal.guesses),
    pose: mergeDeep(safeRemote.pose, safeLocal.pose, safeBase.pose),
    bounties: mergeDeep(safeRemote.bounties, safeLocal.bounties, safeBase.bounties),
    votes: mergeDeep(safeRemote.votes, safeLocal.votes, safeBase.votes),
    questNotes: mergeNoteMap(safeRemote.questNotes, safeLocal.questNotes),
    letters: mergeLetterLists(safeRemote.letters, safeLocal.letters),
    gallery: mergeGallery(safeRemote.gallery, safeLocal.gallery),
    league: cleanLeague({
      bettors: mergeBettors(safeRemote.league?.bettors, safeLocal.league?.bettors, safeBase.league?.bettors)
    }),
    award: changed(safeLocal.award, safeBase.award) ? cleanAward(safeLocal.award) : cleanAward(safeRemote.award),
    customGames: mergeCustomGames(safeRemote.customGames, safeLocal.customGames, safeBase.customGames, safeRemote, safeLocal),
    starredGames: mergeStarredGames(safeRemote, safeLocal, safeBase),
    starredAt: Math.max(starredStamp(safeRemote), starredStamp(safeLocal), starredStamp(safeBase)),
    finished: mergeFinished(safeRemote, safeLocal, safeBase),
    revision: Number(safeRemote.revision) || 0,
    updatedAt: safeRemote.updatedAt || null
  };
  merged.games = withCustomBackup(merged.games, merged.customGames);
  return merged;
}
