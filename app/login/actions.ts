"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { clearPlayer, grantPlayer } from "../../lib/auth";
import { loginAccount, registerAccount } from "../../lib/store";

function fail(message: string): never {
  redirect(`/login?error=${encodeURIComponent(message)}`);
}

export async function createAccount(formData: FormData) {
  const name = String(formData.get("name") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password !== String(formData.get("confirm") ?? "")) fail("Those passwords do not match");
  try {
    await grantPlayer(await registerAccount(name, password));
  } catch (error) {
    fail(error instanceof Error ? error.message : "Could not create that account");
  }
  revalidatePath("/");
  redirect("/me");
}

export async function enter(formData: FormData) {
  const id = await loginAccount(String(formData.get("name") ?? ""), String(formData.get("password") ?? ""));
  if (!id) fail("That name or password is wrong");
  await grantPlayer(id);
  revalidatePath("/");
  redirect("/me");
}

export async function logout() {
  await clearPlayer();
  revalidatePath("/");
  redirect("/");
}
