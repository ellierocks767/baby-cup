"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canVerifySpeedrunProfile, verifySpeedrunProfile } from "../../lib/src-verification";
import { playerCookie } from "../../lib/auth";
import { castVote, linkSpeedrun, registerFor, unlinkSpeedrun, withdraw } from "../../lib/store";

function fail(message: string): never {
  redirect(`/me?error=${encodeURIComponent(message)}`);
}

async function playerId() {
  const id = await playerCookie();
  if (!id) fail("Log in again");
  return id;
}

function refresh() {
  revalidatePath("/", "layout");
  revalidatePath("/me");
  revalidatePath("/bracket");
  revalidatePath("/admin");
}

export async function enterEvent(formData: FormData) {
  const id = await playerId();
  try {
    await registerFor(String(formData.get("eventId")), id);
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not register");
  }
  refresh();
}

export async function leaveEvent(formData: FormData) {
  const id = await playerId();
  try {
    await withdraw(String(formData.get("eventId")), id);
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not withdraw");
  }
  refresh();
}

export async function connectSrc(formData: FormData) {
  const id = await playerId();
  if (!await canVerifySpeedrunProfile()) fail("Open Baby Cup over HTTPS to verify your Speedrun.com profile");
  try {
    const profile = await verifySpeedrunProfile(String(formData.get("apiKey") ?? "").trim());
    await linkSpeedrun(id, profile.id, profile.name);
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not link that user");
  }
  refresh();
}

export async function disconnectSrc() {
  const id = await playerId();
  await unlinkSpeedrun(id);
  refresh();
}

export async function markWinner(formData: FormData) {
  const id = await playerId();
  try {
    await castVote(String(formData.get("eventId")), String(formData.get("matchId")), id, String(formData.get("winnerId")));
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not mark that match");
  }
  refresh();
}
