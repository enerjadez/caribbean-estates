import { teams, games, players, teamById, gameById } from "./house.js?v=15";
import { rankEntries } from "./score.js?v=4";
import { playerFantasy, standings, mvpOf, cardMeta, squadCost } from "./league.js?v=10";
import { wallSpice } from "./gallery.js?v=12";

export const AWARD_DATE = "26 Dec 2026";
export const EDITION_TOTAL = 14;

export const AWARD_ART = {
  mvp: "assets/awards/collector-trophy-mvp.png",
  gambler: "assets/awards/collector-trophy-gambler.png"
};

export function awardArtSrc(award) {
  if (!award) return AWARD_ART.mvp;
  if (award.badge) return award.badge;
  if (award.id === "mvp") return AWARD_ART.mvp;
  if (award.id === "gambler") return AWARD_ART.gambler;
  const houseId = award.house?.id || "jamaica";
  return award.id === "cup"
    ? `assets/awards/${houseId}-winner.png`
    : `assets/awards/${houseId}-play.png`;
}

const imageCache = new Map();

export function loadArt(src) {
  if (!src) return Promise.resolve(null);
  if (!imageCache.has(src)) {
    imageCache.set(src, new Promise((resolve) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    }));
  }
  return imageCache.get(src);
}

export function cupTotalsOf(state) {
  const totals = Object.fromEntries(teams.map((team) => [team.id, 0]));
  for (const game of games) {
    const saved = state.games?.[game.id] || {};
    if (game.entry === "points") {
      for (const team of teams) {
        if (saved[team.id] === "" || saved[team.id] == null) continue;
        const points = Number(saved[team.id]);
        if (!Number.isNaN(points)) totals[team.id] += points;
      }
    } else {
      const ranked = rankEntries(teams.map((team) => ({ teamId: team.id, raw: saved[team.id] })), game.higher !== false);
      for (const [teamId, info] of Object.entries(ranked)) totals[teamId] += info.points;
    }
  }
  for (const team of teams) totals[team.id] += Number(state.spirit?.[team.id] || 0);
  for (const winner of Object.values(state.word?.winners || {})) {
    if (winner?.teamId && totals[winner.teamId] != null) totals[winner.teamId] += 4;
  }
  return totals;
}

export function spiceTotalsOf(state) {
  const totals = Object.fromEntries(teams.map((team) => [team.id, 0]));
  for (const byTeam of Object.values(state.pose || {})) {
    for (const [teamId, seconds] of Object.entries(byTeam || {})) {
      if (totals[teamId] == null) continue;
      totals[teamId] += Math.min(3, Math.floor(Number(seconds) / 10) || 0);
    }
  }
  return totals;
}

function gamePlayed(state, id) {
  const saved = state.games?.[id];
  if (!saved) return false;
  return teams.some((team) => saved[team.id] !== "" && saved[team.id] != null);
}

function orderedHouses(cup, spice) {
  return [...teams].sort((a, b) => (cup[b.id] - cup[a.id]) || (spice[b.id] - spice[a.id]) || a.name.localeCompare(b.name));
}

export function winnerHouseOf(state, cup, spice) {
  const finished = state.finished?.winnerHouse && teamById(state.finished.winnerHouse);
  if (finished) return finished.id;
  if (state.award?.winner && teamById(state.award.winner)) return state.award.winner;
  const ordered = orderedHouses(cup, spice);
  if ((cup[ordered[0].id] || 0) <= 0) return ordered[0].id;
  return ordered[0].id;
}

function pickTop(rows, scoreKey = "score") {
  const ranked = [...rows].sort((a, b) => (b[scoreKey] - a[scoreKey]) || String(a.name || "").localeCompare(String(b.name || "")));
  return ranked[0] || null;
}

function playerById(id) {
  return players().find((player) => player.id === id) || null;
}

function categoryScores(state, group) {
  const totals = Object.fromEntries(players().map((player) => [player.id, 0]));
  for (const game of games) {
    if (game.group !== group) continue;
    const saved = state.games?.[game.id] || {};
    const ranked = game.entry === "points"
      ? Object.fromEntries(teams.map((team) => {
        const raw = saved[team.id];
        if (raw === "" || raw == null || Number.isNaN(Number(raw))) return [team.id, null];
        return [team.id, { points: Number(raw) }];
      }).filter(([, info]) => info))
      : rankEntries(teams.map((team) => ({ teamId: team.id, raw: saved[team.id] })), game.higher !== false);
    const whoSet = Array.isArray(saved.who) ? new Set(saved.who.map(String)) : null;
    for (const team of teams) {
      const info = ranked[team.id];
      if (!info) continue;
      const pts = Number(info.points) || 0;
      const roster = whoSet ? team.players.filter((player) => whoSet.has(player.id)) : team.players;
      const share = roster.length ? pts / roster.length : 0;
      for (const player of roster) totals[player.id] += share;
    }
  }
  return totals;
}

function voteTally(state) {
  const gamesCount = new Map();
  const playerVotes = Object.fromEntries(players().map((player) => [player.id, 0]));
  let total = 0;
  for (const day of Object.values(state.votes || {})) {
    for (const [playerId, raw] of Object.entries(day || {})) {
      const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
      for (const id of list) {
        if (!gameById(id)) continue;
        total += 1;
        gamesCount.set(id, (gamesCount.get(id) || 0) + 1);
        if (playerVotes[playerId] != null) playerVotes[playerId] += 1;
      }
    }
  }
  const topGame = [...gamesCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return { total, topGame: topGame ? { id: topGame[0], name: gameById(topGame[0]).name, count: topGame[1] } : null, playerVotes };
}

function photoCounts(state) {
  const byPlayer = Object.fromEntries(players().map((player) => [player.id, 0]));
  const byName = {};
  for (const shot of state.gallery || []) {
    if (shot.playerId && byPlayer[shot.playerId] != null) byPlayer[shot.playerId] += 1;
    else if (shot.name) byName[shot.name] = (byName[shot.name] || 0) + 1;
  }
  return { byPlayer, byName, total: (state.gallery || []).length };
}

function serialFor(id, index) {
  const n = String((index % EDITION_TOTAL) + 1).padStart(3, "0");
  return `#${n}/${String(EDITION_TOTAL).padStart(3, "0")}`;
}

function houseOf(player) {
  return teamById(player?.teamId) || teams[0];
}

function awardCard(partial, index) {
  const house = partial.house || houseOf(partial.player) || teams[0];
  return {
    id: partial.id,
    title: partial.title,
    kicker: partial.kicker,
    blurb: partial.blurb,
    name: partial.name,
    detail: partial.detail,
    house,
    player: partial.player || null,
    players: partial.players || (partial.player ? [partial.player] : []),
    score: partial.score ?? null,
    serial: serialFor(partial.id, index),
    portrait: partial.player
      ? (partial.player.id === "thatha" ? "assets/cards/thatha-elder-god.png" : `assets/champions/${partial.player.id}.jpg?v=2`)
      : house.crest,
    crest: house.crest,
    badge: partial.id === "mvp"
      ? AWARD_ART.mvp
      : partial.id === "gambler"
        ? AWARD_ART.gambler
        : `assets/awards/${house.id}-${partial.id === "cup" ? "winner" : "play"}.png`
  };
}

export function recapStats(state, cup, spice) {
  const fantasy = playerFantasy(state);
  const votes = voteTally(state);
  const photos = photoCounts(state);
  const gamesPlayed = games.filter((game) => gamePlayed(state, game.id)).length;
  const points = teams.reduce((sum, team) => sum + (cup[team.id] || 0), 0);
  const fantasyPoints = players().reduce((sum, player) => sum + Math.round(fantasy.totals[player.id] || 0), 0);
  return {
    gamesPlayed,
    gamesTotal: games.length,
    points: Math.round(points * 10) / 10,
    fantasyPoints,
    votes: votes.total,
    photos: photos.total,
    spice: teams.reduce((sum, team) => sum + (spice[team.id] || 0), 0)
  };
}

export function computeAwards(state, cup, spice) {
  const fantasy = playerFantasy(state);
  const winnerId = winnerHouseOf(state, cup, spice);
  const winner = teamById(winnerId) || teams[0];
  const mvpRows = mvpOf(fantasy);
  const field = players()
    .map((player) => ({ ...player, points: Math.round(fantasy.totals[player.id] || 0), played: fantasy.played[player.id] || 0 }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  const mvp = mvpRows[0] || field[0];
  const top3 = field.slice(0, 3);
  const board = standings(state, fantasy, cup, spice);
  const gambler = board[0] || null;
  const votes = voteTally(state);
  const photos = photoCounts(state);
  const spiceWall = wallSpice(state);

  const yard = categoryScores(state, "Yard");
  const mind = categoryScores(state, "Mind");
  const talk = categoryScores(state, "Talk");
  const lead = categoryScores(state, "Lead");
  const person = categoryScores(state, "Person");
  const leadPerson = Object.fromEntries(players().map((player) => [player.id, (lead[player.id] || 0) + (person[player.id] || 0)]));

  const byCat = (map, fallback) => {
    const rows = players().map((player) => ({ ...player, score: map[player.id] || 0 }));
    const top = pickTop(rows);
    if (top && top.score > 0) return top;
    return fallback;
  };

  const yardKing = byCat(yard, mvp);
  const mindKing = byCat(mind, mvp);
  const talkKing = byCat(talk, mvp);
  const leadKing = byCat(leadPerson, mvp);

  const oracle = board.find((row) => row.house === winnerId && row.stake) || board.find((row) => row.house === winnerId) || gambler;
  const iron = pickTop(field, "played") || mvp;
  const elderSquad = board.find((row) => (row.squad || []).includes("thatha")) || board.find((row) => (row.squad || []).some((id) => ["ma", "losh", "thatha"].includes(id))) || gambler;
  const paparazziRows = players().map((player) => ({
    ...player,
    score: photos.byPlayer[player.id] || photos.byName[player.name] || 0
  }));
  let paparazzi = pickTop(paparazziRows);
  if (!paparazzi || paparazzi.score <= 0) {
    const spiceHouse = [...teams].sort((a, b) => ((spice[b.id] || 0) + (spiceWall[b.id] || 0)) - ((spice[a.id] || 0) + (spiceWall[a.id] || 0)))[0];
    paparazzi = { ...spiceHouse.players[0], teamId: spiceHouse.id, teamName: spiceHouse.name, score: (spice[spiceHouse.id] || 0) + (spiceWall[spiceHouse.id] || 0) };
  }
  const valueRows = players().map((player) => {
    const cost = Math.max(1, cardMeta(player.id).price);
    const points = Math.round(fantasy.totals[player.id] || 0);
    return { ...player, score: points / cost, points, cost };
  });
  const darkHorse = pickTop(valueRows) || mvp;
  const spiritHouse = [...teams].sort((a, b) => (Number(state.spirit?.[b.id] || 0) - Number(state.spirit?.[a.id] || 0)) || a.name.localeCompare(b.name))[0];
  const heart = spiritHouse.players[0];
  const people = votes.topGame
    ? (players().find((player) => (votes.playerVotes[player.id] || 0) > 0) || mvp)
    : mvp;

  const cards = [
    awardCard({
      id: "cup",
      title: "Cup Champions",
      kicker: "The house that took the cup",
      blurb: `${winner.name} lifts Caribbean Estates 2026.`,
      name: winner.name,
      detail: `${formatScore(cup[winner.id])} cup · ${formatScore(spice[winner.id])} spice`,
      house: winner,
      player: winner.players[0],
      players: winner.players.map((player) => ({ ...player, teamId: winner.id, teamName: winner.name })),
      score: cup[winner.id]
    }, 0),
    awardCard({
      id: "mvp",
      title: "Tournament MVP",
      kicker: "Highest individual fantasy score",
      blurb: `${mvp.name} lit up the field.`,
      name: mvp.name,
      detail: `${mvp.teamName} · ${mvp.points} fantasy`,
      player: mvp,
      score: mvp.points
    }, 1),
    awardCard({
      id: "gambler",
      title: "The Gambler",
      kicker: "Best betting squad",
      blurb: gambler ? `${gambler.name} read the weekend.` : "The table is waiting for a side.",
      name: gambler?.name || "The table",
      detail: gambler ? `${gambler.score} on the board${gambler.paid ? ` · stake paid ${gambler.paid}` : ""}` : "Lock a squad to claim this.",
      player: gambler?.squad?.[0] ? playerById(gambler.squad[0]) : mvp,
      players: (gambler?.squad || []).map(playerById).filter(Boolean),
      house: gambler?.house ? teamById(gambler.house) : houseOf(mvp),
      score: gambler?.score || 0
    }, 2),
    awardCard({
      id: "oracle",
      title: "House Oracle",
      kicker: "Backed the winning house",
      blurb: oracle ? `${oracle.name} staked ${teamById(oracle.house)?.name || "a house"}.` : "A house stake still waits.",
      name: oracle?.name || winner.name,
      detail: oracle?.stake ? `Stake ${oracle.stake} · paid ${oracle.paid || 0}` : "Faith in the cup.",
      player: oracle?.squad?.[0] ? playerById(oracle.squad[0]) : winner.players[0],
      house: oracle?.house ? teamById(oracle.house) : winner,
      score: oracle?.paid || 0
    }, 3),
    awardCard({
      id: "yard",
      title: "Yard Legend",
      kicker: "Top Yard category scorer",
      blurb: `${yardKing.name} owned the grass.`,
      name: yardKing.name,
      detail: `${yardKing.teamName} · Yard`,
      player: yardKing,
      score: yardKing.score || yardKing.points
    }, 4),
    awardCard({
      id: "mind",
      title: "Mind Master",
      kicker: "Top Mind category scorer",
      blurb: `${mindKing.name} kept the quiet games.`,
      name: mindKing.name,
      detail: `${mindKing.teamName} · Mind`,
      player: mindKing,
      score: mindKing.score || mindKing.points
    }, 5),
    awardCard({
      id: "talk",
      title: "Mic Drop",
      kicker: "Top Talk category scorer",
      blurb: `${talkKing.name} held the room.`,
      name: talkKing.name,
      detail: `${talkKing.teamName} · Talk`,
      player: talkKing,
      score: talkKing.score || talkKing.points
    }, 6),
    awardCard({
      id: "lead",
      title: "Born Leader",
      kicker: "Top Lead and Person scorer",
      blurb: `${leadKing.name} carried the house.`,
      name: leadKing.name,
      detail: `${leadKing.teamName} · Lead & Person`,
      player: leadKing,
      score: leadKing.score || leadKing.points
    }, 7),
    awardCard({
      id: "people",
      title: "People's Choice",
      kicker: "Most voted game of the day",
      blurb: votes.topGame ? `${votes.topGame.name} took ${votes.topGame.count} votes.` : "Votes will name the favourite.",
      name: votes.topGame?.name || people.name,
      detail: votes.topGame ? `${votes.topGame.count} votes` : "The ballot is still open.",
      player: people,
      house: houseOf(people),
      score: votes.topGame?.count || 0
    }, 8),
    awardCard({
      id: "iron",
      title: "Iron Champion",
      kicker: "Most games participated in",
      blurb: `${iron.name} never left the field.`,
      name: iron.name,
      detail: `${iron.played || 0} games · ${iron.teamName}`,
      player: iron,
      score: iron.played || 0
    }, 9),
    awardCard({
      id: "elder",
      title: "Elder's Blessing",
      kicker: "Best squad featuring elder power",
      blurb: elderSquad ? `${elderSquad.name} kept Thatha in the deck.` : "An elder card still waits on the table.",
      name: elderSquad?.name || "Thatha",
      detail: elderSquad ? `${elderSquad.score} on the board` : "Bahamas · Elder",
      player: playerById("thatha"),
      house: teamById("bahamas"),
      players: (elderSquad?.squad || ["thatha"]).map(playerById).filter(Boolean),
      score: elderSquad?.score || 0
    }, 10),
    awardCard({
      id: "paparazzi",
      title: photos.total ? "Wall Paparazzi" : "Spice Monarch",
      kicker: photos.total ? "Top Photo Wall" : "Top spice points",
      blurb: `${paparazzi.name} caught the weekend.`,
      name: paparazzi.name,
      detail: photos.total ? `${paparazzi.score} photos` : `${paparazzi.score} spice`,
      player: paparazzi,
      score: paparazzi.score
    }, 11),
    awardCard({
      id: "horse",
      title: "Dark Horse",
      kicker: "Highest points per cost coin",
      blurb: `${darkHorse.name} paid off the bank.`,
      name: darkHorse.name,
      detail: `${(darkHorse.score || 0).toFixed(1)} pts / coin · ${darkHorse.teamName}`,
      player: darkHorse,
      score: darkHorse.score
    }, 12),
    awardCard({
      id: "heart",
      title: "Heart of the Island",
      kicker: "Good-sport spirit award",
      blurb: `${spiritHouse.name} kept the weekend kind.`,
      name: Number(state.spirit?.[spiritHouse.id] || 0) ? spiritHouse.name : heart.name,
      detail: `${Number(state.spirit?.[spiritHouse.id] || 0)} spirit · ${spiritHouse.name}`,
      player: { ...heart, teamId: spiritHouse.id, teamName: spiritHouse.name },
      house: spiritHouse,
      score: Number(state.spirit?.[spiritHouse.id] || 0)
    }, 13)
  ];

  return {
    winner,
    winnerId,
    mvp,
    top3,
    gambler,
    board,
    fantasy,
    votes,
    photos,
    cards,
    categories: [
      { id: "Yard", title: "Yard", player: yardKing },
      { id: "Talk", title: "Talk", player: talkKing },
      { id: "Mind", title: "Mind", player: mindKing },
      { id: "Lead", title: "Lead", player: byCat(lead, leadKing) },
      { id: "Person", title: "Person", player: byCat(person, leadKing) }
    ]
  };
}

function formatScore(value) {
  const n = Number(value) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function cover(ctx, img, x, y, w, h) {
  if (!img) return;
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function contain(ctx, img, x, y, w, h) {
  if (!img) return;
  const scale = Math.min(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

async function readyFonts() {
  try {
    await document.fonts?.ready;
  } catch { /* canvas falls back to the loaded families */ }
}

function fitFont(ctx, text, maxWidth, start, min, family) {
  let size = start;
  ctx.font = family.replace("{size}", String(size));
  while (size > min && ctx.measureText(String(text || "")).width > maxWidth) {
    size -= 1;
    ctx.font = family.replace("{size}", String(size));
  }
  return size;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function hairlineFrame(ctx, x, y, w, h, r) {
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = "rgba(226, 180, 58, 0.42)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function paintBackdrop(ctx, w, h, houseColor) {
  ctx.fillStyle = "#05080a";
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.34, 12, w * 0.5, h * 0.38, w * 0.62);
  glow.addColorStop(0, `${houseColor}33`);
  glow.addColorStop(1, "rgba(5, 8, 10, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
}

export async function renderCollectorCard(award, options = {}) {
  const w = options.width || 1080;
  const h = options.height || 1440;
  await readyFonts();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const house = award.house || teams[0];
  const art = await loadArt(awardArtSrc(award));
  paintBackdrop(ctx, w, h, house.colour);
  hairlineFrame(ctx, 28, 28, w - 56, h - 56, 28);

  const pad = Math.round(w * 0.08);
  const stage = w - pad * 2;
  const stageY = Math.round(h * 0.07);
  ctx.fillStyle = "#030506";
  roundRect(ctx, pad, stageY, stage, stage, 18);
  ctx.fill();
  if (art) {
    ctx.save();
    roundRect(ctx, pad, stageY, stage, stage, 18);
    ctx.clip();
    contain(ctx, art, pad, stageY, stage, stage);
    ctx.restore();
  }
  hairlineFrame(ctx, pad, stageY, stage, stage, 18);

  const plaqueY = stageY + stage + Math.round(h * 0.055);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e2b43a";
  const kicker = String(award.kicker || "Caribbean Estates 2026").toUpperCase();
  const kickerSize = fitFont(ctx, kicker, w - pad * 2, Math.round(w * 0.024), 14, "600 {size}px Outfit, sans-serif");
  ctx.font = `600 ${kickerSize}px Outfit, sans-serif`;
  ctx.fillText(kicker, w / 2, plaqueY);

  ctx.fillStyle = "#f7f1df";
  const titleSize = fitFont(ctx, award.title, w - pad * 2, Math.round(w * 0.058), 28, "650 {size}px Fraunces, Georgia, serif");
  ctx.font = `650 ${titleSize}px Fraunces, Georgia, serif`;
  ctx.fillText(award.title, w / 2, plaqueY + Math.round(h * 0.048));

  ctx.fillStyle = "#e9f6ee";
  const nameSize = fitFont(ctx, award.name, w - pad * 2, Math.round(w * 0.034), 20, "600 {size}px Outfit, sans-serif");
  ctx.font = `600 ${nameSize}px Outfit, sans-serif`;
  ctx.fillText(award.name, w / 2, plaqueY + Math.round(h * 0.086));

  ctx.fillStyle = "#9db5a8";
  ctx.font = `500 ${Math.round(w * 0.022)}px Outfit, sans-serif`;
  const meta = `${house.name}   ·   ${award.serial}   ·   ${AWARD_DATE}`;
  ctx.fillText(meta, w / 2, plaqueY + Math.round(h * 0.118));
  return canvas;
}

export async function renderWinnerPoster(recap, cup, spice) {
  const w = 1400;
  const h = 2000;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const house = recap.winner;
  const [crest, poster, badge] = await Promise.all([
    loadArt(house.crest),
    loadArt(`assets/videos/${house.id}-champions-poster.jpg`),
    loadArt(`assets/awards/${house.id}-winner.png`)
  ]);
  await readyFonts();
  paintBackdrop(ctx, w, h, house.colour);
  if (poster) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    cover(ctx, poster, 0, 0, w, h);
    ctx.restore();
  }
  hairlineFrame(ctx, 36, 36, w - 72, h - 72, 32);

  ctx.textAlign = "center";
  ctx.fillStyle = "#e2b43a";
  ctx.font = "600 32px Outfit, sans-serif";
  ctx.fillText("CARIBBEAN ESTATES  ·  PORT EDWARD", w / 2, 140);
  ctx.fillStyle = "#f7f1df";
  ctx.font = "650 92px Fraunces, Georgia, serif";
  ctx.fillText("WE ARE THE CHAMPIONS", w / 2, 240);
  ctx.fillStyle = house.colour;
  ctx.font = "650 120px Fraunces, Georgia, serif";
  ctx.fillText(house.name.toUpperCase(), w / 2, 370);

  if (crest) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, 620, 180, 0, Math.PI * 2);
    ctx.clip();
    cover(ctx, crest, w / 2 - 180, 440, 360, 360);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(w / 2, 620, 188, 0, Math.PI * 2);
    ctx.strokeStyle = "#f3d98a";
    ctx.lineWidth = 10;
    ctx.stroke();
  }

  ctx.fillStyle = "#e9f6ee";
  ctx.font = "600 40px Outfit, sans-serif";
  ctx.fillText(`${formatScore(cup[house.id])} cup   ·   ${formatScore(spice[house.id])} spice`, w / 2, 880);

  const portraits = await Promise.all(house.players.map((player) => loadArt(player.id === "thatha" ? "assets/cards/thatha-elder-god.png" : `assets/champions/${player.id}.jpg?v=2`)));
  const slot = 180;
  const gap = 28;
  const total = house.players.length * slot + (house.players.length - 1) * gap;
  let x = (w - total) / 2;
  house.players.forEach((player, index) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + slot / 2, 1080, slot / 2, 0, Math.PI * 2);
    ctx.clip();
    if (portraits[index]) cover(ctx, portraits[index], x, 1080 - slot / 2, slot, slot);
    else {
      ctx.fillStyle = house.colour;
      ctx.fillRect(x, 1080 - slot / 2, slot, slot);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x + slot / 2, 1080, slot / 2 + 4, 0, Math.PI * 2);
    ctx.strokeStyle = "#f3d98a";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = "#f7f1df";
    ctx.font = "600 26px Outfit, sans-serif";
    ctx.fillText(player.name, x + slot / 2, 1200);
    x += slot + gap;
  });

  if (badge) {
    ctx.save();
    contain(ctx, badge, w / 2 - 170, 1268, 340, 340);
    ctx.restore();
  }

  ctx.fillStyle = "#e2b43a";
  ctx.font = "650 48px Fraunces, Georgia, serif";
  ctx.fillText("Cup Winners 2026", w / 2, 1680);
  ctx.fillStyle = "#cfe3d6";
  ctx.font = "500 32px Outfit, sans-serif";
  ctx.fillText(AWARD_DATE, w / 2, 1740);
  ctx.fillStyle = "#e2b43a";
  ctx.font = "700 28px Outfit, sans-serif";
  ctx.fillText("#001/004  ·  CHAMPIONSHIP EDITION", w / 2, 1820);
  return canvas;
}

export function downloadCanvas(canvas, filename) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve(true);
    }, "image/png");
  });
}

export function downloadButtonHtml(label = "Save collector PNG") {
  return `<button type="button" class="keepsake-dl" aria-label="${label}" title="${label}">
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 4v11"/>
      <path d="M7 11l5 5 5-5"/>
      <path d="M5 19h14"/>
    </svg>
  </button>`;
}

export function awardFileName(award) {
  const serial = String(award?.serial || "").replace("#", "").replace("/", "-");
  return `${award?.title || "Award"} ${award?.name || ""} ${serial}`.replace(/\s+/g, " ").trim() + ".png";
}

export function squadCostOf(squad) {
  return squadCost(squad || []);
}
