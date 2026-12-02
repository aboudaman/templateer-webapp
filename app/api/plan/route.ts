import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { aiDraftUsage, FREE_AI_DRAFTS_TOTAL } from "@/lib/usage";

/** Lets the UI know whether to show paid features as unlocked or locked. */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ signedIn: false, subscribed: false, used: 0, limit: FREE_AI_DRAFTS_TOTAL });
  }
  const usage = await aiDraftUsage(userId);
  return NextResponse.json({ signedIn: true, ...usage });
}
