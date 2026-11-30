import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RaceRoom } from "../../../../components/race-room";
import { playerCookie } from "../../../../lib/auth";
import { raceSnapshot } from "../../../../lib/store";

export const metadata: Metadata = { title: "Race room | Baby Cup" };
export const dynamic = "force-dynamic";

export default async function RacePage({ params }: { params: Promise<{ eventId: string; matchId: string }> }) {
  const { eventId, matchId } = await params;
  const snapshot = await raceSnapshot(eventId, matchId, await playerCookie());
  if (!snapshot) notFound();
  return (
    <main className="wrap section race-page">
      <p className="back-link"><Link href="/bracket">← Bracket</Link></p>
      <h1>Race room</h1>
      <RaceRoom eventId={eventId} matchId={matchId} />
    </main>
  );
}
