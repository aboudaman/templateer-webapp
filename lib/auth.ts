import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import Resend from "next-auth/providers/resend";
import { eq } from "drizzle-orm";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db } from "@/lib/db";
import { users, accounts, sessions, verificationTokens } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/password";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  providers: [
    // Called explicitly (rather than the bare `Google` shorthand) so it
    // reads GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET — matching what's
    // documented everywhere for this project. The bare-reference shorthand
    // instead auto-infers AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET, which would
    // silently look for different env var names than the ones we actually
    // set, sending Google an empty client ID (surfaces as "OAuth client
    // was not found" / invalid_client).
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    // Email + password. No external service, no cost, no domain — the
    // account-independent option for people who don't use (or don't want
    // to use) a Google login. Registration happens in
    // app/register/page.tsx, which writes the passwordHash this reads.
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email;
        const password = credentials?.password;
        if (typeof email !== "string" || typeof password !== "string") return null;

        const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
        // Deliberately identical failure path whether the email doesn't
        // exist, belongs to an OAuth-only account (no passwordHash set),
        // or the password is wrong — never reveal which case it was.
        if (!user || !user.passwordHash) return null;

        const valid = await verifyPassword(password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
    // Email magic link — off by default (requires a verified sending
    // domain, which costs nothing at Resend but does require owning an
    // actual domain). Only activates once AUTH_RESEND_KEY is set; no code
    // changes needed later to turn it on. verification_tokens was already
    // in the schema for exactly this.
    ...(process.env.AUTH_RESEND_KEY
        ? [
          Resend({
            apiKey: process.env.AUTH_RESEND_KEY,
            from: process.env.EMAIL_FROM ?? "Templateer <onboarding@resend.dev>",
          }),
        ]
        : []),
  ],
  // JWT rather than database sessions: required for the Credentials
  // provider to work at all (Auth.js only creates a database-backed
  // session from an OAuth-style callback, never from authorize()), and a
  // reasonable choice regardless for a Vercel-deployed app — no database
  // round-trip on every request just to check who's signed in. The
  // `sessions` table stays in the schema but is unused now.
  session: { strategy: "jwt" },
  pages: {
    signIn: "/sign-in",
    // Without this, any auth error (including the user simply clicking
    // "Cancel" on a provider's consent screen) falls through to Auth.js's
    // own generic dark error page instead of something on-brand. Routing
    // back to /sign-in with the error code as a query param lets that page
    // show a friendly, specific message instead.
    error: "/sign-in",
    // Shown after requesting a magic link (only reachable once Resend is
    // configured). Hardcoding the query string here keeps this simple —
    // the sign-in page just checks for ?checkEmail=1 and shows a banner.
    verifyRequest: "/sign-in?checkEmail=1",
  },
  callbacks: {
    // With JWT sessions, the user's id has to be carried through the
    // token first (only present on the initial sign-in call), then copied
    // onto the session on every subsequent request. This id is what
    // /api/draft and the Stripe routes use to look up usage and billing —
    // it needs to be unambiguously present on every session.
    jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.id) session.user.id = token.id as string;
      return session;
    },
  },
});