import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { getUserDetail } from "@/lib/admin/queries";
import { deleteUser, grantUnlimited, revokeUnlimited, setUserRole } from "@/lib/admin/actions";

function dateTime(d: Date) {
  return d.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
}

export default async function AdminUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const me = await requireAdmin();
  const { id } = await params;
  const { notice, error } = await searchParams;
  const user = await getUserDetail(id);
  if (!user) notFound();

  const isSelf = user.id === me.userId;
  const isAdminRole = user.role === "admin";

  return (
    <>
      <p style={{ margin: "0 0 10px" }}>
        <Link href="/admin" style={{ color: "var(--accent-default)", fontWeight: 600 }}>← All users</Link>
      </p>
      <div className="masthead">
        <h1>{user.name || user.email}</h1>
        <p>{user.email}</p>
      </div>

      {notice && (
        <div className="success-box" style={{ marginTop: 0, marginBottom: 18 }}>
          <CheckCircle2 size={15} /> {notice}
        </div>
      )}
      {error && (
        <div className="error-box" style={{ marginTop: 0, marginBottom: 18 }}>
          <AlertCircle size={15} /> {error}
        </div>
      )}

      <section className="admin-card">
        <h2>Account</h2>
        <dl className="admin-facts">
          <dt>Plan</dt>
          <dd>{user.plan}</dd>
          <dt>Role</dt>
          <dd>{isAdminRole ? "Admin" : user.emailFromEnv ? "Admin (from ADMIN_EMAILS)" : "User"}</dd>
          <dt>Signs in with</dt>
          <dd>{[user.hasPassword && "Password", user.hasGoogle && "Google"].filter(Boolean).join(", ") || "—"}</dd>
          <dt>Joined</dt>
          <dd>{dateTime(user.createdAt)}</dd>
          <dt>AI drafts</dt>
          <dd>{user.draftsThisMonth} this month, {user.totalDrafts} in total</dd>
          {user.stripeManaged && (
            <>
              <dt>Stripe status</dt>
              <dd>
                {user.subscriptionStatus}
                {user.currentPeriodEnd ? `, renews or ends ${dateTime(user.currentPeriodEnd)}` : ""}
              </dd>
            </>
          )}
        </dl>
      </section>

      <section className="admin-card">
        <h2>Unlimited plan</h2>
        {user.stripeManaged ? (
          <p>This person has a Stripe subscription record. Change or cancel it in Stripe, not here.</p>
        ) : user.givenByAdmin ? (
          <>
            <p>You gave this person the Unlimited plan, with no payment.</p>
            <form action={revokeUnlimited}>
              <input type="hidden" name="userId" value={user.id} />
              <button type="submit" className="ghost-button">Remove given plan</button>
            </form>
          </>
        ) : (
          <>
            <p>Give this person every paid feature without a payment, for testing or as a courtesy. It stays until you remove it.</p>
            <form action={grantUnlimited}>
              <input type="hidden" name="userId" value={user.id} />
              <button type="submit" className="submit-button">Give Unlimited plan</button>
            </form>
          </>
        )}
      </section>

      <section className="admin-card">
        <h2>Admin access</h2>
        {isSelf ? (
          <p>This is your own account, so its role can&rsquo;t be changed here.</p>
        ) : (
          <>
            <p>Admins can open this area and get every paid feature.</p>
            <form action={setUserRole} className="admin-actions">
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="role" value={isAdminRole ? "user" : "admin"} />
              <button type="submit" className="ghost-button">{isAdminRole ? "Remove admin" : "Make admin"}</button>
              {user.emailFromEnv && !isAdminRole && <span className="field-hint">Already an admin through ADMIN_EMAILS.</span>}
            </form>
          </>
        )}
      </section>

      <section className="admin-card">
        <h2>Recent AI drafts</h2>
        {user.recentDrafts.length === 0 ? (
          <p>None yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Template</th><th>When</th></tr>
              </thead>
              <tbody>
                {user.recentDrafts.map((d, i) => (
                  <tr key={i}><td>{d.templateId}</td><td>{dateTime(d.createdAt)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!isSelf && (
        <section className="admin-card admin-danger">
          <h2>Delete this user</h2>
          <p>
            Permanently deletes the account and everything stored for it: sign-in details, plan, draft log, and saved
            clients, numbering and logo. This can&rsquo;t be undone. Type their email to confirm.
          </p>
          <form action={deleteUser}>
            <input type="hidden" name="userId" value={user.id} />
            <div className="field-group">
              <label className="field-label" htmlFor="confirmEmail">Email</label>
              <input id="confirmEmail" name="confirmEmail" type="email" required autoComplete="off" placeholder={user.email} />
            </div>
            <button type="submit" className="danger-button">Delete user</button>
          </form>
        </section>
      )}
    </>
  );
}
