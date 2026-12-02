import {
  pgTable, text, timestamp, primaryKey, integer, uuid, jsonb, index,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import type { InvoiceProfile } from "../invoice/types";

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
  // Our own addition: only set for accounts created via email+password
  // registration. Null for anyone who signed up via Google/GitHub — the
  // Credentials provider's authorize() treats a null hash as "this email
  // isn't a password account" rather than attempting a comparison.
  passwordHash: text("password_hash"),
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

// Saved clients for the invoice tools (Unlimited plan). One row per client.
export const invoiceClients = pgTable(
  "invoice_clients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email").notNull().default(""),
    address: text("address").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("invoice_clients_user_idx").on(t.userId)]
);

// One row per user: automatic invoice numbering plus their saved business details.
export const invoiceSettings = pgTable("invoice_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  prefix: text("prefix").notNull().default("INV-"),
  nextNumber: integer("next_number").notNull().default(1),
  profile: jsonb("profile").$type<InvoiceProfile>(),
  // The subscriber's saved invoice logo, as a small data URL (PNG or JPEG, resized in the browser).
  logo: text("logo"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Messages sent from the public contact form. Stored first, so nothing is lost
// even if the optional email notification fails or isn't configured yet.
export const contactMessages = pgTable(
  "contact_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    subject: text("subject").notNull().default(""),
    message: text("message").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("contact_messages_created_idx").on(t.createdAt)]
);
