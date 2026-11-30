import { playerCookie } from "../../../lib/auth";
import { confirmRaceTime, finishRace, forfeitRace, raceSnapshot, setReady } from "../../../lib/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const eventId = url.searchParams.get("event") ?? "";
  const matchId = url.searchParams.get("match") ?? "";
  const id = await playerCookie();
  const snapshot = await raceSnapshot(eventId, matchId, id);
  if (!snapshot) {
    return Response.json({ error: "That race is not open to you" }, { status: 403 });
  }
  return Response.json(snapshot);
}

export async function POST(request: Request) {
  const id = await playerCookie();
  if (!id) return Response.json({ error: "Log in" }, { status: 401 });
  const body = await request.json() as { event?: string; match?: string; action?: string; goAt?: number; time?: string };
  try {
    if (body.action === "ready") await setReady(body.event ?? "", body.match ?? "", id, true);
    else if (body.action === "unready") await setReady(body.event ?? "", body.match ?? "", id, false);
    else if (body.action === "finish") await finishRace(body.event ?? "", body.match ?? "", id);
    else if (body.action === "confirm") await confirmRaceTime(body.event ?? "", body.match ?? "", id, body.goAt, body.time);
    else if (body.action === "forfeit") await forfeitRace(body.event ?? "", body.match ?? "", id);
    else return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not update the race" }, { status: 400 });
  }
  const snapshot = await raceSnapshot(body.event ?? "", body.match ?? "", id);
  return Response.json(snapshot);
}
