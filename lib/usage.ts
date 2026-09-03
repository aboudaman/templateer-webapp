import { and, eq, gte } from "drizzle-orm";
import { db } from "./db";
import { subscriptions, aiDraftLogs } from "./db/schema";

export const FREE_AI_DRAFTS_PER_MONTH = 3;

export async function isActiveSubscriber(userId: string): Promise<boolean> {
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

export async function countAiDraftsThisMonth(userId: string): Promise<number> {
  const rows = await db
    .select({ id: aiDraftLogs.id })
    .from(aiDraftLogs)
    .where(and(eq(aiDraftLogs.userId, userId), gte(aiDraftLogs.createdAt, startOfCurrentMonth())));
  return rows.length;
}

export async function logAiDraft(userId: string, templateId: string): Promise<void> {
  await db.insert(aiDraftLogs).values({ userId, templateId });
}

/**
 * The single check /api/draft calls before doing an AI generation.
 * Returns null if the request may proceed, or an error message if the
 * free-tier limit has been hit.
 */
export async function checkAiDraftAllowance(userId: string): Promise<string | null> {
  if (await isActiveSubscriber(userId)) return null;

  const used = await countAiDraftsThisMonth(userId);
  if (used >= FREE_AI_DRAFTS_PER_MONTH) {
    return `You've used your ${FREE_AI_DRAFTS_PER_MONTH} free AI drafts this month. Upgrade for unlimited, or fill the form in manually — that's always free.`;
  }
  return null;
}
