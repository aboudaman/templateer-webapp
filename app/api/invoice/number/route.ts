import { NextRequest, NextResponse } from "next/server";
import { requireInvoiceTools } from "@/lib/invoice/access";
import { commitInvoiceNumber } from "@/lib/invoice/store";

/** Called after a download so the next invoice gets the following number. */
export async function POST(request: NextRequest) {
  const access = await requireInvoiceTools();
  if (access instanceof NextResponse) return access;

  let body: { invoiceNumber?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (typeof body.invoiceNumber !== "string" || !body.invoiceNumber.trim() || body.invoiceNumber.length > 60) {
    return NextResponse.json({ error: "Missing invoice number." }, { status: 400 });
  }
  await commitInvoiceNumber(access.userId, body.invoiceNumber);
  return NextResponse.json({ ok: true });
}
