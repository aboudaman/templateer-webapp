import { and, eq, gte, ne } from "drizzle-orm";
import { db } from "./db";
import { subscriptions, aiDraftLogs, users } from "./db/schema";

/** AI drafts a subscriber can generate each calendar month (admins are exempt). */
export const SUBSCRIBER_AI_DRAFTS_PER_MONTH = 50;
/** AI drafts a signed-in person without a subscription gets in total, to try it once. */
export const FREE_AI_DRAFTS_TOTAL = 1;

/** Emails listed in ADMIN_EMAILS (comma-separated, set in .env.local and Vercel). Lower-cased. */
export function adminEmailsFromEnv(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Admins get every paid feature and no AI draft limit, and can open /admin.
 * A user is an admin if their email is in ADMIN_EMAILS, or their role is 'admin' in the database.
 */
export async function isAdmin(userId: string): Promise<boolean> {
  const [row] = await db.select({ role: users.role, email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
  if (!row) return false;
  return row.role === "admin" || adminEmailsFromEnv().includes(row.email.toLowerCase());
}

/** Marks an Pro plan given by an admin instead of bought through Stripe. */
export const MANUAL_CUSTOMER = "manual";
export function isManualCustomer(stripeCustomerId: string | null | undefined): boolean {
  return stripeCustomerId === MANUAL_CUSTOMER;
}

/** True when the user has a real Stripe customer, so "Manage billing" has something to open. */
export async function hasStripeBilling(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ stripeCustomerId: subscriptions.stripeCustomerId })
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);
  return Boolean(row) && !isManualCustomer(row.stripeCustomerId);
}

export async function isActiveSubscriber(userId: string): Promise<boolean> {
  if (await isAdmin(userId)) return true;

  const [row] = await db
    .select({ status: subscriptions.status })
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);
  return row?.status === "active";
}

function startOfCurrentMonth(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

/** Small AI suggestions (a bullet or a summary fix) are logged under this id and do not use up a draft. */
export const SUGGESTION_LOG_ID = "resume-suggest";
export const SUBSCRIBER_SUGGESTIONS_PER_MONTH = 200;

export async function countAiDraftsThisMonth(userId: string): Promise<number> {
  const rows = await db
    .select({ id: aiDraftLogs.id })
    .from(aiDraftLogs)
    .where(and(eq(aiDraftLogs.userId, userId), ne(aiDraftLogs.templateId, SUGGESTION_LOG_ID), gte(aiDraftLogs.createdAt, startOfCurrentMonth())));
  return rows.length;
}

export async function countSuggestionsThisMonth(userId: string): Promise<number> {
  const rows = await db
    .select({ id: aiDraftLogs.id })
    .from(aiDraftLogs)
    .where(and(eq(aiDraftLogs.userId, userId), eq(aiDraftLogs.templateId, SUGGESTION_LOG_ID), gte(aiDraftLogs.createdAt, startOfCurrentMonth())));
  return rows.length;
}

export async function logAiDraft(userId: string, templateId: string): Promise<void> {
  await db.insert(aiDraftLogs).values({ userId, templateId });
}

export async function countAiDraftsTotal(userId: string): Promise<number> {
  const rows = await db
    .select({ id: aiDraftLogs.id })
    .from(aiDraftLogs)
    .where(and(eq(aiDraftLogs.userId, userId), ne(aiDraftLogs.templateId, SUGGESTION_LOG_ID)));
  return rows.length;
}

/** What the plan allows: drafts used so far and the limit that applies to this person. */
export async function aiDraftUsage(userId: string): Promise<{ subscribed: boolean; used: number; limit: number }> {
  const subscribed = await isActiveSubscriber(userId);
  return subscribed
    ? { subscribed, used: await countAiDraftsThisMonth(userId), limit: SUBSCRIBER_AI_DRAFTS_PER_MONTH }
    : { subscribed, used: await countAiDraftsTotal(userId), limit: FREE_AI_DRAFTS_TOTAL };
}

/**
 * The single check the AI draft routes call before generating.
 * Returns null if the request may proceed, or an error message if the limit has been hit.
 * Admins have no limit.
 */
export async function checkAiDraftAllowance(userId: string): Promise<string | null> {
  if (await isAdmin(userId)) return null;

  const { subscribed, used, limit } = await aiDraftUsage(userId);
  if (used < limit) return null;
  return subscribed
    ? `You've used your ${limit} drafts from Sophie for this month. They reset at the start of next month. You can still fill in the form by hand.`
    : "You've used your free draft from Sophie. Subscribe to download your documents and get " +
        `${SUBSCRIBER_AI_DRAFTS_PER_MONTH} drafts a month from Sophie. You can still fill in the form by hand and preview it.`;
}
