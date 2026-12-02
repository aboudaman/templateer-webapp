import { NextRequest, NextResponse } from "next/server";
import { requireInvoiceTools } from "@/lib/invoice/access";
import { deleteClient, saveClient } from "@/lib/invoice/store";

/** Create a client, or update one when `id` is given. */
export async function POST(request: NextRequest) {
  const access = await requireInvoiceTools();
  if (access instanceof NextResponse) return access;

  let body: { id?: string; name?: string; email?: string; address?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  try {
    const client = await saveClient(access.userId, body);
    if (!client) return NextResponse.json({ error: "That client no longer exists." }, { status: 404 });
    return NextResponse.json({ client });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Couldn't save the client." }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const access = await requireInvoiceTools();
  if (access instanceof NextResponse) return access;
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing client id." }, { status: 400 });
  await deleteClient(access.userId, id);
  return NextResponse.json({ ok: true });
}
