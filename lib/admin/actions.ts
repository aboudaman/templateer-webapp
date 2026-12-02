"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { contactMessages, subscriptions, users } from "@/lib/db/schema";
import { MANUAL_CUSTOMER, isManualCustomer } from "@/lib/usage";
import { requireAdmin } from "./auth";

/*
 * Every action re-checks that the caller is an admin (the pages being hidden is not enough)
 * and reports back through a ?notice= or ?error= message on the page it returns to.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function back(id: string, kind: "notice" | "error", message: string): never {
  revalidatePath("/admin");
  revalidatePath(`/admin/users/${id}`);
  redirect(`/admin/users/${id}?${kind}=${encodeURIComponent(message)}`);
}

function userIdFrom(formData: FormData): string {
  const id = String(formData.get("userId") ?? "");
  if (!UUID.test(id)) redirect("/admin");
  return id;
}

export async function setUserRole(formData: FormData) {
  const admin = await requireAdmin();
  const id = userIdFrom(formData);
  const role = formData.get("role") === "admin" ? "admin" : "user";

  if (id === admin.userId) back(id, "error", "You can't change your own role.");
  await db.update(users).set({ role }).where(eq(users.id, id));
  back(id, "notice", role === "admin" ? "Made an admin." : "Removed as an admin.");
}

export async function grantUnlimited(formData: FormData) {
  await requireAdmin();
  const id = userIdFrom(formData);

  const [existing] = await db.select().from(subscriptions).where(eq(subscriptions.userId, id)).limit(1);
  if (existing && !isManualCustomer(existing.stripeCustomerId)) {
    back(id, "error", "This person has a Stripe subscription record. Manage it in Stripe instead.");
  }
  if (existing) {
    await db.update(subscriptions).set({ status: "active", updatedAt: new Date() }).where(eq(subscriptions.userId, id));
  } else {
    await db.insert(subscriptions).values({ userId: id, stripeCustomerId: MANUAL_CUSTOMER, status: "active" });
  }
  back(id, "notice", "Unlimited plan given, with no payment.");
}

export async function revokeUnlimited(formData: FormData) {
  await requireAdmin();
  const id = userIdFrom(formData);
  // Only plans given by an admin can be removed here; real Stripe subscriptions are managed in Stripe.
  await db
    .delete(subscriptions)
    .where(and(eq(subscriptions.userId, id), eq(subscriptions.stripeCustomerId, MANUAL_CUSTOMER)));
  back(id, "notice", "Given Unlimited plan removed.");
}

export async function deleteUser(formData: FormData) {
  const admin = await requireAdmin();
  const id = userIdFrom(formData);
  const typed = String(formData.get("confirmEmail") ?? "").trim().toLowerCase();

  const [target] = await db
    .select({ email: users.email, status: subscriptions.status, customer: subscriptions.stripeCustomerId })
    .from(users)
    .leftJoin(subscriptions, eq(subscriptions.userId, users.id))
    .where(eq(users.id, id))
    .limit(1);
  if (!target) redirect("/admin");

  if (id === admin.userId) back(id, "error", "You can't delete your own account here.");
  if (typed !== target.email.toLowerCase()) back(id, "error", "The email you typed doesn't match, so nothing was deleted.");
  if (target.status === "active" && !isManualCustomer(target.customer)) {
    back(id, "error", "This person has an active Stripe subscription. Cancel it in Stripe first, so they aren't charged after deletion.");
  }

  // Cascades to their sign-in accounts, plan, draft log and saved invoice data.
  await db.delete(users).where(eq(users.id, id));
  revalidatePath("/admin");
  redirect(`/admin?notice=${encodeURIComponent(`Deleted ${target.email} and their data.`)}`);
}

export async function deleteMessage(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("messageId") ?? "");
  if (UUID.test(id)) await db.delete(contactMessages).where(eq(contactMessages.id, id));
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  redirect("/admin/messages");
}
