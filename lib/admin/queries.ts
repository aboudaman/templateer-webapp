import { count, desc, eq, gte, ilike, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { accounts, aiDraftLogs, contactMessages, subscriptions, users } from "@/lib/db/schema";
import { adminEmailsFromEnv, isManualCustomer } from "@/lib/usage";

export const PAGE_SIZE = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function startOfMonthIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export interface AdminStats {
  totalUsers: number;
  newLast7Days: number;
  newLast30Days: number;
  unlimitedUsers: number;
  admins: number;
  aiDraftsThisMonth: number;
  messages: number;
}

export async function getStats(): Promise<AdminStats> {
  const day = 86_400_000;
  const since = (days: number) => new Date(Date.now() - days * day);
  const monthStart = new Date(startOfMonthIso());
  const [[total], [week], [month], [subs], [admins], [drafts], [msgs]] = await Promise.all([
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(users).where(gte(users.createdAt, since(7))),
    db.select({ n: count() }).from(users).where(gte(users.createdAt, since(30))),
    db.select({ n: count() }).from(subscriptions).where(eq(subscriptions.status, "active")),
    db.select({ n: count() }).from(users).where(eq(users.role, "admin")),
    db.select({ n: count() }).from(aiDraftLogs).where(gte(aiDraftLogs.createdAt, monthStart)),
    db.select({ n: count() }).from(contactMessages),
  ]);
  return {
    totalUsers: total.n,
    newLast7Days: week.n,
    newLast30Days: month.n,
    unlimitedUsers: subs.n,
    admins: admins.n,
    aiDraftsThisMonth: drafts.n,
    messages: msgs.n,
  };
}

export type PlanLabel = "Admin" | "Unlimited" | "Unlimited (given)" | "Past due" | "Canceled" | "Free";

export function planLabel(row: { role: string; email: string; status: string | null; customer: string | null }): PlanLabel {
  if (row.role === "admin" || adminEmailsFromEnv().includes(row.email.toLowerCase())) return "Admin";
  if (row.status === "active") return isManualCustomer(row.customer) ? "Unlimited (given)" : "Unlimited";
  if (row.status === "past_due") return "Past due";
  if (row.status === "canceled") return "Canceled";
  return "Free";
}

const draftsThisMonth = () =>
  sql<number>`(select count(*)::int from ${aiDraftLogs} where ${aiDraftLogs.userId} = ${users.id} and ${aiDraftLogs.createdAt} >= ${startOfMonthIso()}::timestamp)`;

const hasGoogle = sql<boolean>`exists (select 1 from ${accounts} where ${accounts.userId} = ${users.id} and ${accounts.provider} = 'google')`;

export interface AdminUserRow {
  id: string;
  name: string | null;
  email: string;
  role: string;
  createdAt: Date;
  hasPassword: boolean;
  hasGoogle: boolean;
  plan: PlanLabel;
  /** Has an active Unlimited subscription (paid through Stripe or given by an admin). */
  subscribed: boolean;
  draftsThisMonth: number;
}

export async function listUsers(q: string, page: number): Promise<{ rows: AdminUserRow[]; total: number }> {
  const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const where = q ? or(ilike(users.email, pattern), ilike(users.name, pattern)) : undefined;

  const [rows, [totalRow]] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
        hasPassword: sql<boolean>`${users.passwordHash} is not null`,
        hasGoogle,
        status: subscriptions.status,
        customer: subscriptions.stripeCustomerId,
        drafts: draftsThisMonth(),
      })
      .from(users)
      .leftJoin(subscriptions, eq(subscriptions.userId, users.id))
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(PAGE_SIZE)
      .offset((Math.max(1, page) - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(users).where(where),
  ]);

  return {
    total: totalRow.n,
    rows: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      createdAt: r.createdAt,
      hasPassword: r.hasPassword,
      hasGoogle: r.hasGoogle,
      plan: planLabel(r),
      subscribed: r.status === "active",
      draftsThisMonth: Number(r.drafts),
    })),
  };
}

export interface AdminUserDetail extends AdminUserRow {
  emailFromEnv: boolean;
  subscriptionStatus: string | null;
  stripeManaged: boolean;
  currentPeriodEnd: Date | null;
  givenByAdmin: boolean;
  recentDrafts: Array<{ templateId: string; createdAt: Date }>;
  totalDrafts: number;
}

export async function getUserDetail(id: string): Promise<AdminUserDetail | null> {
  if (!UUID.test(id)) return null;
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
      hasPassword: sql<boolean>`${users.passwordHash} is not null`,
      hasGoogle,
      status: subscriptions.status,
      customer: subscriptions.stripeCustomerId,
      periodEnd: subscriptions.currentPeriodEnd,
      drafts: draftsThisMonth(),
    })
    .from(users)
    .leftJoin(subscriptions, eq(subscriptions.userId, users.id))
    .where(eq(users.id, id))
    .limit(1);
  if (!row) return null;

  const [recentDrafts, [total]] = await Promise.all([
    db
      .select({ templateId: aiDraftLogs.templateId, createdAt: aiDraftLogs.createdAt })
      .from(aiDraftLogs)
      .where(eq(aiDraftLogs.userId, id))
      .orderBy(desc(aiDraftLogs.createdAt))
      .limit(10),
    db.select({ n: count() }).from(aiDraftLogs).where(eq(aiDraftLogs.userId, id)),
  ]);

  const manual = isManualCustomer(row.customer);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.createdAt,
    hasPassword: row.hasPassword,
    hasGoogle: row.hasGoogle,
    plan: planLabel(row),
    subscribed: row.status === "active",
    draftsThisMonth: Number(row.drafts),
    emailFromEnv: adminEmailsFromEnv().includes(row.email.toLowerCase()),
    subscriptionStatus: row.status,
    stripeManaged: Boolean(row.customer) && !manual,
    currentPeriodEnd: row.periodEnd,
    givenByAdmin: manual && row.status === "active",
    recentDrafts,
    totalDrafts: total.n,
  };
}

export async function listMessages() {
  return db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(200);
}
