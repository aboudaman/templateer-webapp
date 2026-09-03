# Templateer — web app

Next.js (App Router) + TypeScript. Pick a template, describe what you need,
review and edit the drafted fields in a guided form, download a real
`.docx`/`.xlsx` file.

Filling in a form manually and downloading is free and requires no account.
AI-assisted drafting requires sign-in and has a free monthly allowance, then
a paid subscription for unlimited use — see **Monetization** below.

## Run it locally

### 1. Install dependencies

```bash
npm install
cp .env.example .env.local
```

### 2. Set up Neon Postgres

The app uses Neon's HTTP driver (`@neondatabase/serverless`), chosen
specifically because it works cleanly in Vercel's serverless functions
(stateless per-request, no connection pool to exhaust) — so this needs to be
an actual Neon database, not a generic local Postgres install.

There are two ways to provision it — pick whichever the Vercel/Neon
onboarding puts you on:

**Option A — via Vercel's Storage tab (what Vercel now defaults to):**
Vercel Project → Storage → Create Database → Postgres (this provisions a
Neon database and links it to your project automatically). It injects the
connection string as `POSTGRES_URL` rather than `DATABASE_URL` — the app
already checks both, so no code change is needed either way. You still get
a linked Neon project at console.neon.tech for branching/dashboard access.

**Option B — directly via console.neon.tech:**
Create a project, copy the connection string into `DATABASE_URL` yourself,
and add it to Vercel's environment variables manually later.

Either way, for local development:

- If you used Option A: install the Vercel CLI (`npm i -g vercel`), run
  `vercel link` in this project to connect it to your Vercel project, then
  `vercel env pull .env.local` to pull down the real connection string (and
  any other env vars already set in Vercel) into your local `.env.local`.
- If you used Option B: create a **branch** off your main database (Neon
  Dashboard → Branches → New Branch) for local dev, and put that branch's
  connection string in `.env.local` as `DATABASE_URL` — keeping local
  experiments off your production data.

Then run the migration:

```bash
npm run db:migrate
```

`npm run db:studio` opens Drizzle's Studio UI if you want to browse tables
visually.

### 3. Set up Google OAuth (for sign-in)

1. https://console.cloud.google.com/apis/credentials → Create Credentials →
   OAuth client ID → Web application
2. Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
3. Put the client ID/secret in `.env.local` as `GOOGLE_CLIENT_ID` /
   `GOOGLE_CLIENT_SECRET`
4. Generate an auth secret: `npx auth secret` (writes `AUTH_SECRET` for you,
   or copy the value into `.env.local` yourself)

### 4. Set up Stripe (for the paid tier)

1. https://dashboard.stripe.com/test/products → create a product with a
   recurring monthly price (e.g. $12/month) → copy its Price ID into
   `STRIPE_PRICE_ID`
2. https://dashboard.stripe.com/test/apikeys → copy the secret key into
   `STRIPE_SECRET_KEY`
3. For local webhook testing, install the Stripe CLI and run:
   ```bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
   It prints a webhook signing secret — put that in `STRIPE_WEBHOOK_SECRET`.
   In production, create the webhook endpoint in the Stripe Dashboard instead
   and use the signing secret it gives you there.

### 5. Add your Anthropic key, then run

```
ANTHROPIC_API_KEY=sk-ant-...
```

```bash
npm run dev
```

Open http://localhost:3000.

## Monetization

- **Manual form-filling → download**: free, unlimited, no account needed.
  This is `/api/render` — pure rendering, no AI call, no cost to gate.
- **"Describe with AI"**: requires sign-in (Google) because it calls the
  Claude API on every use, which costs money. Free accounts get
  `FREE_AI_DRAFTS_PER_MONTH` (currently 3, see `lib/usage.ts`) drafts per
  calendar month; an active subscription removes the limit.
- **Subscription**: $12/month via Stripe Checkout (`/pricing` →
  `/api/stripe/checkout`). The Stripe webhook (`/api/stripe/webhook`) is the
  source of truth for subscription status — it updates the `subscriptions`
  table on `checkout.session.completed` and
  `customer.subscription.updated`/`.deleted`. Subscribers manage or cancel
  via the Stripe Billing Portal (`/api/stripe/portal`).
- The enforcement lives server-side in `/api/draft` (`lib/usage.ts`'s
  `checkAiDraftAllowance`) — it can't be bypassed by skipping the UI.

## Flow

1. **Describe** — pick a template, write a plain-language description.
2. **Review & download** — Claude drafts the structured fields; you get an
   editable form generated from that draft (text fields, one-per-line lists
   for things like skills or bullet points, add/remove cards for repeatable
   sections like work history or line items). Nothing is written to a file
   until you click download, so you can fix anything Claude got wrong or
   left blank first.
   - Invoice templates get an extra **Company logo** upload (PNG/JPEG, up to
     2MB) at this step — this is a user asset, not something the AI
     generates, so it's handled entirely client-side and only touches the
     render step.

```
Your prompt (free text)
        |
        v
POST /api/draft   { templateId, prompt }
        |
        v
lib/anthropic.ts    ->  Claude fills the template's JSON schema
        |
        v
Editable form (app/components/SchemaForm.tsx) — you review/fix fields
        |
        v
POST /api/render  { templateId, data, logoBase64? }
        |
        v
lib/generators/*    ->  deterministic docx/xlsx rendering
        |
        v
File streams back with Content-Disposition: attachment
```

`/api/draft` is the only route that calls Claude. `/api/render` is pure,
deterministic, and needs no API key — it just turns whatever JSON you send it
into a file. That split is also why the logo never touches the AI step: it's
passed straight from the browser to `/api/render`.

## Project structure

- `app/page.tsx` — home page, template index grouped by category
- `app/templates/[id]/page.tsx` — the two-step describe/review flow (client component)
- `app/components/SchemaForm.tsx` — generic recursive form; renders an editable UI from any draft JSON shape, so a new template gets a working form for free (no per-template form code)
- `app/api/draft/route.ts` — prompt in, structured JSON out (calls Claude)
- `app/api/render/route.ts` — data (+ optional logo) in, file out (no AI)
- `lib/schemas/types.ts` — the JSON contract per template
- `lib/generators/*.ts` — one file per document family (resume, invoice, PM docs, RACI); `safe.ts` holds the array/text coercion helpers that keep rendering from breaking on incomplete AI output
- `lib/templateMeta.ts` — display names, descriptions, and the plain-language schema description sent to Claude
- `lib/anthropic.ts` — the Claude API call + JSON parsing/validation

## How SchemaForm decides what to render

It inspects the *value* it's given, not a separate schema definition:

- array of strings → one-per-line textarea
- array of objects → repeatable cards with Add/Remove (a new card clones the shape of the first existing item — so Add is disabled on an empty array; describe more detail and re-draft to get a starting item)
- nested object → inline sub-fields
- string longer than 60 chars, or a field named summary/purpose/discussion/notes/etc. → textarea; otherwise a single-line input

This means adding a 10th template needs zero new form code — see below.

## Adding a 10th template

1. Add the interface to `lib/schemas/types.ts` and the id to `TemplateId`.
2. Write a generator function in `lib/generators/`.
3. Add one case to the switch in `lib/generators/index.ts`.
4. Add one entry to `TEMPLATE_META` in `lib/templateMeta.ts`.

The form, the draft route, and the render route are all generic — none of
them need touching.

## Not built yet

- **Admin page** — next planned piece. `users.role` already has a `role`
  column (`"user" | "admin"`, set manually in the database — no self-service
  way to become an admin) ready for it to gate against; the page itself
  (user list, usage charts, manual subscription overrides) isn't built.
- Email/password or magic-link sign-in (Google OAuth only for now)
- Rate limiting on `/api/draft` beyond the monthly quota (e.g. per-minute)
- Persisted history of past generations
- In-browser visual/Canva-style editing before download (deferred to v2)
- RACI matrix role edits don't retroactively update existing task assignment keys — renaming a role in the form after drafting won't rename it inside already-drafted task rows
