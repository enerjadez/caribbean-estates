import { teams, games, players, teamById } from "./house.js?v=18";
import { rankEntries, resultForSaved } from "./score.js?v=4";

export const BANK = 10;
export const SQUAD = 5;
export const MAX_SQUAD = 6;
export const PACK_TRIES = 3;
export const LOCK_AT = "2026-12-26T10:00:00+02:00";

const CARD = {
  jaden: { rarity: "ultra", price: 4, copies: 2, mult: "×1.5 every game", line: "Sovereign of the scarlet dusk." },
  seshni: { rarity: "ultra", price: 4, copies: 2, mult: "×1.5 every game", line: "Sovereign of the mangrove flame." },
  lee: { rarity: "s", price: 3, copies: 4, mult: "×1.25 every game", line: "Commands the cobalt prow." },
  trivesh: { rarity: "s", price: 3, copies: 4, mult: "×1.25 every game", line: "Rides the cresting tide." },
  antan: { rarity: "s", price: 3, copies: 4, mult: "×1.25 every game", line: "Sounds the gilded conch." },
  mahi: { rarity: "rare", price: 2, copies: 4, mult: "×1.2 plus 3 every game", line: "Youngest on the coast. Extra on every game." },
  thatha: { rarity: "elder", price: 2, copies: 4, mult: "×2 every game", line: "A bet on him counts double." },
  ma: { rarity: "wild", price: 1, copies: 5, mult: "×1.15 · Wildcard +1 slot", line: "Keeps the house key. Lets your deck hold 6." },
  losh: { rarity: "wild", price: 1, copies: 5, mult: "×1.15 · Wildcard +1 slot", line: "Short course, sharp eye. Lets your deck hold 6." },
  mike: { rarity: "wild", price: 1, copies: 5, mult: "×1.15 · Wildcard +1 slot", line: "Holds the line. Lets your deck hold 6." },
  shireen: { rarity: "wild", price: 1, copies: 5, mult: "×1.15 · Wildcard +1 slot", line: "Reads the room early. Lets your deck hold 6." },
  vassi: { rarity: "wild", price: 1, copies: 5, mult: "×1.15 · Wildcard +1 slot", line: "Reads the play. Lets your deck hold 6." },
  angath: { rarity: "wild", price: 1, copies: 5, mult: "×1.15 · Wildcard +1 slot", line: "Sets the drum. Lets your deck hold 6." },
  premie: { rarity: "wild", price: 1, copies: 5, mult: "×1.15 · Wildcard +1 slot", line: "First to the veranda. Lets your deck hold 6." }
};

const RARITY_ORDER = { ultra: 5, s: 4, rare: 3, elder: 2, wild: 1, common: 0 };
const PLACE = [8, 5, 3, 1];
const PARTICIPANT_BONUS = 3;
const TEAM_WIN_SHARE = 1;

export function cardMeta(id) {
  const base = CARD[id] || { rarity: "common", price: 1, copies: 6, mult: "Standard points", line: "On the side." };
  return {
    ...base,
    art: id === "thatha" ? "assets/cards/thatha-elder-god.png" : `assets/champions/${id}.jpg?v=2`,
    gbuf: `assets/champions/gbuf/${id}.jpg?v=1`
  };
}

export function rarityRank(id) {
  return RARITY_ORDER[cardMeta(id).rarity] ?? 0;
}

export function hasWild(squad = []) {
  return squad.some((id) => cardMeta(id).rarity === "wild");
}

export function maxSquadFor(squad = []) {
  return hasWild(squad) ? MAX_SQUAD : SQUAD;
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
  const modern = resultForSaved(game, saved);
  if (Object.keys(modern).length) return modern;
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

function applyCardMultiplier(id, raw) {
  const meta = cardMeta(id);
  if (meta.rarity === "ultra") return raw * 1.5;
  if (meta.rarity === "s") return raw * 1.25;
  if (id === "mahi") return raw * 1.2 + 3;
  if (id === "thatha") return raw * 2;
  if (meta.rarity === "wild") return raw * 1.15;
  return raw;
}

function catalogFrom(state) {
  const extra = (state?.customGames || []).filter((game) => game?.id && game.name && !game.deleted);
  return extra.length ? [...games, ...extra] : games;
}

export function playerFantasy(state) {
  const totals = Object.fromEntries(players().map((player) => [player.id, 0]));
  const played = Object.fromEntries(players().map((player) => [player.id, 0]));
  for (const game of catalogFrom(state)) {
    const saved = state.games?.[game.id] || {};
    const ranked = teamResult(game, saved);
    const scoredTeams = Object.entries(ranked);
    if (!scoredTeams.length) continue;

    // Identify event winner(s) for the auto +1 winning-house bench share
    const winners = new Set();
    if (game.entry === "points") {
      const best = Math.max(0, ...scoredTeams.map(([, info]) => info.points || 0));
      if (best > 0) {
        for (const [tid, info] of scoredTeams) {
          if (info.points === best) winners.add(tid);
        }
      }
    } else {
      for (const [tid, info] of scoredTeams) {
        if (info.place === 1) winners.add(tid);
      }
    }

    const whoSet = Array.isArray(saved.who) ? new Set(saved.who.map(String)) : null;

    for (const team of teams) {
      const info = ranked[team.id];
      if (!info) continue;
      const picked = whoSet ? team.players.filter((p) => whoSet.has(p.id)) : [];
      const baseEvent = info.place
        ? (PLACE[Math.min(info.place, 4) - 1] || 1)
        : Math.max(0, info.points);

      if (picked.length > 0) {
        // Specific participant(s) were chosen for this team: participants get full event + play + spotlight bonus;
        // non-participating teammates auto-receive +1 flat if their house won the event.
        for (const player of team.players) {
          if (whoSet.has(player.id)) {
            const raw = 2 + baseEvent + PARTICIPANT_BONUS;
            totals[player.id] += applyCardMultiplier(player.id, raw);
            played[player.id] += 1;
          } else if (winners.has(team.id)) {
            totals[player.id] += TEAM_WIN_SHARE;
          }
        }
      } else {
        // Whole-team event: everyone on the team played together.
        for (const player of team.players) {
          const raw = 2 + baseEvent;
          totals[player.id] += applyCardMultiplier(player.id, raw);
          played[player.id] += 1;
        }
      }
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

export function squadCost(squad = []) {
  return squad.reduce((sum, id) => sum + cardMeta(id).price, 0);
}

export function spent(bettor) {
  // House stake (1–3) is separate from the 10-point squad bank.
  return squadCost(bettor?.squad || []);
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
    if (squad.length === MAX_SQUAD) break;
  }
  while (squad.length > maxSquadFor(squad)) squad.pop();
  const house = teamById(raw?.house) ? raw.house : null;
  const stake = house ? Math.max(0, Math.min(3, Math.round(Number(raw?.stake) || 0))) : 0;
  const bettor = { name, squad, house, stake, at: String(raw?.at || "") };
  while ((squadCost(bettor.squad) > BANK || bettor.squad.length > maxSquadFor(bettor.squad)) && bettor.squad.length) {
    bettor.squad.pop();
  }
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

function packWeight(id) {
  // Finite collector copy scarcity: 2 per Ultra, 4 per S/Rare/Elder, 5 per Wild, 6 per Common
  return cardMeta(id).copies;
}

export function rollPack(owned = []) {
  const have = new Set(owned);
  const pool = players().map((player) => ({
    id: player.id,
    weight: have.has(player.id) ? 1 : packWeight(player.id)
  }));
  let roll = Math.random() * pool.reduce((sum, row) => sum + row.weight, 0);
  for (const row of pool) {
    roll -= row.weight;
    if (roll <= 0) return row.id;
  }
  return pool[pool.length - 1].id;
}

export function orderFan(ids) {
  // Put the highest-rarity pull right in the center crown position of a 5- or 6-card fan
  const ranked = [...ids].sort((a, b) => (rarityRank(b) - rarityRank(a)) || (cardMeta(b).price - cardMeta(a).price));
  if (ranked.length === 5) return [ranked[3], ranked[1], ranked[0], ranked[2], ranked[4]];
  if (ranked.length === 6) return [ranked[4], ranked[2], ranked[0], ranked[1], ranked[3], ranked[5]];
  return ranked;
}

export function dealPack(avoidSigs = new Set()) {
  const all = players();
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const chosen = [];
    const used = new Set();
    let cost = 0;

    for (let slot = 0; slot < SQUAD; slot += 1) {
      const slotsAfter = SQUAD - 1 - slot;
      // Reserve 1 point minimum for each remaining card so every pack sums to <= BANK
      const maxPrice = (BANK - cost) - slotsAfter;
      const eligible = all.filter((p) => !used.has(p.id) && cardMeta(p.id).price <= maxPrice);
      const totalWeight = eligible.reduce((sum, p) => sum + packWeight(p.id), 0);
      let roll = Math.random() * totalWeight;
      let pick = eligible[eligible.length - 1];
      for (const candidate of eligible) {
        roll -= packWeight(candidate.id);
        if (roll <= 0) {
          pick = candidate;
          break;
        }
      }
      chosen.push(pick.id);
      used.add(pick.id);
      cost += cardMeta(pick.id).price;
    }

    const sig = [...chosen].sort().join(",");
    if (!avoidSigs.has(sig) || attempt === 39) {
      avoidSigs.add(sig);
      return orderFan(chosen);
    }
  }
  return orderFan(all.slice(0, SQUAD).map((p) => p.id));
}

export function dealThreePacks() {
  const seen = new Set();
  return [dealPack(seen), dealPack(seen), dealPack(seen)];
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
