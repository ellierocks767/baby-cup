const cache = { revalidate: 30 };

async function json<T>(url: string): Promise<T> {
  const response = await fetch(url, { next: cache, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Upstream HTTP ${response.status}`);
  return response.json();
}

type LiveRun = {
  user: string;
  login: string;
  game: string;
  category: string;
  currentlyStreaming: boolean;
};

export async function loadStreams() {
  try {
    const runs = await json<LiveRun[]>("https://therun.gg/api/live");
    const streams = new Map<string, LiveRun>();
    for (const run of runs) {
      if (run.game === "LEGO Star Wars: The Video Game" && run.currentlyStreaming === true && /^[a-z0-9_]+$/i.test(run.login)) {
        streams.set(run.login.toLowerCase(), run);
      }
    }
    return { state: "ready" as const, streams: [...streams.values()] };
  } catch {
    return { state: "unavailable" as const };
  }
}
