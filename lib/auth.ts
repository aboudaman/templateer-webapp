import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db } from "@/lib/db";
import { users, accounts, sessions, verificationTokens } from "@/lib/db/schema";

/**
 * Google is the only provider wired up for now — no password to manage, no
 * email-sending infrastructure required to get started. Adding email
 * magic-link sign-in later is a matter of adding a Resend/SMTP provider
 * here; the adapter and session handling don't need to change.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  providers: [Google],
  session: { strategy: "database" },
  pages: {
    signIn: "/sign-in",
  },
  callbacks: {
    // Explicit rather than relying on default behavior: this id is what
    // /api/draft and the Stripe routes use to look up usage and billing, so
    // it needs to be unambiguously present on every session.
    session({ session, user }) {
      if (session.user) session.user.id = user.id;
      return session;
    },
  },
});
