import { teams, games, players, teamById } from "./house.js";
import { rankEntries } from "./score.js";

export const BANK = 10;
export const SQUAD = 5;
export const LOCK_AT = "2026-12-26T10:00:00+02:00";

const CARD = {
  jaden: { rarity: "ultra", price: 4, line: "Ultra rare." },
  seshni: { rarity: "ultra", price: 4, line: "Ultra rare." },
  lee: { rarity: "s", price: 3, line: "S rank." },
  trivesh: { rarity: "s", price: 3, line: "S rank." },
  antan: { rarity: "s", price: 3, line: "S rank." },
  mahi: { rarity: "rare", price: 2, line: "Rare. Youngest. Extra on every game." },
  thatha: { rarity: "elder", price: 2, line: "Elder. A bet on him counts double." },
  ma: { rarity: "wild", price: 1, line: "Wild. Keeps the house key." },
  losh: { rarity: "wild", price: 1, line: "Wild. Short course." },
  mike: { rarity: "wild", price: 1, line: "Wild. Holds the line." },
  vassi: { rarity: "wild", price: 1, line: "Wild. Reads the play." },
  angath: { rarity: "wild", price: 1, line: "Wild. Sets the drum." },
  premie: { rarity: "wild", price: 1, line: "Wild. First to the veranda." }
};

const PLACE = [8, 5, 3, 1];

export function cardMeta(id) {
  return CARD[id] || { rarity: "common", price: 1, line: "On the side." };
}

export function isLocked(now = new Date()) {
  return now.getTime() >= new Date(LOCK_AT).getTime();
}

export function countdown(now = new Date()) {
  const left = new Date(LOCK_AT).getTime() - now.getTime();
  if (left <= 0) return null;
  const total = Math.floor(left / 1000);
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60)
  };
}

function teamResult(game, saved) {
  if (game.entry === "points") {
    const out = {};
    for (const team of teams) {
      const raw = saved?.[team.id];
      if (raw === "" || raw == null || Number.isNaN(Number(raw))) continue;
      out[team.id] = { points: Number(raw), place: null };
    }
    return out;
  }
  return rankEntries(
    teams.map((team) => ({ teamId: team.id, raw: saved?.[team.id] })),
    game.higher !== false
  );
}

export function playerFantasy(state) {
  const totals = Object.fromEntries(players().map((player) => [player.id, 0]));
  const played = Object.fromEntries(players().map((player) => [player.id, 0]));
  for (const game of games) {
    const ranked = teamResult(game, state.games?.[game.id] || {});
    for (const player of players()) {
      const info = ranked[player.teamId];
      if (!info) continue;
      let raw = 2;
      if (info.place) raw += PLACE[Math.min(info.place, 4) - 1] || 1;
      else raw += Math.max(0, info.points);
      const meta = cardMeta(player.id);
      if (meta.rarity === "ultra") raw *= 1.5;
      else if (meta.rarity === "s") raw *= 1.25;
      else if (player.id === "mahi") raw = raw * 1.2 + 3;
      else if (player.id === "thatha") raw *= 2;
      else if (meta.rarity === "wild") raw *= 1.15;
      totals[player.id] += raw;
      played[player.id] += 1;
    }
  }
  return { totals, played };
}

export function resolvedWinner(state, cup, spice) {
  if (state.award?.winner && teamById(state.award.winner)) return state.award.winner;
  if (!isLocked()) return null;
  const ordered = [...teams].sort((a, b) => (cup[b.id] - cup[a.id]) || (spice[b.id] - spice[a.id]) || a.name.localeCompare(b.name));
  if ((cup[ordered[0].id] || 0) <= 0) return null;
  const next = ordered[1];
  if (next && cup[ordered[0].id] === cup[next.id] && spice[ordered[0].id] === spice[next.id]) return null;
  return ordered[0].id;
}

export function spent(bettor) {
  const cards = (bettor?.squad || []).reduce((sum, id) => sum + cardMeta(id).price, 0);
  return cards + (Number(bettor?.stake) || 0);
}

export function scoreOf(bettor, fantasy, state, cup, spice) {
  let sum = 0;
  for (const id of bettor?.squad || []) sum += fantasy.totals[id] || 0;
  const winner = resolvedWinner(state, cup, spice);
  let paid = 0;
  let waiting = true;
  if (bettor?.house && bettor.stake && winner) {
    waiting = false;
    if (winner === bettor.house) paid = bettor.stake * 4;
  } else if (!bettor?.house || !bettor?.stake) waiting = false;
  return { points: Math.round(sum + paid), paid, waiting, winner };
}

export function cleanBettor(raw) {
  const name = String(raw?.name || "").replace(/\s+/g, " ").trim().slice(0, 24);
  if (!name) return null;
  const known = new Set(players().map((player) => player.id));
  const squad = [];
  for (const id of raw?.squad || []) {
    const key = String(id);
    if (!known.has(key) || squad.includes(key)) continue;
    squad.push(key);
    if (squad.length === SQUAD) break;
  }
  const house = teamById(raw?.house) ? raw.house : null;
  let stake = house ? Math.max(0, Math.min(3, Math.round(Number(raw?.stake) || 0))) : 0;
  const bettor = { name, squad, house, stake, at: String(raw?.at || "") };
  while (spent(bettor) > BANK && bettor.squad.length) bettor.squad.pop();
  if (spent(bettor) > BANK) bettor.stake = 0;
  if (!bettor.house) bettor.stake = 0;
  return bettor;
}

export function cleanLeague(league) {
  const bettors = {};
  for (const [email, raw] of Object.entries(league?.bettors || {})) {
    const key = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) continue;
    const bettor = cleanBettor(raw);
    if (bettor) bettors[key] = bettor;
  }
  return { bettors };
}

export function rollPack(owned = []) {
  const have = new Set(owned);
  const pool = players().map((player) => {
    const meta = cardMeta(player.id);
    const weight = meta.rarity === "ultra" ? 6
      : meta.rarity === "s" ? 10
        : meta.rarity === "rare" || meta.rarity === "elder" ? 12
          : meta.rarity === "wild" ? 16
            : 22;
    return { id: player.id, weight: have.has(player.id) ? 2 : weight };
  });
  let roll = Math.random() * pool.reduce((sum, row) => sum + row.weight, 0);
  for (const row of pool) {
    roll -= row.weight;
    if (roll <= 0) return row.id;
  }
  return pool[pool.length - 1].id;
}

export function standings(state, fantasy, cup, spice) {
  return Object.entries(state.league?.bettors || {}).map(([email, bettor]) => {
    const score = scoreOf(bettor, fantasy, state, cup, spice);
    return { email, ...bettor, score: score.points, paid: score.paid, waiting: score.waiting };
  }).sort((a, b) => b.score - a.score || String(a.at).localeCompare(String(b.at)) || a.name.localeCompare(b.name));
}

export function mvpOf(fantasy) {
  let bestPoints = 0;
  const rows = [];
  for (const player of players()) {
    const points = Math.round(fantasy.totals[player.id] || 0);
    if (points <= 0 || points < bestPoints) continue;
    const row = { ...player, points, played: fantasy.played[player.id] || 0 };
    if (points > bestPoints) {
      bestPoints = points;
      rows.length = 0;
    }
    rows.push(row);
  }
  return rows;
}
