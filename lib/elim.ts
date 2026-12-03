export type SlotSource =
  | { type: "player"; playerId: string }
  | { type: "bye" }
  | { type: "winner"; matchId: string }
  | { type: "loser"; matchId: string };

export type Match = {
  id: string;
  side: "winners" | "losers" | "grand" | "reset";
  round: number;
  index: number;
  slots: [SlotSource, SlotSource];
  winnerId?: string;
  scores?: Record<string, string>;
  games?: { winnerId: string; scores: Record<string, string> }[];
  votes?: Record<string, string>;
  race?: {
    ready: string[];
    goAt?: number;
    tied?: boolean;
    results: Record<string, { kind: "time"; ms: number; confirmed?: boolean } | { kind: "forfeit" }>;
  };
  void?: boolean;
};

export type BracketPlayer = { name: string; seed: number | null; winner: boolean; score: string | null };
// `hidden` matches are byes, kept as empty slots so later rounds stay lined up with their feeders.
// `feeders` says which of the previous column's matches draw a connector into this one.
export type BracketMatch = { id: string; players: BracketPlayer[]; hidden?: boolean; feeders?: [boolean, boolean] };
export type BracketRound = { title: string; bestOf: number; link: "none" | "pair" | "straight"; matches: BracketMatch[] };
export type BracketSide = { title: string; rounds: BracketRound[] };

// Qualifiers are double elimination: the winners final, losers final, and grand final are best of three,
// and a grand-final reset is one run so the losers-bracket player has a real shot at the upset.
// The championship is single elimination, and every match is best of three.
export type SeriesFormat = "qualifier" | "championship";

export function isSingleElimination(matches: Match[]) {
  return matches.length > 0 && !matches.some((match) => match.side !== "winners");
}

function lastRound(matches: Match[], side: Match["side"]) {
  return Math.max(0, ...matches.filter((item) => item.side === side).map((item) => item.round));
}

export function bestOf(matches: Match[], match: Match, format: SeriesFormat) {
  if (match.side === "reset") return 1;
  if (format === "championship" || match.side === "grand") return 3;
  return match.round === lastRound(matches, match.side) ? 3 : 1;
}

function sizeFor(count: number) {
  let size = 1;
  while (size < count) size *= 2;
  return size;
}

function seedPositions(size: number) {
  let positions = [1];
  while (positions.length < size) {
    const next: number[] = [];
    const sum = positions.length * 2 + 1;
    for (const seed of positions) next.push(seed, sum - seed);
    positions = next;
  }
  return positions;
}

function losersInRound(round: number, size: number): number {
  if (round % 2 === 1) return round === 1 ? size / 4 : losersInRound(round - 1, size) / 2;
  return size / 2 ** (round / 2 + 1);
}

function slot(playerId: string | null | undefined): SlotSource {
  return playerId ? { type: "player", playerId } : { type: "bye" };
}

export function createBracket(playerIds: string[], format: SeriesFormat = "qualifier"): Match[] {
  if (playerIds.length < 2) throw new Error("A bracket needs two players");
  const size = sizeFor(playerIds.length);
  const seeds = seedPositions(size);
  const seeded = new Map(playerIds.map((id, index) => [index + 1, id]));
  const matches: Match[] = [];
  const winnersRounds = Math.log2(size);

  for (let index = 0; index < size / 2; index++) {
    matches.push({
      id: `w-1-${index}`,
      side: "winners",
      round: 1,
      index,
      slots: [slot(seeded.get(seeds[index * 2])), slot(seeded.get(seeds[index * 2 + 1]))],
    });
  }
  for (let round = 2; round <= winnersRounds; round++) {
    for (let index = 0; index < size / 2 ** round; index++) {
      matches.push({
        id: `w-${round}-${index}`,
        side: "winners",
        round,
        index,
        slots: [
          { type: "winner", matchId: `w-${round - 1}-${index * 2}` },
          { type: "winner", matchId: `w-${round - 1}-${index * 2 + 1}` },
        ],
      });
    }
  }

  if (format === "championship") return settle(matches);

  const losersRounds = 2 * (winnersRounds - 1);
  for (let round = 1; round <= losersRounds; round++) {
    for (let index = 0; index < losersInRound(round, size); index++) {
      const slots: [SlotSource, SlotSource] = round % 2 === 1 && round > 1
        ? [
            { type: "winner", matchId: `l-${round - 1}-${index * 2}` },
            { type: "winner", matchId: `l-${round - 1}-${index * 2 + 1}` },
          ]
        : round === 1
          ? [
              { type: "loser", matchId: `w-1-${index * 2}` },
              { type: "loser", matchId: `w-1-${index * 2 + 1}` },
            ]
          : [
              { type: "winner", matchId: `l-${round - 1}-${index}` },
              { type: "loser", matchId: `w-${round / 2 + 1}-${losersInRound(round, size) - 1 - index}` },
            ];
      matches.push({ id: `l-${round}-${index}`, side: "losers", round, index, slots });
    }
  }

  matches.push({
    id: "grand",
    side: "grand",
    round: 1,
    index: 0,
    slots: winnersRounds === 1
      ? [{ type: "winner", matchId: "w-1-0" }, { type: "loser", matchId: "w-1-0" }]
      : [{ type: "winner", matchId: `w-${winnersRounds}-0` }, { type: "winner", matchId: `l-${losersRounds}-0` }],
  });
  return settle(matches);
}

export function resolveSlot(matches: Match[], source: SlotSource): string | "bye" | null {
  if (source.type === "player") return source.playerId;
  if (source.type === "bye") return "bye";
  const match = matches.find((item) => item.id === source.matchId);
  if (!match || match.void) return match?.void ? "bye" : null;
  if (!match.winnerId) return null;
  if (source.type === "winner") return match.winnerId;
  const left = resolveSlot(matches, match.slots[0]);
  const right = resolveSlot(matches, match.slots[1]);
  if (left === "bye" || right === "bye") return "bye";
  if (left === match.winnerId) return typeof right === "string" ? right : null;
  if (right === match.winnerId) return typeof left === "string" ? left : null;
  return null;
}

function settle(matches: Match[]) {
  const next = structuredClone(matches);
  let changed = true;
  while (changed) {
    changed = false;
    for (const match of next) {
      if (match.winnerId || match.void) continue;
      const left = resolveSlot(next, match.slots[0]);
      const right = resolveSlot(next, match.slots[1]);
      if (left === "bye" && right === "bye") {
        match.void = true;
        changed = true;
      } else if (left === "bye" && typeof right === "string") {
        match.winnerId = right;
        changed = true;
      } else if (right === "bye" && typeof left === "string") {
        match.winnerId = left;
        changed = true;
      }
    }
  }
  return withReset(next);
}

function withReset(matches: Match[]) {
  const grand = matches.find((match) => match.id === "grand");
  const challenger = grand ? resolveSlot(matches, grand.slots[1]) : null;
  const keep = grand?.winnerId && grand.winnerId === challenger;
  const without = matches.filter((match) => match.id !== "reset");
  if (!keep || typeof challenger !== "string" || !grand?.winnerId) return without;
  const champion = resolveSlot(matches, grand.slots[0]);
  if (typeof champion !== "string") return without;
  const existing = matches.find((match) => match.id === "reset");
  return [...without, existing ?? {
    id: "reset",
    side: "reset" as const,
    round: 2,
    index: 0,
    slots: [{ type: "player" as const, playerId: champion }, { type: "player" as const, playerId: challenger }],
  }];
}

export function playersIn(matches: Match[], matchId: string) {
  const match = matches.find((item) => item.id === matchId);
  if (!match || match.void || match.winnerId) return null;
  const left = resolveSlot(matches, match.slots[0]);
  const right = resolveSlot(matches, match.slots[1]);
  if (typeof left !== "string" || typeof right !== "string") return null;
  return [left, right] as const;
}

export function report(matches: Match[], matchId: string, winnerId: string, scores: Record<string, string>) {
  const players = playersIn(matches, matchId);
  if (!players || !players.includes(winnerId)) throw new Error("That match is not ready");
  const next = structuredClone(matches);
  const match = next.find((item) => item.id === matchId)!;
  match.winnerId = winnerId;
  match.scores = scores;
  return settle(next);
}

export function clearResult(matches: Match[], matchId: string) {
  const next = structuredClone(matches);
  const drop = new Set([matchId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const match of next) {
      if (drop.has(match.id)) continue;
      const depends = match.slots.some((slot) => (slot.type === "winner" || slot.type === "loser") && drop.has(slot.matchId));
      if (depends || (match.id === "reset" && drop.has("grand"))) {
        drop.add(match.id);
        changed = true;
      }
    }
  }
  for (const match of next) {
    if (!drop.has(match.id)) continue;
    delete match.winnerId;
    delete match.scores;
    delete match.games;
    delete match.votes;
    delete match.race;
    delete match.void;
  }
  return settle(next.filter((match) => match.id !== "reset" || !drop.has("reset")));
}

export function champion(matches: Match[]) {
  if (isSingleElimination(matches)) {
    const last = lastRound(matches, "winners");
    return matches.find((match) => match.round === last)?.winnerId ?? null;
  }
  const reset = matches.find((match) => match.id === "reset");
  const grand = matches.find((match) => match.id === "grand");
  if (reset) return reset.winnerId ?? null;
  if (!grand?.winnerId) return null;
  const challenger = resolveSlot(matches, grand.slots[1]);
  return grand.winnerId === challenger ? null : grand.winnerId;
}

export function isComplete(matches: Match[]) {
  if (!isSingleElimination(matches) && !matches.some((match) => match.id === "grand")) return false;
  for (const match of matches) {
    if (match.void || match.id === "reset") continue;
    const left = resolveSlot(matches, match.slots[0]);
    const right = resolveSlot(matches, match.slots[1]);
    if (left === null || right === null || ((left !== "bye" || right !== "bye") && !match.winnerId)) return false;
  }
  return champion(matches) !== null;
}

export function placements(matches: Match[], playerIds: string[]) {
  if (!isComplete(matches)) return [];
  const winner = champion(matches)!;
  const single = isSingleElimination(matches);
  const exited = new Map<string, number>();
  for (const match of matches) {
    if (!match.winnerId || (match.side === "winners" && !single)) continue;
    const left = resolveSlot(matches, match.slots[0]);
    const right = resolveSlot(matches, match.slots[1]);
    const loser = left === match.winnerId ? right : right === match.winnerId ? left : null;
    if (typeof loser === "string") exited.set(loser, match.side === "losers" || match.side === "winners" ? match.round : 1000);
  }
  const groups = new Map<number, string[]>();
  for (const id of playerIds) {
    if (id === winner) continue;
    const order = exited.get(id);
    if (order == null) continue;
    groups.set(order, [...(groups.get(order) ?? []), id]);
  }
  const rows = [{ id: winner, placement: 1 }];
  let place = 2;
  for (const [, ids] of [...groups.entries()].sort((left, right) => right[0] - left[0])) {
    rows.push(...ids.map((id) => ({ id, placement: place })));
    place += ids.length;
  }
  return rows;
}

export function roundTitle(matches: Match[], match: Match) {
  if (match.side === "grand") return "Grand Final";
  if (match.side === "reset") return "Grand Final Reset";
  const last = lastRound(matches, match.side);
  if (isSingleElimination(matches)) {
    const fromEnd = last - match.round;
    return ["Final", "Semifinals", "Quarterfinals"][fromEnd] ?? `Round ${match.round}`;
  }
  if (match.side === "winners") return match.round === last ? "Winners Final" : `Winners Round ${match.round}`;
  return match.round === last ? "Losers Final" : `Losers Round ${match.round}`;
}

export function bracketView(matches: Match[], names: Map<string, string>, format: SeriesFormat = "qualifier", seeds: string[] = []): BracketSide[] {
  const seedOf = new Map(seeds.map((id, index) => [id, index + 1]));
  const card = (match: Match): BracketMatch => {
    const left = resolveSlot(matches, match.slots[0]);
    const right = resolveSlot(matches, match.slots[1]);
    if (match.void || left === "bye" || right === "bye") return { id: match.id, players: [], hidden: true };
    const players = [left, right].map((slot) => {
      const id = typeof slot === "string" ? slot : "";
      return {
        name: id ? names.get(id) ?? id : "TBD",
        seed: id ? seedOf.get(id) ?? null : null,
        winner: id !== "" && match.winnerId === id,
        score: id ? match.scores?.[id] ?? null : null,
      };
    });
    return { id: match.id, players };
  };
  const column = (items: Match[]) => ({
    title: roundTitle(matches, items[0]),
    bestOf: bestOf(matches, items[0], format),
    matches: [...items].sort((left, right) => left.index - right.index).map(card),
  });
  const side = (title: string, side: Match["side"]) => {
    const rounds = [...new Set(matches.filter((match) => match.side === side).map((match) => match.round))].sort((a, b) => a - b);
    return { title, columns: rounds.map((round) => column(matches.filter((match) => match.side === side && match.round === round))) };
  };
  const link = (columns: Omit<BracketRound, "link">[]): BracketRound[] => {
    // A leading round made only of byes has nothing to show, so the bracket starts at the next round.
    while (columns.length > 1 && columns[0].matches.every((match) => match.hidden)) columns = columns.slice(1);
    return columns.map((round, index) => {
      const previous = columns[index - 1]?.matches;
      if (!previous) return { ...round, link: "none" };
      const pair = previous.length === round.matches.length * 2;
      return {
        ...round,
        link: pair ? "pair" : "straight",
        matches: round.matches.map((match, slot) => match.hidden ? match : {
          ...match,
          feeders: pair
            ? [!previous[slot * 2]?.hidden, !previous[slot * 2 + 1]?.hidden]
            : [!previous[slot]?.hidden, false],
        }),
      };
    });
  };

  if (isSingleElimination(matches)) {
    const bracket = side("Bracket", "winners");
    return bracket.columns.length ? [{ title: bracket.title, rounds: link(bracket.columns) }] : [];
  }
  const winners = side("Winners", "winners");
  const finals = matches.filter((match) => match.side === "grand" || match.side === "reset").map((match) => column([match]));
  const losers = side("Losers", "losers");
  return [
    { title: winners.title, rounds: link([...winners.columns, ...finals]) },
    { title: losers.title, rounds: link(losers.columns) },
  ].filter((item) => item.rounds.length);
}

export function parseTime(value: string) {
  const match = value.trim().match(/^(?:(\d+):)?(\d+):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!match) return null;
  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if ((match[1] && minutes > 59) || seconds > 59) return null;
  const fraction = match[4] ? Number(match[4].padEnd(3, "0")) : 0;
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + fraction;
}
