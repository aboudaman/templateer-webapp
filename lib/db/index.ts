import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

// Vercel's "Storage → Postgres" integration (Neon-backed) injects the
// connection string under POSTGRES_URL rather than DATABASE_URL — support
// both so it works whether Neon was provisioned via the Vercel integration
// or directly through console.neon.tech.
const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

if (!connectionString) {
  throw new Error(
    "No database connection string found. Set DATABASE_URL in .env.local, " +
      "or POSTGRES_URL if you provisioned Neon through Vercel's Storage integration."
  );
}

// Neon's HTTP driver: each query is a stateless HTTP request rather than a
// connection held open on a pool. That's the right shape for Vercel's
// serverless functions, which don't get a long-lived process to keep a
// traditional Postgres connection pool warm.
const sql = neon(connectionString);

export const db = drizzle(sql, { schema });
