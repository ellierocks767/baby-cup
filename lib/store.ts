import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "crypto";
import { formatRaceTime } from "./race-time";
import { readSeason, updateSeason } from "./season-storage";
export { readSeason } from "./season-storage";
import { bestOf, bracketView, clearResult, createBracket, isComplete, placements, playersIn, report, resolveSlot, type Match, type SeriesFormat } from "./elim";
import { championship, projectionSrcAliases, qualifiers, seasonEvents, standings } from "./season";

export type Player = { id: string; name: string; passwordHash?: string; passwordSalt?: string; discordId?: string; discordUsername?: string; srcId?: string; srcName?: string; srcVerified?: boolean };
export type Entrant = { playerId: string; disqualified?: boolean };
export type EventRecord = { entrants: Entrant[]; matches: Match[]; registrationOpen?: boolean; seeds?: string[]; seedLocks?: Record<string, number> };
export type Database = { players: Player[]; events: Record<string, EventRecord> };

function formatOf(eventId: string): SeriesFormat {
  return eventId === championship.id ? "championship" : "qualifier";
}

function recordOf(data: Database, eventId: string) {
  return data.events[eventId] ??= { entrants: [], matches: [] };
}

function sweep(record: EventRecord) {
  const disqualified = new Set(record.entrants.filter((entrant) => entrant.disqualified).map((entrant) => entrant.playerId));
  for (let guard = 0; guard < 40; guard++) {
    const open = record.matches.find((match) => {
      const players = playersIn(record.matches, match.id);
      return players && players.some((id) => disqualified.has(id)) && players.some((id) => !disqualified.has(id));
    });
    if (!open) return;
    const players = playersIn(record.matches, open.id)!;
    const winnerId = players.find((id) => !disqualified.has(id))!;
    const loserId = players.find((id) => disqualified.has(id))!;
    record.matches = report(record.matches, open.id, winnerId, { [winnerId]: "", [loserId]: "Forfeit" });
  }
}

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 32).toString("hex");
}

export function registerAccount(name: string, password: string) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 32) throw new Error("Enter a name up to 32 characters");
  if (password.length < 8) throw new Error("Use at least 8 characters");
  return updateSeason((data) => {
    let player = data.players.find((item) => item.name.toLowerCase() === trimmed.toLowerCase());
    if (player?.passwordHash) throw new Error("That name already has an account");
    const salt = randomBytes(16).toString("hex");
    const passwordHash = hashPassword(password, salt);
    if (!player) {
      player = { id: randomUUID(), name: trimmed, passwordSalt: salt, passwordHash };
      data.players.push(player);
    } else {
      player.name = trimmed;
      player.passwordSalt = salt;
      player.passwordHash = passwordHash;
    }
    return player.id;
  });
}

export async function loginAccount(name: string, password: string) {
  const player = (await readSeason()).players.find((item) => item.name.toLowerCase() === name.trim().toLowerCase());
  if (!player?.passwordHash || !player.passwordSalt) return null;
  const actual = Buffer.from(hashPassword(password, player.passwordSalt), "hex");
  const expected = Buffer.from(player.passwordHash, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return player.id;
}

export function displayPlayerName(player: Player) {
  return player.srcName || player.name;
}

export async function playerName(id: string) {
  const player = await playerRecord(id);
  return player ? displayPlayerName(player) : null;
}

export async function playerRecord(id: string) {
  return (await readSeason()).players.find((player) => player.id === id) ?? null;
}

export function linkSpeedrun(playerId: string, srcId: string, srcName: string) {
  return updateSeason((data) => {
    const player = data.players.find((item) => item.id === playerId);
    if (!player) throw new Error("Log in again");
    const previous = data.players.filter((item) => item.srcId === srcId && item.id !== playerId);
    if (previous.some((item) => item.srcVerified)) throw new Error("That Speedrun.com profile is already verified on another Baby Cup account");
    for (const item of previous) {
      delete item.srcId;
      delete item.srcName;
    }
    player.srcId = srcId;
    player.srcName = srcName;
    player.srcVerified = true;
  });
}

export function unlinkSpeedrun(playerId: string) {
  return updateSeason((data) => {
    const player = data.players.find((item) => item.id === playerId);
    if (!player) return;
    delete player.srcId;
    delete player.srcName;
    delete player.srcVerified;
  });
}

function nextUnstarted(data: Database) {
  return seasonEvents.find((event) => !data.events[event.id]?.matches.length)?.id ?? null;
}

export function hasVerifiedSpeedrunProfile(player: Player | undefined) {
  return Boolean(player?.srcId && player.srcVerified);
}

export function registerFor(eventId: string, playerId: string) {
  return updateSeason((data) => {
    if (eventId !== nextUnstarted(data)) throw new Error("You can only register for the next tournament");
    const record = recordOf(data, eventId);
    if (!record.registrationOpen || record.matches.length) throw new Error("Registration is closed");
    if (record.entrants.some((entrant) => entrant.playerId === playerId)) throw new Error("You are already registered");
    if (!hasVerifiedSpeedrunProfile(data.players.find(({ id }) => id === playerId))) {
      throw new Error("Verify your Speedrun.com profile before registering");
    }
    record.entrants.push({ playerId });
  });
}

export function withdraw(eventId: string, playerId: string) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    if (record.matches.length) throw new Error("The bracket has already been generated");
    record.entrants = record.entrants.filter((entrant) => entrant.playerId !== playerId);
  });
}

export function castVote(eventId: string, matchId: string, playerId: string, winnerId: string) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    const players = playersIn(record.matches, matchId);
    if (!players?.includes(playerId)) throw new Error("That match is not yours to report");
    if (!players.includes(winnerId)) throw new Error("Pick one of the two players");
    const match = record.matches.find((item) => item.id === matchId)!;
    match.votes = { ...match.votes, [playerId]: winnerId };
    const [left, right] = players;
    if (match.votes[left] && match.votes[right] && match.votes[left] === match.votes[right]) {
      record.matches = report(record.matches, matchId, match.votes[left], {});
    }
    sweep(record);
  });
}

const countdownMs = 5000;

function racers(matches: Match[], matchId: string) {
  const match = matches.find((item) => item.id === matchId);
  if (!match || match.void) return null;
  const left = resolveSlot(matches, match.slots[0]);
  const right = resolveSlot(matches, match.slots[1]);
  if (typeof left !== "string" || typeof right !== "string") return null;
  return [left, right] as const;
}

function settleRace(eventId: string, record: EventRecord, matchId: string) {
  const match = record.matches.find((item) => item.id === matchId);
  const players = match ? playersIn(record.matches, matchId) : null;
  if (!match?.race || !players) return;
  const [left, right] = players;
  const a = match.race.results[left];
  const b = match.race.results[right];
  if ((a?.kind === "time" && a.confirmed === false) || (b?.kind === "time" && b.confirmed === false)) return;
  if (a?.kind === "time" && b?.kind === "time" && a.ms === b.ms) {
    match.race = { ready: [], results: {}, tied: true };
    return;
  }
  let winnerId: string | null = null;
  if (a?.kind === "forfeit") winnerId = right;
  else if (b?.kind === "forfeit") winnerId = left;
  else if (a?.kind === "time" && b?.kind === "time") winnerId = a.ms < b.ms ? left : right;
  if (!winnerId) return;
  const score = (id: string) => {
    const result = match.race?.results[id];
    return result?.kind === "time" ? formatRaceTime(result.ms) : result ? "Forfeit" : "";
  };
  const scores = { [left]: score(left), [right]: score(right) };
  const length = bestOf(record.matches, match, formatOf(eventId));
  if (length === 1) {
    record.matches = report(record.matches, matchId, winnerId, scores);
    return;
  }
  match.games = [...(match.games ?? []), { winnerId, scores }];
  const wins = (id: string) => match.games!.filter((game) => game.winnerId === id).length;
  if (wins(winnerId) * 2 <= length) {
    match.race = { ready: [], results: {} };
    return;
  }
  record.matches = report(record.matches, matchId, winnerId, { [left]: String(wins(left)), [right]: String(wins(right)) });
}

function raceMatch(data: Database, eventId: string, matchId: string, playerId: string) {
  const record = recordOf(data, eventId);
  const players = racers(record.matches, matchId);
  if (!players?.includes(playerId)) throw new Error("That race is not yours");
  if (record.matches.find((item) => item.id === matchId)?.winnerId) throw new Error("This match is already recorded");
  return { record, players };
}

export function setReady(eventId: string, matchId: string, playerId: string, ready: boolean) {
  return updateSeason((data) => {
    const { record, players } = raceMatch(data, eventId, matchId, playerId);
    const match = record.matches.find((item) => item.id === matchId)!;
    match.race ??= { ready: [], results: {} };
    if (match.race.goAt && Date.now() >= match.race.goAt) throw new Error("The race has already started");
    match.race.ready = ready ? [...new Set([...match.race.ready, playerId])] : match.race.ready.filter((id) => id !== playerId);
    if (players.every((id) => match.race?.ready.includes(id))) {
      match.race.goAt = Date.now() + countdownMs;
      match.race.tied = false;
    } else delete match.race.goAt;
  });
}

export function finishRace(eventId: string, matchId: string, playerId: string) {
  return updateSeason((data) => {
    const { record } = raceMatch(data, eventId, matchId, playerId);
    const match = record.matches.find((item) => item.id === matchId)!;
    if (!match.race?.goAt || Date.now() < match.race.goAt) throw new Error("Wait for the start");
    if (match.race.results[playerId]) throw new Error("You already finished this race");
    match.race.results[playerId] = { kind: "time", ms: Date.now() - match.race.goAt, confirmed: false };
  });
}

export function confirmRaceTime(eventId: string, matchId: string, playerId: string, goAt: unknown, time: unknown) {
  return updateSeason((data) => {
    const { record } = raceMatch(data, eventId, matchId, playerId);
    const race = record.matches.find((item) => item.id === matchId)?.race;
    const result = race?.results[playerId];
    if (!race?.goAt || race.goAt !== goAt || result?.kind !== "time" || result.confirmed !== false) {
      throw new Error("You have no finish time to confirm for this run");
    }
    const parts = typeof time === "string" && /^(\d+):([0-5]\d)\.(\d{3})$/.exec(time.trim());
    if (!parts) throw new Error("Enter your time as minutes:seconds.milliseconds");
    const ms = Number(parts[1]) * 60000 + Number(parts[2]) * 1000 + Number(parts[3]);
    if (!Number.isSafeInteger(ms) || ms <= 0) throw new Error("Enter a valid finish time");
    race.results[playerId] = { kind: "time", ms, confirmed: true };
    settleRace(eventId, record, matchId);
    sweep(record);
  });
}

export function forfeitRace(eventId: string, matchId: string, playerId: string) {
  return updateSeason((data) => {
    const { record } = raceMatch(data, eventId, matchId, playerId);
    const match = record.matches.find((item) => item.id === matchId)!;
    match.race ??= { ready: [], results: {} };
    if (match.race.results[playerId]) throw new Error("You already finished this race");
    match.race.results[playerId] = { kind: "forfeit" };
    settleRace(eventId, record, matchId);
    sweep(record);
  });
}

export async function raceSnapshot(eventId: string, matchId: string, playerId: string | null) {
  const data = await readSeason();
  const record = data.events[eventId];
  const match = record?.matches.find((item) => item.id === matchId);
  const players = match ? racers(record.matches, matchId) : null;
  if (!match || !players || !playerId || !players.includes(playerId)) return null;
  const names = new Map(data.players.map((player) => [player.id, displayPlayerName(player)]));
  const now = Date.now();
  const result = (id: string) => match.race?.results[id] ?? null;
  const games = match.games ?? [];
  return {
    eventId,
    matchId,
    players: players.map((id) => ({ id, name: names.get(id) ?? id, ready: match.race?.ready.includes(id) ?? false, result: result(id) })),
    you: playerId,
    goAt: match.race?.goAt ?? null,
    serverNow: now,
    tied: match.race?.tied ?? false,
    winnerId: match.winnerId ?? null,
    scores: match.scores ?? {},
    bestOf: bestOf(record.matches, match, formatOf(eventId)),
    games,
    wins: Object.fromEntries(players.map((id) => [id, games.filter((game) => game.winnerId === id).length])),
  };
}

export function accountFromDiscord(profile: { id: string; username: string; global_name: string | null }) {
  return updateSeason((data) => {
    const existing = data.players.find((player) => player.discordId === profile.id);
    if (existing) {
      existing.discordUsername = profile.username;
      return existing.id;
    }
    const base = (profile.global_name || profile.username).replace(/\s+/g, " ").trim().slice(0, 32) || "Player";
    const taken = (name: string) => data.players.some((player) => player.name.toLowerCase() === name.toLowerCase());
    let name = base;
    if (taken(name)) name = `${base.slice(0, 18)} (${profile.username})`.slice(0, 32);
    if (taken(name)) name = `${base.slice(0, 20)} ${profile.id.slice(-4)}`.slice(0, 32);
    const player = { id: randomUUID(), name, discordId: profile.id, discordUsername: profile.username };
    data.players.push(player);
    return player.id;
  });
}

export async function currentEvent(data?: Database) {
  const season = data ?? await readSeason();
  const states = seasonEvents.map((event) => ({ event, state: eventState(event.id, season) }));
  return states.find((item) => item.state.matches.length > 0 && !item.state.complete)
    ?? states.find((item) => !item.state.complete)
    ?? states[states.length - 1];
}

export async function entrantOverview(playerId: string) {
  const data = await readSeason();
  const upcoming = nextUnstarted(data);
  return seasonEvents.flatMap((event) => {
    const record = data.events[event.id];
    const entered = record?.entrants.some((entrant) => entrant.playerId === playerId) ?? false;
    const open = event.id === upcoming && Boolean(record?.registrationOpen) && !record?.matches.length;
    if (event.id !== upcoming && !entered) return [];
    return [{
      ...event,
      entered,
      open,
      upcoming: event.id === upcoming,
      started: Boolean(record?.matches.length),
      count: record?.entrants.length ?? 0,
    }];
  });
}

export async function openMatches(playerId: string) {
  const data = await readSeason();
  const names = new Map(data.players.map((player) => [player.id, displayPlayerName(player)]));
  return seasonEvents.flatMap((event) => {
    const record = data.events[event.id];
    if (!record) return [];
    return record.matches.flatMap((match) => {
      const players = playersIn(record.matches, match.id);
      if (!players?.includes(playerId)) return [];
      const opponent = players.find((id) => id !== playerId)!;
        const lastWinners = Math.max(0, ...record.matches.filter((item) => item.side === "winners").map((item) => item.round));
        const lastLosers = Math.max(0, ...record.matches.filter((item) => item.side === "losers").map((item) => item.round));
        const round = match.side === "grand" ? "Grand Final"
          : match.side === "reset" ? "Grand Final Reset"
          : match.side === "winners" ? (match.round === lastWinners ? "Winners Final" : `Winners Round ${match.round}`)
          : match.round === lastLosers ? "Losers Final" : `Losers Round ${match.round}`;
        return [{
        eventId: event.id,
        eventName: event.name,
        round,
        bestOf: bestOf(record.matches, match, formatOf(event.id)),
        matchId: match.id,
        opponent: names.get(opponent) ?? opponent,
        opponentId: opponent,
        myVote: match.votes?.[playerId] ?? null,
        theirVote: match.votes?.[opponent] ?? null,
      }];
    });
  });
}

export function addEntrant(eventId: string, name: string) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    if (record.matches.length) throw new Error("Delete the bracket before adding a player");
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Enter a name");
    let player = data.players.find((item) => item.name.toLowerCase() === trimmed.toLowerCase());
    if (!player) {
      player = { id: randomUUID(), name: trimmed };
      data.players.push(player);
    } else if (player.name !== trimmed) {
      player.name = trimmed;
    }
    if (record.entrants.some((entrant) => entrant.playerId === player.id)) throw new Error("That player is already in this event");
    record.entrants.push({ playerId: player.id });
  });
}

export function removeEntrant(eventId: string, playerId: string) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    if (record.matches.length) throw new Error("Delete the bracket before removing a player");
    record.entrants = record.entrants.filter((entrant) => entrant.playerId !== playerId);
  });
}

function racingStarted(record: EventRecord) {
  return record.matches.some((match) => Boolean(match.scores) || Boolean(match.votes) || Boolean(match.games?.length)
    || Boolean(match.race && (match.race.ready.length || match.race.goAt || Object.keys(match.race.results).length)));
}

function seedCandidates(data: Database, record: EventRecord) {
  const players = new Map(data.players.map((player) => [player.id, player]));
  const cups = new Map(seasonRows(data).map((row) => [row.id, row.points]));
  return record.entrants.filter((entrant) => !entrant.disqualified).map(({ playerId: id }) => {
    const player = players.get(id);
    return { id, srcId: player?.srcId, name: player ? displayPlayerName(player) : id, cup: cups.get(id) ?? 0 };
  });
}

function applySeedLocks(order: string[], locks: EventRecord["seedLocks"]) {
  const slots: (string | undefined)[] = Array(order.length).fill(undefined);
  const reserved = new Set<string>();
  for (const id of order) {
    const seed = locks?.[id];
    if (seed && seed <= order.length) {
      slots[seed - 1] = id;
      reserved.add(id);
    }
  }
  const remaining = order.filter((id) => !reserved.has(id)).values();
  return slots.map((id) => id ?? remaining.next().value!);
}

async function automaticOrder(candidates: ReturnType<typeof seedCandidates>) {
  if (candidates.length < 2) return candidates.map(({ id }) => id);
  const { orderSeeds } = await import("./src");
  return orderSeeds(candidates);
}

export async function eventPreview(eventId: string, data: Database) {
  const record = data.events[eventId];
  if (!record || record.matches.length) return { seeds: [], sides: [] };
  const candidates = seedCandidates(data, record);
  const order = applySeedLocks(await automaticOrder(candidates), record.seedLocks);
  const names = new Map(candidates.map(({ id, name }) => [id, name]));
  return {
    seeds: order.map((id) => ({ id, name: names.get(id) ?? id })),
    sides: order.length >= 2 ? bracketView(createBracket(order), names, formatOf(eventId)) : [],
  };
}

// Registered runners, topped up to a full field with the likeliest entrants.
export const projectedFieldSize = 16;

export async function projectedSeeds(eventId: string, data: Database) {
  const record = recordOf(data, eventId);
  if (record.matches.length) return [];

  const linked = new Set(data.players.flatMap(({ srcId }) => srcId ? [srcId] : []));
  const projectionSrcIds = new Map(data.players.flatMap(({ id, srcId }) => {
    const alias = projectionSrcAliases[id];
    const resolved = srcId ?? (alias && !linked.has(alias) ? alias : undefined);
    return resolved ? [[id, resolved] as const] : [];
  }));
  const registered = seedCandidates(data, record).map((player) => ({
    ...player, srcId: projectionSrcIds.get(player.id), registered: true,
  }));
  const excluded = new Set(record.entrants.flatMap(({ playerId }) => {
    const srcId = projectionSrcIds.get(playerId);
    return srcId ? [srcId] : [];
  }));
  const { forecastEntrants } = await import("./src");
  const forecast = await forecastEntrants(excluded, projectedFieldSize - registered.length);
  const field = [...registered, ...forecast.map(({ srcId, name, cup }) => ({
    id: `forecast:${srcId}`, srcId, name, cup, registered: false,
  }))];
  const order = applySeedLocks(await automaticOrder(field), record.seedLocks);
  const players = new Map(field.map((player) => [player.id, player]));
  return order.map((id) => players.get(id)!);
}

export function setSeedLock(eventId: string, playerId: string, seed: number | null) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    if (record.matches.length) throw new Error("Seed locks can only be changed before the bracket starts");
    if (seed === null) {
      if (record.seedLocks) delete record.seedLocks[playerId];
    } else {
      const entrants = record.entrants.filter((entrant) => !entrant.disqualified);
      if (!entrants.some((entrant) => entrant.playerId === playerId)) throw new Error("That player is not entered");
      if (!Number.isInteger(seed) || seed < 1 || seed > entrants.length) throw new Error("Choose a seed within the current field");
      if (Object.entries(record.seedLocks ?? {}).some(([id, locked]) => id !== playerId && locked === seed)) {
        throw new Error("That seed already has an organizer lock");
      }
      (record.seedLocks ??= {})[playerId] = seed;
    }
  });
}

export async function generateBracket(eventId: string) {
  const data = await readSeason();
  const record = recordOf(data, eventId);
  if (record.matches.length) throw new Error("The bracket already exists");
  const candidates = seedCandidates(data, record);
  if (candidates.length < 2) throw new Error("A bracket needs two players");
  const order = await automaticOrder(candidates);

  // Registration and other events can change while Speedrun.com is loading.
  await updateSeason((data) => {
    const record = recordOf(data, eventId);
    if (record.matches.length) throw new Error("The bracket already exists");
    if (JSON.stringify(candidates) !== JSON.stringify(seedCandidates(data, record))) {
      throw new Error("Seeding changed while the bracket was loading. Try again.");
    }
    const seeds = applySeedLocks(order, record.seedLocks);
    record.seeds = seeds;
    record.matches = createBracket(seeds);
    record.registrationOpen = false;
  });
}

export function moveSeed(eventId: string, playerId: string, direction: -1 | 1) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    if (!record.matches.length || !record.seeds?.length) throw new Error("Launch the bracket first");
    if (racingStarted(record)) throw new Error("Clear the bracket before changing seeds");
    const index = record.seeds.indexOf(playerId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= record.seeds.length) return;
    const seeds = [...record.seeds];
    if (record.seedLocks?.[playerId] === index + 1 || record.seedLocks?.[seeds[target]] === target + 1) {
      throw new Error("That move would change an organizer-locked seed");
    }
    [seeds[index], seeds[target]] = [seeds[target], seeds[index]];
    record.seeds = seeds;
    record.matches = createBracket(seeds);
  });
}

export function setRegistration(eventId: string, open: boolean) {
  return updateSeason((data) => {
    if (eventId !== nextUnstarted(data)) throw new Error("Registration can only be opened for the next tournament");
    const record = recordOf(data, eventId);
    if (record.matches.length) throw new Error("The bracket is already generated");
    record.registrationOpen = open;
  });
}

export function deleteBracket(eventId: string) {
  return updateSeason((data) => {
    recordOf(data, eventId).matches = [];
  });
}

export function setWinner(eventId: string, matchId: string, winnerId: string) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    const players = playersIn(record.matches, matchId);
    if (!players?.includes(winnerId)) throw new Error("That match is not ready");
    record.matches = report(record.matches, matchId, winnerId, {});
    sweep(record);
  });
}

export function recordForfeit(eventId: string, matchId: string, winnerId: string) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    const players = playersIn(record.matches, matchId);
    if (!players?.includes(winnerId)) throw new Error("That match is not ready");
    const loserId = players.find((id) => id !== winnerId)!;
    record.matches = report(record.matches, matchId, winnerId, { [winnerId]: "", [loserId]: "Forfeit" });
    sweep(record);
  });
}

export function undoMatch(eventId: string, matchId: string) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    record.matches = clearResult(record.matches, matchId);
  });
}

export function disqualify(eventId: string, playerId: string) {
  return updateSeason((data) => {
    const record = recordOf(data, eventId);
    const entrant = record.entrants.find((item) => item.playerId === playerId);
    if (!entrant) throw new Error("That player is not in this event");
    entrant.disqualified = true;
    sweep(record);
  });
}

export function completedEventResults(data: Database, eventId: string) {
  const record = data.events[eventId];
  if (!record || !isComplete(record.matches)) return [];
  const disqualified = new Set(record.entrants.filter((entrant) => entrant.disqualified).map((entrant) => entrant.playerId));
  return placements(record.matches, record.entrants.map((entrant) => entrant.playerId))
    .filter((row) => !disqualified.has(row.id));
}

export function seasonRows(data: Database) {
  const names = new Map(data.players.map((player) => [player.id, displayPlayerName(player)]));
  return standings(qualifiers.map(({ id }) => completedEventResults(data, id)
    .map((row) => ({ id: row.id, name: names.get(row.id) ?? row.id, placement: row.placement }))));
}

export function eventState(eventId: string, data: Database) {
  const record = data.events[eventId];
  const names = new Map(data.players.map((player) => [player.id, displayPlayerName(player)]));
  const matches = record?.matches ?? [];
  return {
    entrants: (record?.entrants ?? []).map((entrant) => ({ ...entrant, name: names.get(entrant.playerId) ?? entrant.playerId })),
    matches,
    sides: matches.length ? bracketView(matches, names, formatOf(eventId)) : [],
    complete: isComplete(matches),
    registrationOpen: Boolean(record?.registrationOpen) && !matches.length,
    next: eventId === nextUnstarted(data),
    seeds: (record?.seeds ?? []).map((id) => ({ id, name: names.get(id) ?? id })),
    seedLocks: record?.seedLocks ?? {},
    seedLocked: record ? racingStarted(record) : false,
    ready: matches.flatMap((match) => {
      const players = playersIn(matches, match.id);
      return players ? [{
        id: match.id,
        players: players.map((id) => ({ id, name: names.get(id) ?? id })),
        votes: Object.entries(match.votes ?? {}).map(([voterId, winner]) => ({ voter: names.get(voterId) ?? voterId, winner: names.get(winner) ?? winner })),
      }] : [];
    }),
    reported: matches.filter((match) => match.scores).map((match) => match.id),
  };
}
