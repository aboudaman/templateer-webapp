import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { invoiceClients, invoiceSettings } from "../db/schema";
import { formatInvoiceNumber, type InvoiceProfile, type InvoiceTools, type SavedClient } from "./types";
import { isKnownCurrency } from "./currencies";
import { accentOf, styleOf } from "./palette";

const DEFAULT_PREFIX = "INV-";
const MAX_CLIENTS = 500;
const MAX_LOGO_CHARS = 450_000;
const LOGO_PATTERN = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function getInvoiceTools(userId: string): Promise<InvoiceTools> {
  const [clients, [settings]] = await Promise.all([
    db
      .select({ id: invoiceClients.id, name: invoiceClients.name, email: invoiceClients.email, address: invoiceClients.address })
      .from(invoiceClients)
      .where(eq(invoiceClients.userId, userId))
      .orderBy(invoiceClients.name),
    db.select().from(invoiceSettings).where(eq(invoiceSettings.userId, userId)).limit(1),
  ]);
  const prefix = settings?.prefix ?? DEFAULT_PREFIX;
  const nextNumber = settings?.nextNumber ?? 1;
  return {
    clients,
    prefix,
    nextNumber,
    nextInvoiceNumber: formatInvoiceNumber(prefix, nextNumber),
    profile: settings?.profile ?? null,
    logo: settings?.logo ?? null,
  };
}

/** Creates a client, or updates the one with this id. Returns null if the id isn't theirs. */
export async function saveClient(
  userId: string,
  input: { id?: string; name?: unknown; email?: unknown; address?: unknown }
): Promise<SavedClient | null> {
  const name = clean(input.name, 200);
  if (!name) throw new Error("A client needs a name.");
  const values = { name, email: clean(input.email, 200), address: clean(input.address, 1000), updatedAt: new Date() };

  if (input.id) {
    const [row] = await db
      .update(invoiceClients)
      .set(values)
      .where(and(eq(invoiceClients.id, input.id), eq(invoiceClients.userId, userId)))
      .returning({ id: invoiceClients.id, name: invoiceClients.name, email: invoiceClients.email, address: invoiceClients.address });
    return row ?? null;
  }

  const existing = await db.select({ id: invoiceClients.id }).from(invoiceClients).where(eq(invoiceClients.userId, userId));
  if (existing.length >= MAX_CLIENTS) throw new Error("You've reached the limit of saved clients. Delete one to add another.");
  const [row] = await db
    .insert(invoiceClients)
    .values({ userId, ...values })
    .returning({ id: invoiceClients.id, name: invoiceClients.name, email: invoiceClients.email, address: invoiceClients.address });
  return row;
}

export async function deleteClient(userId: string, id: string): Promise<void> {
  await db.delete(invoiceClients).where(and(eq(invoiceClients.id, id), eq(invoiceClients.userId, userId)));
}

function cleanProfile(raw: unknown): InvoiceProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const from = (p.from && typeof p.from === "object" ? p.from : {}) as Record<string, unknown>;
  const rate = Number(p.taxRatePercent);
  return {
    from: {
      name: clean(from.name, 200),
      email: clean(from.email, 200),
      address: clean(from.address, 1000),
      phone: clean(from.phone, 60),
      taxId: clean(from.taxId, 60),
      registrationNumber: clean(from.registrationNumber, 60),
    },
    paymentDetails: clean(p.paymentDetails, 2000),
    currency: isKnownCurrency(p.currency) ? String(p.currency).toUpperCase() : "USD",
    paymentTerms: clean(p.paymentTerms, 80),
    taxLabel: clean(p.taxLabel, 40) || "Tax",
    taxRatePercent: Number.isFinite(rate) ? Math.min(100, Math.max(0, rate)) : 0,
    design: p.design
      ? { style: styleOf(p.design) === "formal" ? "Formal" : "Clean", accentColor: `#${accentOf(p.design)}` }
      : undefined,
  };
}

async function ensureSettings(userId: string) {
  await db.insert(invoiceSettings).values({ userId }).onConflictDoNothing();
}

/** Updates numbering (prefix, next number) and/or the saved business details. */
export async function saveSettings(
  userId: string,
  patch: { prefix?: unknown; nextNumber?: unknown; profile?: unknown; logo?: unknown }
): Promise<void> {
  await ensureSettings(userId);
  const set: Partial<typeof invoiceSettings.$inferInsert> = { updatedAt: new Date() };

  if (typeof patch.prefix === "string") set.prefix = clean(patch.prefix, 20);
  if (patch.nextNumber !== undefined) {
    const n = Math.floor(Number(patch.nextNumber));
    if (!Number.isFinite(n) || n < 1 || n > 99_999_999) throw new Error("The next number must be a whole number from 1 up.");
    set.nextNumber = n;
  }
  if (patch.profile !== undefined) set.profile = cleanProfile(patch.profile);
  if (patch.logo !== undefined) {
    // null or "" removes the saved logo; anything else must be a small PNG/JPEG data URL.
    if (patch.logo === null || patch.logo === "") set.logo = null;
    else if (typeof patch.logo === "string" && LOGO_PATTERN.test(patch.logo) && patch.logo.length <= MAX_LOGO_CHARS) set.logo = patch.logo;
    else throw new Error("The logo must be a PNG or JPEG image, resized to a small size.");
  }

  await db.update(invoiceSettings).set(set).where(eq(invoiceSettings.userId, userId));
}

/**
 * Called after an invoice is downloaded. If its number follows the saved
 * numbering (same prefix, number at or past the next one), the counter moves
 * on. A one-off custom number leaves the counter alone.
 */
export async function commitInvoiceNumber(userId: string, invoiceNumber: string): Promise<void> {
  const match = /^(.*?)(\d+)$/.exec(invoiceNumber.trim());
  if (!match) return;
  const [, prefix, digits] = match;
  const used = Number(digits);
  if (!Number.isSafeInteger(used) || used < 1) return;

  await ensureSettings(userId);
  const [settings] = await db.select().from(invoiceSettings).where(eq(invoiceSettings.userId, userId)).limit(1);
  if (!settings || settings.prefix !== prefix || used < settings.nextNumber) return;
  await db
    .update(invoiceSettings)
    .set({ nextNumber: used + 1, updatedAt: new Date() })
    .where(eq(invoiceSettings.userId, userId));
}
