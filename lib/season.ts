export const qualifiers: { name: string; window: string; slug?: string }[] = [
  { name: "Fall Qualifier 1", window: "October" },
  { name: "Fall Qualifier 2", window: "November" },
  { name: "Spring Qualifier 1", window: "February" },
  { name: "Spring Qualifier 2", window: "March" },
];

export const championship: { name: string; window: string; slug?: string } = {
  name: "Baby Cup Championship",
  window: "Late April or May",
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

  const rows = Array.from(runners.values(), ({ name, placements }) => {
    const best = placements.sort((a, b) => a - b).slice(0, countedResults);
    const points = best.reduce((total, place) => {
      const tier = cutoffs.findIndex((cutoff) => place <= cutoff);
      return total + (scoring[tier]?.points ?? 0);
    }, 0);
    return { name, best, points };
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
