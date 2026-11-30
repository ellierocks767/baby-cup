import { qualifiers, standings, type Result } from "./season";

const game = "LEGO Star Wars: The Video Game";
const cache = { revalidate: 120 };

async function json<T>(url: string, options: RequestInit & { next?: typeof cache }): Promise<T> {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Upstream HTTP ${response.status}`);
  return response.json();
}

type StandingPage = {
  data?: {
    event?: {
      state: string;
      standings: {
        pageInfo: { totalPages: number };
        nodes: { placement: number; entrant: { participants: { user: { id: string } | null; gamerTag: string }[] } }[];
      };
    };
  };
  errors?: unknown[];
};

async function results(slug: string, token: string) {
  const entries: Result[] = [];
  const users = new Set<string>();
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page++) {
    const result = await json<StandingPage>("https://api.start.gg/gql/alpha", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        variables: { slug, page },
        query: `query Qualifier($slug: String!, $page: Int!) {
          event(slug: $slug) {
            state
            standings(query: {page: $page, perPage: 50}) {
              pageInfo { totalPages }
              nodes { placement entrant { participants { gamerTag user { id } } } }
            }
          }
        }`,
      }),
      next: cache,
    });
    const event = result.data?.event;
    if (result.errors?.length || !event) throw new Error("Could not load start.gg event");
    if (event.state !== "COMPLETED") return null;
    totalPages = event.standings.pageInfo.totalPages;
    for (const { placement, entrant } of event.standings.nodes) {
      const runner = entrant.participants[0];
      const id = runner?.user?.id;
      if (entrant.participants.length !== 1 || !id || users.has(id) || !Number.isInteger(placement) || placement < 1) {
        throw new Error("Standings require unique start.gg accounts and valid solo placements");
      }
      users.add(id);
      entries.push({ id, name: runner.gamerTag, placement });
    }
  }
  return entries;
}

export async function loadStandings() {
  const token = process.env.STARTGG_TOKEN;
  const slugs = qualifiers.flatMap(({ slug }) => slug ? [slug] : []);
  if (!token || !slugs.length) return { state: "pending" as const };
  try {
    const events = await Promise.all([...new Set(slugs)].map((slug) => results(slug, token)));
    return { state: "ready" as const, rows: standings(events.filter((event) => event !== null)) };
  } catch {
    return { state: "unavailable" as const };
  }
}

type Stream = { id: string; user_name: string; user_login: string; title: string; tags: string[]; viewer_count: number };

export async function loadStreams() {
  const clientId = process.env.TWITCH_CLIENT_ID;
  const secret = process.env.TWITCH_CLIENT_SECRET;
  if (!clientId || !secret) return { state: "pending" as const };
  try {
    const token = await json<{ access_token: string }>("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({ client_id: clientId, client_secret: secret, grant_type: "client_credentials" }),
      next: { revalidate: 3600 },
    });
    const options = { headers: { "Client-Id": clientId, Authorization: `Bearer ${token.access_token}` }, next: cache };
    const gameId = process.env.TWITCH_GAME_ID || (await json<{ data: { id: string }[] }>(
      `https://api.twitch.tv/helix/games?name=${encodeURIComponent(game)}`, options,
    )).data[0]?.id;
    if (!gameId) throw new Error("Twitch category unavailable");

    const streams: Stream[] = [];
    let after = "";
    do {
      const params = new URLSearchParams({ game_id: gameId, first: "100" });
      if (after) params.set("after", after);
      const page = await json<{ data: Stream[]; pagination: { cursor?: string } }>(
        `https://api.twitch.tv/helix/streams?${params}`, options,
      );
      streams.push(...page.data.filter(({ title, tags }) => /speed[\s-]*run/i.test([title, ...tags].join(" "))));
      after = page.pagination.cursor ?? "";
    } while (after);
    return { state: "ready" as const, streams: [...new Map(streams.map((stream) => [stream.id, stream])).values()] };
  } catch {
    return { state: "unavailable" as const };
  }
}
