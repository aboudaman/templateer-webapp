import {
  pgTable, text, timestamp, primaryKey, integer, boolean, uuid,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";

/**
 * Tables below `users` through `verificationTokens` follow the exact shape
 * Auth.js's Drizzle adapter expects — see
 * https://authjs.dev/getting-started/adapters/drizzle. Don't rename columns
 * here without checking that doc; the adapter reads/writes these directly.
 */

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name"),
  email: text("email").unique().notNull(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  // Our own addition: not part of the Auth.js contract. Gates the future
  // admin page — set manually in the database for whichever account should
  // have it, there is no self-service way to become an admin.
  role: text("role").notNull().default("user"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: uuid("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => [
    primaryKey({ columns: [account.provider, account.providerAccountId] }),
  ]
);

export const sessions = pgTable("sessions", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: uuid("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token] })]
);

/**
 * Our own tables (not part of the Auth.js contract) start here.
 */

// One row per user — created the first time they interact with billing.
// Absence of a row, or status !== "active", both mean "treat as free tier".
export const subscriptions = pgTable("subscriptions", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  stripeCustomerId: text("stripe_customer_id").notNull(),
  stripeSubscriptionId: text("stripe_subscription_id"),
  status: text("status").notNull().default("free"), // free | active | past_due | canceled
  currentPeriodEnd: timestamp("current_period_end", { mode: "date" }),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// One row per AI-assisted draft call. Counting rows for the current
// calendar month (per user) is the free-tier limit — see lib/usage.ts.
// Keeping a full log (rather than a running counter) also gives the future
// admin page a real usage timeline for free, and sidesteps any
// increment-race-condition subtlety a counter column would have.
export const aiDraftLogs = pgTable("ai_draft_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  templateId: text("template_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
