const PLACE_POINTS = [4, 3, 2, 1];
const HOUSES = ["jamaica", "barbados", "trinidad", "bahamas"];

export function rankEntries(entries, higher) {
  const filled = entries.filter((entry) => entry.raw !== "" && entry.raw != null && !Number.isNaN(Number(entry.raw)));
  const sorted = [...filled].sort((a, b) => (higher ? Number(b.raw) - Number(a.raw) : Number(a.raw) - Number(b.raw)));
  const ranked = {};
  let index = 0;
  while (index < sorted.length) {
    let end = index;
    while (end + 1 < sorted.length && Number(sorted[end + 1].raw) === Number(sorted[index].raw)) end += 1;
    const slice = PLACE_POINTS.slice(index, end + 1);
    const share = slice.reduce((sum, points) => sum + points, 0) / slice.length;
    for (let cursor = index; cursor <= end; cursor += 1) {
      ranked[sorted[cursor].teamId] = { points: share, place: index + 1, tied: end > index };
    }
    index = end + 1;
  }
  return ranked;
}

export function formatPoints(value) {
  if (value == null || Number.isNaN(value)) return "0";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function num(value) {
  if (value === "" || value == null) return null;
  const next = Number(value);
  return Number.isNaN(next) ? null : next;
}

function pointsMapOf(scoring) {
  const raw = scoring?.pointsMap;
  if (Array.isArray(raw) && raw.length) {
    return raw.map((value) => Number(value) || 0);
  }
  if (raw && typeof raw === "object") {
    return [1, 2, 3, 4].map((place) => Number(raw[place] ?? raw[String(place)]) || 0);
  }
  return [...PLACE_POINTS];
}

function placePoints(map, place) {
  if (!place || place < 1) return 0;
  return map[Math.min(place, map.length) - 1] ?? 0;
}

export function scoringOf(game) {
  const given = game?.scoring && typeof game.scoring === "object" ? game.scoring : null;
  if (given?.mode) {
    return {
      mode: given.mode,
      label: given.label || game.unit || "Score",
      hint: given.hint || "",
      unit: given.unit || game.unit || "Score",
      higher: given.higher != null ? given.higher !== false : game?.higher !== false,
      award: given.award === "direct" ? "direct" : "rank",
      pointsMap: pointsMapOf(given),
      styleBonus: Number(given.styleBonus) || 1,
      max: given.max == null ? null : Number(given.max)
    };
  }
  if (game?.entry === "points") {
    return {
      mode: "points",
      label: game.unit || "Cup points",
      hint: "Type the cup points for each house.",
      unit: game.unit || "Cup points",
      higher: true,
      award: "direct",
      pointsMap: [...PLACE_POINTS],
      styleBonus: 1,
      max: null
    };
  }
  const unit = String(game?.unit || "");
  const timed = /second/i.test(unit);
  const judged = /judge/i.test(unit);
  return {
    mode: timed ? "timed" : judged ? "elder_judge" : "points",
    label: unit || "Score",
    hint: timed
      ? (game?.higher === false ? "Lowest time wins." : "Highest time wins.")
      : judged
        ? "Elders score each house from 1 to 10."
        : (game?.higher === false ? "Lowest number wins." : "Highest number wins."),
    unit: unit || "Score",
    higher: game?.higher !== false,
    award: "rank",
    pointsMap: [...PLACE_POINTS],
    styleBonus: 1,
    max: judged ? 10 : null
  };
}

function rankAward(values, higher, map) {
  const ranked = rankEntries(
    HOUSES.map((teamId) => ({ teamId, raw: values[teamId] })),
    higher
  );
  const awarded = {};
  const places = {};
  for (const teamId of HOUSES) {
    const info = ranked[teamId];
    if (!info) continue;
    awarded[teamId] = info.tied
      ? info.points
      : placePoints(map, info.place);
    places[teamId] = info.place;
  }
  return { awarded, places, ranked };
}

function houseName(teams, id) {
  return teams.find((team) => team.id === id)?.name || id;
}

export function awardFromDraft(game, draft = {}, teams = []) {
  const scoring = scoringOf(game);
  const map = scoring.pointsMap;
  const awarded = Object.fromEntries(HOUSES.map((id) => [id, 0]));
  const raw = {};
  let breakdown = "";
  let ready = false;

  if (scoring.mode === "placement") {
    const picks = [1, 2, 3, 4].map((place) => draft.places?.[place] || draft.places?.[String(place)] || "");
    const used = picks.filter(Boolean);
    ready = used.length > 0 && new Set(used).size === used.length;
    picks.forEach((teamId, index) => {
      if (!teamId || !HOUSES.includes(teamId)) return;
      awarded[teamId] = placePoints(map, index + 1);
      raw[teamId] = placePoints(map, index + 1);
    });
    breakdown = picks.map((teamId, index) => (
      teamId ? `${index + 1}. ${houseName(teams, teamId)} (${formatPoints(placePoints(map, index + 1))})` : null
    )).filter(Boolean).join(" · ");
  } else if (scoring.mode === "elimination") {
    const winner = HOUSES.includes(draft.winner) ? draft.winner : "";
    const runner = HOUSES.includes(draft.runnerUp) && draft.runnerUp !== winner ? draft.runnerUp : "";
    const style = !!draft.styleBonus;
    ready = !!winner;
    if (winner) {
      awarded[winner] = placePoints(map, 1) + (style ? scoring.styleBonus : 0);
      raw[winner] = awarded[winner];
    }
    if (runner) {
      awarded[runner] = placePoints(map, 2);
      raw[runner] = awarded[runner];
    }
    const bits = [];
    if (winner) bits.push(`${houseName(teams, winner)} wins ${formatPoints(awarded[winner])}`);
    if (runner) bits.push(`${houseName(teams, runner)} runner-up ${formatPoints(awarded[runner])}`);
    if (style && winner) bits.push(`Elder style +${scoring.styleBonus}`);
    breakdown = bits.join(" · ");
  } else if (scoring.mode === "elder_judge") {
    const ratings = {};
    for (const teamId of HOUSES) {
      const value = num(draft.ratings?.[teamId] ?? draft[teamId]);
      if (value == null) continue;
      ratings[teamId] = Math.max(1, Math.min(scoring.max || 10, Math.round(value)));
      raw[teamId] = ratings[teamId];
    }
    ready = Object.keys(ratings).length > 0;
    if (scoring.award === "direct") {
      for (const [teamId, value] of Object.entries(ratings)) awarded[teamId] = value;
      breakdown = HOUSES.filter((id) => ratings[id] != null).map((id) => `${houseName(teams, id)} ${ratings[id]}`).join(" · ");
    } else {
      const ranked = rankAward(ratings, true, map);
      Object.assign(awarded, ranked.awarded);
      breakdown = HOUSES.filter((id) => ratings[id] != null)
        .sort((a, b) => (ranked.places[a] || 9) - (ranked.places[b] || 9))
        .map((id) => `${houseName(teams, id)} ${ratings[id]} → ${formatPoints(awarded[id])}`)
        .join(" · ");
    }
  } else if (scoring.mode === "timed") {
    const times = {};
    for (const teamId of HOUSES) {
      const value = num(draft.times?.[teamId] ?? draft[teamId]);
      if (value == null) continue;
      times[teamId] = value;
      raw[teamId] = value;
    }
    ready = Object.keys(times).length > 0;
    const ranked = rankAward(times, scoring.higher, map);
    Object.assign(awarded, ranked.awarded);
    breakdown = HOUSES.filter((id) => times[id] != null)
      .sort((a, b) => (ranked.places[a] || 9) - (ranked.places[b] || 9))
      .map((id) => `${houseName(teams, id)} ${formatPoints(times[id])}${scoring.unit ? ` ${scoring.unit}` : "s"} → ${formatPoints(awarded[id])}`)
      .join(" · ");
  } else {
    const tallies = {};
    for (const teamId of HOUSES) {
      const value = num(draft.tallies?.[teamId] ?? draft[teamId]);
      if (value == null) continue;
      tallies[teamId] = value;
      raw[teamId] = value;
    }
    ready = Object.keys(tallies).length > 0;
    if (scoring.award === "direct") {
      for (const [teamId, value] of Object.entries(tallies)) awarded[teamId] = value;
      breakdown = HOUSES.filter((id) => tallies[id] != null)
        .map((id) => `${houseName(teams, id)} ${formatPoints(tallies[id])} ${scoring.unit}`)
        .join(" · ");
    } else {
      const ranked = rankAward(tallies, scoring.higher, map);
      Object.assign(awarded, ranked.awarded);
      breakdown = HOUSES.filter((id) => tallies[id] != null)
        .sort((a, b) => (ranked.places[a] || 9) - (ranked.places[b] || 9))
        .map((id) => `${houseName(teams, id)} ${formatPoints(tallies[id])} ${scoring.unit} → ${formatPoints(awarded[id])}`)
        .join(" · ");
    }
  }

  return { ready, awarded, raw, breakdown, mode: scoring.mode, scoring };
}

export function packScore(game, draft = {}, teams = []) {
  const result = awardFromDraft(game, draft, teams);
  if (!result.ready) return null;
  const scoring = result.scoring;
  const next = {
    mode: scoring.mode,
    awarded: { ...result.awarded },
    breakdown: result.breakdown,
    log: {
      name: game.name,
      mode: scoring.mode,
      breakdown: result.breakdown,
      awarded: { ...result.awarded },
      at: Date.now()
    }
  };
  for (const teamId of HOUSES) {
    if (result.raw[teamId] != null) next[teamId] = result.raw[teamId];
    else if (scoring.mode === "placement" || scoring.mode === "elimination") next[teamId] = result.awarded[teamId] || 0;
  }
  if (scoring.mode === "placement") next.places = { ...(draft.places || {}) };
  if (scoring.mode === "points") next.tallies = { ...(draft.tallies || {}) };
  if (scoring.mode === "timed") next.times = { ...(draft.times || {}) };
  if (scoring.mode === "elder_judge") next.ratings = { ...(draft.ratings || {}) };
  if (scoring.mode === "elimination") {
    next.winner = draft.winner || "";
    next.runnerUp = draft.runnerUp || "";
    next.styleBonus = !!draft.styleBonus;
  }
  if (Array.isArray(draft.who) && draft.who.length) next.who = [...new Set(draft.who)];
  return next;
}

export function draftFromSaved(game, saved = {}) {
  const scoring = scoringOf(game);
  const draft = {
    who: Array.isArray(saved.who) ? [...saved.who] : [],
    places: { ...(saved.places || {}) },
    tallies: { ...(saved.tallies || {}) },
    times: { ...(saved.times || {}) },
    ratings: { ...(saved.ratings || {}) },
    winner: saved.winner || "",
    runnerUp: saved.runnerUp || "",
    styleBonus: !!saved.styleBonus
  };
  for (const teamId of HOUSES) {
    if (saved[teamId] === "" || saved[teamId] == null) continue;
    if (scoring.mode === "points" && draft.tallies[teamId] == null) draft.tallies[teamId] = saved[teamId];
    if (scoring.mode === "timed" && draft.times[teamId] == null) draft.times[teamId] = saved[teamId];
    if (scoring.mode === "elder_judge" && draft.ratings[teamId] == null) draft.ratings[teamId] = saved[teamId];
    draft[teamId] = saved[teamId];
  }
  if (scoring.mode === "placement" && !Object.values(draft.places).some(Boolean) && saved.awarded) {
    const ordered = HOUSES
      .filter((id) => saved.awarded[id] != null)
      .sort((a, b) => (saved.awarded[b] || 0) - (saved.awarded[a] || 0));
    ordered.forEach((id, index) => {
      draft.places[index + 1] = id;
    });
  }
  return draft;
}

export function cupPointsForSaved(game, saved = {}) {
  const awarded = saved?.awarded;
  if (awarded && typeof awarded === "object") {
    const out = {};
    let any = false;
    for (const teamId of HOUSES) {
      const value = num(awarded[teamId]);
      if (value == null) continue;
      out[teamId] = value;
      any = true;
    }
    if (any) return out;
  }
  if (saved?.mode) {
    const packed = awardFromDraft(game, draftFromSaved(game, saved));
    if (packed.ready) return packed.awarded;
  }
  if (game?.entry === "points") {
    const out = {};
    for (const teamId of HOUSES) {
      const value = num(saved?.[teamId]);
      if (value == null) continue;
      out[teamId] = value;
    }
    return out;
  }
  const ranked = rankEntries(
    HOUSES.map((teamId) => ({ teamId, raw: saved?.[teamId] })),
    game?.higher !== false
  );
  return Object.fromEntries(Object.entries(ranked).map(([teamId, info]) => [teamId, info.points]));
}

export function resultForSaved(game, saved = {}) {
  const points = cupPointsForSaved(game, saved);
  const filled = HOUSES.filter((id) => points[id] != null);
  if (!filled.length) return {};
  const ranked = rankEntries(
    filled.map((teamId) => ({ teamId, raw: points[teamId] })),
    true
  );
  const out = {};
  for (const teamId of filled) {
    out[teamId] = {
      points: points[teamId],
      place: ranked[teamId]?.place || null
    };
  }
  return out;
}

export function gameHasScore(saved) {
  if (!saved || typeof saved !== "object") return false;
  if (saved.awarded && Object.values(saved.awarded).some((value) => num(value) != null)) return true;
  return HOUSES.some((id) => saved[id] !== "" && saved[id] != null);
}

export function previewLine(game, draft, teams = []) {
  const packed = awardFromDraft(game, draft, teams);
  if (!packed.ready) return "Fill the houses that played, then award points.";
  return packed.breakdown;
}
