import { NextResponse } from "next/server";
import { requireInvoiceTools } from "@/lib/invoice/access";
import { getInvoiceTools } from "@/lib/invoice/store";

export async function GET() {
  const access = await requireInvoiceTools();
  if (access instanceof NextResponse) return access;
  return NextResponse.json(await getInvoiceTools(access.userId));
}
