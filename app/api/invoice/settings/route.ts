import { NextRequest, NextResponse } from "next/server";
import { requireInvoiceTools } from "@/lib/invoice/access";
import { saveSettings } from "@/lib/invoice/store";

/** Update numbering (prefix, nextNumber), the saved business details (profile) and/or the saved logo. */
export async function PUT(request: NextRequest) {
  const access = await requireInvoiceTools();
  if (access instanceof NextResponse) return access;

  let body: { prefix?: unknown; nextNumber?: unknown; profile?: unknown; logo?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  try {
    await saveSettings(access.userId, body);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't save." }, { status: 400 });
  }
}
