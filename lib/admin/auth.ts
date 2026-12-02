import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isAdmin } from "@/lib/usage";

/**
 * Gate for every admin page and action. Signed-out visitors are sent to sign in;
 * anyone who is signed in but not an admin is sent to a short
 * "no access" page.
 */
export async function requireAdmin(): Promise<{ userId: string; email: string }> {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in?callbackUrl=%2Fadmin");
  if (!(await isAdmin(session.user.id))) redirect("/no-access");
  return { userId: session.user.id, email: session.user.email ?? "" };
}
