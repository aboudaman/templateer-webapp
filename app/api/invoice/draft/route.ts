import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { checkAiDraftAllowance, logAiDraft } from "@/lib/usage";
import { fillInvoiceData } from "@/lib/invoice/draft";

const MAX_WORK_CHARS = 6000;

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function party(value: unknown) {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return {
    name: text(v.name, 200),
    email: text(v.email, 200),
    address: text(v.address, 1000),
    phone: text(v.phone, 60),
    taxId: text(v.taxId, 60),
    registrationNumber: text(v.registrationNumber, 60),
  };
}

/**
 * AI draft for an invoice. JSON body:
 *   work, today (YYYY-MM-DD), from{name,email,address,phone}, billTo{name,email,address},
 *   currency?, taxLabel?, taxRatePercent? (number | null), paymentTerms?, paymentDetails?
 * One request = one AI draft against the monthly allowance.
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to use AI-assisted drafting — filling the form in manually never requires an account." },
      { status: 401 }
    );
  }
  const userId = session.user.id;

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "Server is missing ANTHROPIC_API_KEY." }, { status: 500 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const work = text(body.work, MAX_WORK_CHARS);
  if (!work) {
    return NextResponse.json({ error: "Describe what you're billing for so there is something to work from." }, { status: 400 });
  }
  const from = party(body.from);
  const billTo = party(body.billTo);
  if (!from.name) return NextResponse.json({ error: "Add your business name first." }, { status: 400 });
  if (!billTo.name) return NextResponse.json({ error: "Add the client's name first." }, { status: 400 });

  const todayRaw = text(body.today, 10);
  const today = /^\d{4}-\d{2}-\d{2}$/.test(todayRaw) ? todayRaw : new Date().toISOString().slice(0, 10);

  const rawRate = body.taxRatePercent;
  const rate = rawRate === null || rawRate === undefined || rawRate === "" ? null : Number(rawRate);

  const allowanceError = await checkAiDraftAllowance(userId);
  if (allowanceError) return NextResponse.json({ error: allowanceError }, { status: 402 });

  try {
    const data = await fillInvoiceData({
      work,
      today,
      from,
      billTo: { name: billTo.name, email: billTo.email, address: billTo.address, taxId: billTo.taxId },
      currency: text(body.currency, 3),
      taxLabel: text(body.taxLabel, 40),
      taxRatePercent: rate !== null && Number.isFinite(rate) ? rate : null,
      paymentTerms: text(body.paymentTerms, 80),
      paymentDetails: text(body.paymentDetails, 2000),
    });
    await logAiDraft(userId, String(body.templateId ?? "invoice"));
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to draft the invoice." },
      { status: 502 }
    );
  }
}
