import fs from "fs";
import path from "path";
import { archivedBabyCups } from "./startgg-history";
import { placementPoints, seasonEvents } from "./season";
import { readSharedValue, writeSharedValue } from "./season-storage";
import { completedEventResults, readSeason } from "./store";

const games = [
  { id: "yd4oog1e", name: "LEGO Star Wars: The Video Game" },
];
const cacheFile = path.join(process.cwd(), "data", "src-performance-v6-cache.json");
const maxAge = 12 * 60 * 60 * 1000;

export const participationPoints = { solo: 25, coop: 12 };
export const activityPoints = { year: 25, quarter: 8, runDayBonus: 12, halfLifeYears: 3 };

type SrcUser = { id: string; weblink?: string; names: { international: string } };
type CategoryResult = { category: string; board: string; field: number; time: number; record: number; runLink: string; score: number };
type ScoredRun = CategoryResult & { weight: number; points: number };
type ActivityYear = { year: number; days: number; quarters: number; points: number };
type CareerRow = { runs: ScoredRun[]; categories: { category: string; points: number; board: string }[]; years: ActivityYear[]; id: string; name: string; weblink: string | null; performance: number; participation: number; activity: number; total: number };
type Cache = { fetchedAt: number; rows: CareerRow[] };

function performancePoints(category: string, field: number, record: number, time: number) {
  const categoryMax = category === "Any%" ? 1000 : 700;
  return categoryMax * Math.sqrt(Math.min(field, 10) / 10) * (record / time) ** 6;
}

async function src<T>(path: string, revalidate?: number): Promise<T> {
  const response = await fetch(`https://www.speedrun.com/api/v1${path}`, {
    headers: { Accept: "application/json", "User-Agent": "baby-cup" },
    signal: AbortSignal.timeout(20000),
    next: revalidate ? { revalidate } : undefined,
  });
  if (!response.ok) throw new Error(`SRC ${response.status}`);
  return response.json() as Promise<T>;
}

async function pool<T>(items: T[], size: number, run: (item: T) => Promise<void>) {
  let index = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (index < items.length) await run(items[index++]);
  }));
}

type Board = { game: string; category: string; categoryName: string; platform: "gcn" | "pc" | "other"; mode: "solo" | "coop"; variables: [string, string][]; label: string };

async function boards(): Promise<Board[]> {
  const found: Board[] = [];
  for (const game of games) {
    const categories = await src<{ data: { id: string; name: string; type: string }[] }>(`/games/${game.id}/categories`);
    for (const category of categories.data.filter((item) => item.type === "per-game")) {
      const variables = await src<{ data: { id: string; name: string; "is-subcategory": boolean; values: { values: Record<string, { label: string }> } }[] }>(`/categories/${category.id}/variables`);
      const choices = variables.data.filter((variable) => variable["is-subcategory"]).map((variable) =>
        Object.entries(variable.values.values).map(([value, info]) => ({
          variable: variable.id,
          value,
          label: info.label,
          platform: variable.name === "Platform",
          coop: variable.name.startsWith("Solo") && /co-?op/i.test(info.label),
        })),
      );
      const combos: { variable: string; value: string; label: string; platform: boolean; coop: boolean }[][] = choices.reduce((sets, choice) =>
        sets.flatMap((set) => choice.map((option) => [...set, option])), [[]] as { variable: string; value: string; label: string; platform: boolean; coop: boolean }[][]);
      for (const combo of combos) {
        const platformLabel = combo.find((option) => option.platform)?.label ?? "";
        found.push({
          game: game.id,
          category: category.id,
          categoryName: category.name,
          platform: /gcn|gamecube/i.test(platformLabel) ? "gcn" : /^pc$/i.test(platformLabel) ? "pc" : platformLabel ? "other" : "gcn",
          mode: combo.some((option) => option.coop) ? "coop" : "solo",
          variables: combo.map((option) => [option.variable, option.value]),
          label: [category.name, ...combo.map((option) => option.label)].join(" · "),
        });
      }
    }
  }
  return found;
}

type BoardPlayer = { rel: string; id?: string; name?: string };
type BoardRun = { run: { times: { primary_t: number }; players: BoardPlayer[]; weblink: string } };

function runnerId(player: BoardPlayer) {
  return player.rel === "user" ? player.id : player.name ? `guest:${player.name.toLowerCase()}` : undefined;
}

type RunnerName = { name: string; weblink: string | null };
type HistoryRun = {
  category: string;
  level: string | null;
  date: string | null;
  submitted: string | null;
  players: { data: (BoardPlayer & Partial<SrcUser>)[] };
};

async function runHistory(fullGameBoards: Board[]) {
  const history = new Map<string, RunnerName & { days: Set<string> }>();
  for (const game of games) {
    const categories = new Set(fullGameBoards.filter((board) => board.game === game.id).map((board) => board.category));
    let offset = 0;
    while (true) {
      const query = new URLSearchParams({ game: game.id, status: "verified", max: "200", offset: String(offset), embed: "players", orderby: "submitted", direction: "asc" });
      const page = await src<{ data: HistoryRun[]; pagination: { links: { rel: string }[] } }>(`/runs?${query}`);
      for (const run of page.data) {
        const day = (run.date || run.submitted)?.slice(0, 10);
        if (!day || run.level || !categories.has(run.category)) continue;
        for (const player of run.players.data) {
          const id = runnerId(player);
          if (!id) continue;
          const runner = history.get(id) ?? {
            name: player.names?.international ?? player.name ?? id,
            weblink: player.weblink ?? null,
            days: new Set<string>(),
          };
          runner.days.add(day);
          history.set(id, runner);
        }
      }
      if (!page.data.length || !page.pagination.links.some((link) => link.rel === "next")) break;
      offset += page.data.length;
    }
  }
  return history;
}

function sustainedActivity(days: Set<string>, today: string) {
  const currentYear = Number(today.slice(0, 4));
  const years = new Map<number, Map<number, number>>();
  for (const day of days) {
    if (day > today || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(day)) continue;
    const year = Number(day.slice(0, 4));
    const quarter = Math.ceil(Number(day.slice(5, 7)) / 3);
    const quarters = years.get(year) ?? new Map<number, number>();
    quarters.set(quarter, (quarters.get(quarter) ?? 0) + 1);
    years.set(year, quarters);
  }

  return [...years].sort(([left], [right]) => right - left).map(([year, quarters]) => {
    let annual = activityPoints.year;
    for (const count of quarters.values()) {
      annual += activityPoints.quarter + activityPoints.runDayBonus * count / (count + 3);
    }
    return {
      year,
      days: [...quarters.values()].reduce((sum, count) => sum + count, 0),
      quarters: quarters.size,
      points: annual * 0.5 ** ((currentYear - year) / activityPoints.halfLifeYears),
    };
  });
}

async function rebuild(): Promise<Cache> {
  const played = new Map<string, Map<string, CategoryResult>>();
  const names = new Map<string, RunnerName>();
  const fullGameBoards = await boards();
  const list = fullGameBoards.filter((board) => board.platform === "gcn" || board.platform === "pc");
  const [history] = await Promise.all([runHistory(fullGameBoards), pool(list, 4, async (board) => {
    const query = new URLSearchParams({ embed: "players" });
    for (const [variable, value] of board.variables) query.set(`var-${variable}`, value);
    const { data } = await src<{ data: { runs: BoardRun[]; players: { data: SrcUser[] } } }>(
      `/leaderboards/${board.game}/category/${board.category}?${query}`,
    );
    const runs = data.runs.filter(({ run }) => Number.isFinite(run.times.primary_t) && run.times.primary_t > 0);
    const field = new Set(runs.map(({ run }) => JSON.stringify(run.players.map(runnerId).sort()))).size;
    if (field < 4) return;
    const record = runs.reduce((best, { run }) => Math.min(best, run.times.primary_t), Infinity);
    const profiles = new Map(data.players.data.filter((player) => player.names).map((player) => [player.id, player]));

    for (const { run } of runs) {
      const solo = board.mode === "solo" ? performancePoints(board.categoryName, field, record, run.times.primary_t) : 0;
      for (const player of run.players) {
        const id = runnerId(player);
        if (!id) continue;
        const profile = profiles.get(id);
        if (profile || !names.has(id)) {
          names.set(id, { name: profile?.names.international ?? player.name ?? id, weblink: profile?.weblink ?? null });
        }
        const categories = played.get(id) ?? new Map<string, CategoryResult>();
        const previous = categories.get(board.category);
        if (!previous || solo > previous.score || (solo === previous.score && board.label < previous.board)) {
          categories.set(board.category, { category: board.categoryName, board: board.label, field, time: run.times.primary_t, record, runLink: run.weblink, score: solo });
        }
        played.set(id, categories);
      }
    }
  })]);

  const today = new Date().toISOString().slice(0, 10);
  const rows = [...new Set([...played.keys(), ...history.keys()])].map((id) => {
    const results = [...(played.get(id)?.values() ?? [])].sort((left, right) => right.score - left.score || left.category.localeCompare(right.category));
    const weights = [1, 0.35, 0.20];
    const runs = results.filter((result) => result.score > 0).slice(0, weights.length).map((result, index) => ({
      ...result, weight: weights[index], points: result.score * weights[index],
    }));
    const performance = Math.round(runs.reduce((sum, run) => sum + run.points, 0));
    const categories = results.map((result) => ({
      category: result.category, board: result.board, points: result.score > 0 ? participationPoints.solo : participationPoints.coop,
    }));
    const participation = categories.reduce((sum, result) => sum + result.points, 0);
    const past = history.get(id);
    const years = past ? sustainedActivity(past.days, today) : [];
    const activity = Math.round(years.reduce((sum, year) => sum + year.points, 0));
    const known = names.get(id) ?? past;
    return { id, name: known?.name ?? id, weblink: known?.weblink ?? null, performance, participation, activity, total: performance + participation + activity, runs, categories, years };
  });
  const saved = { fetchedAt: Date.now(), rows };
  remember(saved);
  await writeSharedValue("src-performance-v6", JSON.stringify(saved)).catch(() => {});
  return saved;
}

let memory: Cache | null = null;

function remember(saved: Cache) {
  memory = saved;
  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    const temporary = `${cacheFile}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(saved));
    fs.renameSync(temporary, cacheFile);
  } catch { /* Vercel cannot persist files on the server. */ }
}

const fresh = (cache: Cache) => Date.now() - cache.fetchedAt < maxAge;

function readCache(): Cache | null {
  if (memory && fresh(memory)) return memory;
  try {
    const saved = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as Cache;
    if (!memory || saved.fetchedAt > memory.fetchedAt) memory = saved;
  } catch { /* Fall back to memory or shared storage. */ }
  return memory;
}

// Keep a background rebuild alive after the response on Vercel. Outside a request, let it run.
async function inBackground(work: Promise<unknown>) {
  work.catch(() => {});
  try {
    const { after } = await import("next/server");
    after(() => work.catch(() => {}));
  } catch { /* Not inside a request. */ }
}

let pending: Promise<Cache> | null = null;

// Serve the last table, even a stale one, and refresh it in the background.
// Only a deployment with no saved table at all waits for Speedrun.com.
async function srcTable() {
  let cached = readCache();
  if (cached && fresh(cached)) return cached;
  try {
    const shared = await readSharedValue("src-performance-v6");
    const parsed = shared ? JSON.parse(shared) as Cache : null;
    if (parsed?.fetchedAt && Array.isArray(parsed.rows) && (!cached || parsed.fetchedAt > cached.fetchedAt)) {
      memory = cached = parsed;
    }
  } catch { /* Rebuild from Speedrun.com when shared storage is down. */ }
  if (cached && fresh(cached)) return cached;
  pending ??= rebuild().finally(() => { pending = null; });
  if (!cached) return pending;
  await inBackground(pending);
  return cached;
}

const coolestto = "v81k1wrj";
const preferredRaceSeeds = [coolestto, "jn3l56wx"]; // Ellie is next on head-to-head race results.
const gameCubePlatforms = ["4p9z06rn", "lq60qp94"]; // GameCube (including Dolphin) and Wii backwards compatibility.
const pcPlatform = "8gej2n93";
// PC loads are faster. A PC Any% is about two minutes quicker than the same run on GameCube.
export const pcLoadSeconds = 115;

type ComparedRun = { key: string; time: number; anyPercent?: boolean };
type GameCubeRunner = {
  name: string;
  // Solo runs: every main GameCube board, plus PC Any% with its load time added back.
  bests: Map<string, ComparedRun>; recent: Map<string, ComparedRun>;
  coop: Map<string, ComparedRun>; coopRecent: Map<string, ComparedRun>; // co-op Any% as player 1
  days: Set<string>;
};
// Projections and seeding judge runners on what they have run lately.
export const recentWindowDays = 548; // About 18 months.
// A projected entrant's recent pace is within 20% of coolestto's bests.
export const contenderPace = 1.2;
type GameCubeRun = HistoryRun & { values: Record<string, string>; system: { platform: string | null }; times: { primary_t: number } };
type SrcCategory = { id: string; name: string; type: string; miscellaneous: boolean; variables: { data: { id: string; name: string; values: { values: Record<string, { label: string }> } }[] } };

async function seedingCategories(game: string) {
  const { data } = await src<{ data: SrcCategory[] }>(`/games/${game}/categories?embed=variables`, 3600);
  // Miscellaneous boards (No OoB, Glitchless) are too thin to judge pace by.
  const counted = new Set(data.filter((category) => category.type === "per-game" && !category.miscellaneous).map((category) => category.id));
  const anyPercent = new Set(data.filter((category) => category.name === "Any%").map((category) => category.id));
  const ignored = new Set<string>(); // Platform and Solo/Co-op are compared by hand, not by key.
  const coop = new Set<string>();
  for (const variable of data.flatMap((category) => category.variables?.data ?? [])) {
    if (variable.name === "Platform") ignored.add(variable.id);
    if (!variable.name.startsWith("Solo")) continue;
    ignored.add(variable.id);
    for (const [value, info] of Object.entries(variable.values.values)) if (/co-?op/i.test(info.label)) coop.add(`${variable.id}=${value}`);
  }
  return { counted, anyPercent, ignored, coop };
}

function keepFaster(runs: Map<string, ComparedRun>, key: string, time: number, anyPercent: boolean) {
  if (time < (runs.get(key)?.time ?? Infinity)) runs.set(key, { key, time, anyPercent });
}

async function loadGameCubeRunners() {
  const runners = new Map<string, GameCubeRunner>();
  const today = new Date().toISOString().slice(0, 10);
  const since = new Date(Date.now() - recentWindowDays * 86_400_000).toISOString().slice(0, 10);
  const game = games[0].id;
  const { counted, anyPercent, ignored, coop } = await seedingCategories(game);
  await Promise.all([...gameCubePlatforms, pcPlatform].map(async (platform) => {
    let offset = 0;
    while (true) {
      const query = new URLSearchParams({ game, platform, status: "verified", max: "200", offset: String(offset), embed: "players" });
      const page = await src<{ data: GameCubeRun[]; pagination: { links: { rel: string }[] } }>(`/runs?${query}`, 300);
      for (const run of page.data) {
        const raw = run.times.primary_t;
        if (run.level || run.system.platform !== platform || !counted.has(run.category) || !Number.isFinite(raw) || raw <= 0) continue;
        const values = Object.entries(run.values ?? {}).sort();
        const together = run.players.data.length > 1 || values.some(([key, value]) => coop.has(`${key}=${value}`));
        const onGameCube = platform !== pcPlatform;
        if (!(onGameCube && !together) && !anyPercent.has(run.category)) continue;
        const key = `${run.category}:${values.filter(([variable]) => !ignored.has(variable)).map(([variable, value]) => `${variable}=${value}`).join(",")}`;
        const time = onGameCube ? raw : raw + pcLoadSeconds;
        const day = (run.date || run.submitted)?.slice(0, 10);
        const dated = day && day <= today && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
        // In co-op, player 2 gets carried, so only the first-listed runner (player 1) takes the time.
        for (const profile of together ? run.players.data.slice(0, 1) : run.players.data) {
          if (!profile.id || !profile.names) continue;
          const runner = runners.get(profile.id) ?? { name: profile.names.international, bests: new Map(), recent: new Map(), coop: new Map(), coopRecent: new Map(), days: new Set<string>() };
          const [all, recent] = together ? [runner.coop, runner.coopRecent] : [runner.bests, runner.recent];
          keepFaster(all, key, time, anyPercent.has(run.category));
          if (dated) {
            runner.days.add(dated);
            if (dated >= since) keepFaster(recent, key, time, anyPercent.has(run.category));
          }
          runners.set(profile.id, runner);
        }
      }
      if (!page.data.length || !page.pagination.links.some(({ rel }) => rel === "next")) break;
      offset += page.data.length;
    }
  }));
  return runners;
}

let gameCubeCache: { expiresAt: number; runners: Map<string, GameCubeRunner> } | undefined;
let gameCubePending: Promise<Map<string, GameCubeRunner>> | undefined;

async function gameCubeRunners() {
  if (gameCubeCache && gameCubeCache.expiresAt > Date.now()) return gameCubeCache.runners;
  gameCubePending ??= loadGameCubeRunners().then((runners) => {
    gameCubeCache = { expiresAt: Date.now() + 300_000, runners };
    return runners;
  }).catch(() => gameCubeCache?.runners ?? new Map<string, GameCubeRunner>()).finally(() => {
    gameCubePending = undefined;
  });
  return gameCubePending;
}

export function medianRatio(reference: ComparedRun[], player: ComparedRun[]) {
  const times = new Map(reference.map((run) => [run.key, run.time]));
  const ratios = player.flatMap((run) => {
    const theirs = times.get(run.key);
    return theirs ? [run.time / theirs] : [];
  }).sort((left, right) => left - right);
  if (!ratios.length) return null;
  return ratios[Math.floor(ratios.length / 2)];
}

const anyPercentRuns = (runs: Map<string, ComparedRun>) => [...runs.values()].filter((run) => run.anyPercent);

// Best solo Any% (GameCube, or PC plus load time), then co-op Any%.
function anyPercentRatio(reference: ComparedRun[], solo: Map<string, ComparedRun>, coop: Map<string, ComparedRun>) {
  return medianRatio(reference, anyPercentRuns(solo)) ?? medianRatio(reference, anyPercentRuns(coop));
}

function recentRatio(reference: ComparedRun[], runner: GameCubeRunner | undefined) {
  return runner ? anyPercentRatio(reference, runner.recent, runner.coopRecent) : null;
}

// Recent Any% first, then lifetime Any%. Other GameCube boards only judge runners who have never run Any%.
function paceRatio(reference: ComparedRun[], runner: GameCubeRunner | undefined) {
  if (!runner) return null;
  return recentRatio(reference, runner)
    ?? medianRatio(reference, [...runner.recent.values()])
    ?? anyPercentRatio(reference, runner.bests, runner.coop)
    ?? medianRatio(reference, [...runner.bests.values()]);
}

export async function orderSeeds(players: { id: string; srcId?: string; name: string; cup: number }[]) {
  const runners = players.some(({ srcId }) => srcId && !preferredRaceSeeds.includes(srcId))
    ? await gameCubeRunners() : new Map<string, GameCubeRunner>();
  const reference = [...(runners.get(coolestto)?.bests.values() ?? [])];
  const ranked = players.map((player) => {
    const preferred = preferredRaceSeeds.indexOf(player.srcId ?? "");
    const runner = player.srcId ? runners.get(player.srcId) : undefined;
    return { ...player, priority: preferred < 0 ? Infinity : preferred, ratio: paceRatio(reference, runner) };
  });
  ranked.sort((left, right) => {
    if (left.priority !== right.priority) return left.priority - right.priority;
    if (left.ratio == null && right.ratio == null) return right.cup - left.cup || left.name.localeCompare(right.name);
    if (left.ratio == null) return 1;
    if (right.ratio == null) return -1;
    return left.ratio - right.ratio || left.name.localeCompare(right.name);
  });
  return ranked.map((player) => player.id);
}

export const performanceSoftCap = { threshold: 900, excessPercent: 35 };
export const cupScoring = { entry: 10, placementPercent: 50 };
type CupResult = { event: string; name: string; url?: string; placement: number; points: number };

export async function allTime() {
  let table: CareerRow[] = [];
  try {
    table = (await srcTable()).rows;
  } catch { /* Completed Baby Cup results can still be shown. */ }
  const rows = new Map(table.map((row) => {
    const rawPerformance = row.performance;
    const excess = Math.max(0, rawPerformance - performanceSoftCap.threshold);
    const performance = rawPerformance - excess + Math.round(excess * performanceSoftCap.excessPercent / 100);
    return [row.id, { ...row, rawPerformance, performance, total: performance + row.participation + row.activity, cup: 0, cupResults: [] as CupResult[] }];
  }));
  function creditCup(id: string, name: string, srcId: string | undefined, result: Omit<CupResult, "points">) {
    const points = cupScoring.entry + Math.round(placementPoints(result.placement) * cupScoring.placementPercent / 100);
    const row = rows.get(id) ?? {
      id, name, weblink: srcId ? `https://www.speedrun.com/users/${encodeURIComponent(srcId)}` : null,
      rawPerformance: 0, performance: 0, participation: 0, activity: 0, total: 0, cup: 0,
      runs: [], categories: [], years: [], cupResults: [],
    };
    row.cup += points;
    row.total += points;
    row.cupResults.push({ ...result, points });
    rows.set(id, row);
  }

  for (const event of archivedBabyCups) {
    for (const result of event.results) {
      creditCup(result.srcId, result.name, result.srcId, {
        event: event.id, name: event.name, url: event.url, placement: result.placement,
      });
    }
  }

  const data = await readSeason();
  const players = new Map(data.players.map((player) => [player.id, player]));
  for (const event of seasonEvents) {
    for (const result of completedEventResults(data, event.id)) {
      const player = players.get(result.id);
      creditCup(player?.srcId ?? `cup:${result.id}`, player?.srcName ?? player?.name ?? result.id, player?.srcId, {
        event: event.id, name: event.name, placement: result.placement,
      });
    }
  }
  return [...rows.values()].sort((left, right) => right.total - left.total || right.performance - left.performance || left.name.localeCompare(right.name));
}

// The likeliest entrants are contenders with a verified run in the recent
// window, past Baby Cup entrants on their lifetime pace, and anyone who has
// played a qualifier this season.
export async function forecastEntrants(excludedSrcIds: Set<string>, limit: number) {
  const runners = await gameCubeRunners();
  const reference = [...(runners.get(coolestto)?.bests.values() ?? [])];
  const season = new Map<string, { name: string; points: number }>();
  const data = await readSeason();
  const players = new Map(data.players.map((player) => [player.id, player]));
  for (const event of seasonEvents) {
    for (const result of completedEventResults(data, event.id)) {
      const player = players.get(result.id);
      if (!player?.srcId) continue;
      const entry = season.get(player.srcId) ?? { name: player.srcName || player.name, points: 0 };
      entry.points += placementPoints(result.placement);
      season.set(player.srcId, entry);
    }
  }
  const entered = new Set(archivedBabyCups.flatMap((event) => event.results.map((result) => result.srcId)));
  return [...new Set([...runners.keys(), ...season.keys()])].flatMap((srcId) => {
    if (excludedSrcIds.has(srcId)) return [];
    const runner = runners.get(srcId);
    const ratio = entered.has(srcId) ? paceRatio(reference, runner) : recentRatio(reference, runner);
    const played = season.get(srcId);
    if (!played && (ratio === null || ratio > contenderPace)) return [];
    return [{ srcId, name: runner?.name ?? played!.name, cup: played?.points ?? 0, ratio: ratio ?? paceRatio(reference, runner) }];
  }).sort((left, right) => (left.ratio ?? Infinity) - (right.ratio ?? Infinity) || right.cup - left.cup || left.name.localeCompare(right.name))
    .slice(0, Math.max(0, limit));
}
