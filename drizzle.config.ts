import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";

// drizzle-kit runs as a standalone CLI (not through Next.js), so unlike
// `next dev`, it doesn't automatically load .env.local — load it explicitly.
config({ path: ".env.local" });

// Prefer an explicit unpooled/direct connection string if one is set
// (DATABASE_URL_UNPOOLED, matching Neon's own naming convention).
// Otherwise, fall back to whatever pooled connection string is available
// and strip "-pooler" from the hostname automatically.
//
// This matters because drizzle-kit's migration process needs session-level
// Postgres features that Neon's pooled (PgBouncer) endpoint doesn't
// support — using the pooled string here doesn't error, it just hangs
// indefinitely at "applying migrations...". The app itself (lib/db/index.ts)
// is unaffected and should keep using the pooled connection string, which
// is the right choice for its stateless per-request queries.
function resolveMigrationConnectionString(): string {
  const explicit = process.env.DATABASE_URL_UNPOOLED;
  if (explicit) return explicit;

  const pooled = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!pooled) {
    throw new Error(
        "No database connection string found. Set DATABASE_URL_UNPOOLED (preferred for migrations), " +
        "or DATABASE_URL / POSTGRES_URL."
    );
  }
  return pooled.replace("-pooler.", ".");
}

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: resolveMigrationConnectionString(),
  },
});