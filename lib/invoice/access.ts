import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isActiveSubscriber } from "@/lib/usage";

/** Saved clients, numbering and saved details are part of the Pro plan. */
export async function requireInvoiceTools(): Promise<{ userId: string } | NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to use saved clients and invoice numbering." }, { status: 401 });
  }
  if (!(await isActiveSubscriber(session.user.id))) {
    return NextResponse.json(
      { error: "Saved clients and automatic invoice numbers are part of the Pro plan." },
      { status: 402 }
    );
  }
  return { userId: session.user.id };
}
