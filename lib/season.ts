export type SeasonEvent = { id: string; name: string; window: string; seedDate: string };

export const qualifiers: SeasonEvent[] = [
  { id: "qualifier-1", name: "Qualifier 1", window: "January", seedDate: "2027-01-01" },
  { id: "qualifier-2", name: "Qualifier 2", window: "February", seedDate: "2027-02-05" },
  { id: "qualifier-3", name: "Qualifier 3", window: "March", seedDate: "2027-03-05" },
  { id: "qualifier-4", name: "Qualifier 4", window: "April", seedDate: "2027-04-02" },
];

export const championship: SeasonEvent = {
  id: "championship",
  name: "Baby Cup Championship",
  window: "May", seedDate: "2027-05-07",
};

export const seasonEvents = [...qualifiers, championship];

// Organizer-confirmed identities used only to reconcile projected entrants.
export const projectionSrcAliases: Readonly<Record<string, string>> = {
  "fe66b1ce-603d-4dae-a9d1-357dcb8ab316": "jn3l56wx", // Ellie
};

export const scoring = [
  { label: "1st", points: 100 },
  { label: "2nd", points: 75 },
  { label: "3rd", points: 60 },
  { label: "4th", points: 50 },
  { label: "5th–8th", points: 35 },
  { label: "9th–16th", points: 20 },
];
const cutoffs = [1, 2, 3, 4, 8, 16];

export function placementPoints(place: number) {
  const tier = cutoffs.findIndex((cutoff) => place <= cutoff);
  return scoring[tier]?.points ?? 0;
}
export const countedResults = 3;
export const finalSlots = 8;

export type Result = { id: string; name: string; placement: number };

export function standings(events: Result[][]) {
  const runners = new Map<string, { name: string; placements: number[] }>();
  for (const event of events) {
    for (const { id, name, placement } of event) {
      const runner = runners.get(id) ?? { name, placements: [] };
      runner.name = name;
      runner.placements.push(placement);
      runners.set(id, runner);
    }
  }

  const rows = Array.from(runners, ([id, { name, placements }]) => {
    const best = placements.sort((a, b) => a - b).slice(0, countedResults);
    const points = best.reduce((total, place) => total + placementPoints(place), 0);
    return { id, name, best, points };
  }).filter(({ points }) => points > 0);

  function compare(a: (typeof rows)[number], b: (typeof rows)[number]) {
    if (a.points !== b.points) return b.points - a.points;
    for (let index = 0; index < countedResults; index++) {
      const left = a.best[index] ?? Infinity;
      const right = b.best[index] ?? Infinity;
      if (left !== right) return left - right;
    }
    return 0;
  }

  rows.sort(compare);
  let rank = 0;
  return rows.map((row, index) => {
    if (index === 0 || compare(rows[index - 1], row) !== 0) rank = index + 1;
    return { ...row, rank };
  });
}
