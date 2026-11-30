"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "crypto";
import { grantAdmin, isAdmin } from "../../lib/auth";
import { addEntrant, deleteBracket, disqualify, generateBracket, moveSeed, recordForfeit, removeEntrant, setRegistration, setSeedLock, setWinner, undoMatch } from "../../lib/store";

function fail(message: string): never {
  redirect(`/admin?error=${encodeURIComponent(message)}`);
}

async function organizer() {
  if (!(await isAdmin())) fail("Log in again");
}

function refresh() {
  revalidatePath("/");
  revalidatePath("/bracket");
  revalidatePath("/admin");
  revalidatePath("/me");
}

export async function login(formData: FormData) {
  const expected = process.env.ADMIN_PASSWORD;
  const given = String(formData.get("password") ?? "");
  if (!expected || expected.length !== given.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(given))) fail("Wrong password");
  await grantAdmin();
  redirect("/admin");
}

export async function addPlayer(formData: FormData) {
  await organizer();
  try {
    await addEntrant(String(formData.get("eventId")), String(formData.get("name") ?? ""));
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not add that player");
  }
  refresh();
}

export async function dropPlayer(formData: FormData) {
  await organizer();
  try {
    await removeEntrant(String(formData.get("eventId")), String(formData.get("playerId")));
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not remove that player");
  }
  refresh();
}

export async function registration(formData: FormData) {
  await organizer();
  try {
    await setRegistration(String(formData.get("eventId")), formData.get("open") === "yes");
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not change registration");
  }
  refresh();
}

export async function generate(formData: FormData) {
  await organizer();
  try {
    await generateBracket(String(formData.get("eventId")));
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not generate the bracket");
  }
  refresh();
}

export async function reorder(formData: FormData) {
  await organizer();
  try {
    await moveSeed(String(formData.get("eventId")), String(formData.get("playerId")), formData.get("direction") === "up" ? -1 : 1);
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not change the seeds");
  }
  refresh();
}

export async function changeSeedLock(formData: FormData) {
  await organizer();
  try {
    await setSeedLock(String(formData.get("eventId")), String(formData.get("playerId")),
      formData.get("operation") === "unlock" ? null : Number(formData.get("seed")));
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not change that seed lock");
  }
  refresh();
}

export async function clear(formData: FormData) {
  await organizer();
  await deleteBracket(String(formData.get("eventId")));
  refresh();
}

export async function decide(formData: FormData) {
  await organizer();
  try {
    await setWinner(String(formData.get("eventId")), String(formData.get("matchId")), String(formData.get("winnerId")));
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not record that match");
  }
  refresh();
}

export async function forfeit(formData: FormData) {
  await organizer();
  try {
    await recordForfeit(String(formData.get("eventId")), String(formData.get("matchId")), String(formData.get("winnerId")));
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not record that forfeit");
  }
  refresh();
}

export async function undo(formData: FormData) {
  await organizer();
  await undoMatch(String(formData.get("eventId")), String(formData.get("matchId")));
  refresh();
}

export async function dq(formData: FormData) {
  await organizer();
  try {
    await disqualify(String(formData.get("eventId")), String(formData.get("playerId")));
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not disqualify that player");
  }
  refresh();
}
