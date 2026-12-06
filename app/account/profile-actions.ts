"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

export type ProfileState = { error?: string; saved?: boolean } | null;

export async function updateProfileAction(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { error: "Sign in again to change your details." };

  const firstName = String(formData.get("firstName") ?? "").trim().slice(0, 60);
  const lastName = String(formData.get("lastName") ?? "").trim().slice(0, 60);
  if (!firstName || !lastName) return { error: "Enter both your first and last name." };

  await db.update(users).set({ name: `${firstName} ${lastName}` }).where(eq(users.id, userId));
  revalidatePath("/", "layout");
  return { saved: true };
}
