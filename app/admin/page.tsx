import Link from "next/link";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { getStats, listUsers, PAGE_SIZE } from "@/lib/admin/queries";

function date(d: Date) {
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

function badgeClass(plan: string) {
  if (plan === "Admin") return "badge badge-admin";
  if (plan.startsWith("Unlimited")) return "badge badge-paid";
  if (plan === "Past due") return "badge badge-warn";
  return "badge";
}

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; notice?: string; error?: string }>;
}) {
  const { q = "", page: pageParam, notice, error } = await searchParams;
  const query = q.trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);

  const [stats, { rows, total }] = await Promise.all([getStats(), listUsers(query, page)]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (p: number) => `/admin?${new URLSearchParams({ ...(query ? { q: query } : {}), page: String(p) }).toString()}`;

  return (
    <>
      <div className="masthead">
        <h1>Admin</h1>
        <p>Everyone who has registered, their plan and their AI use.</p>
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

      <div className="admin-stats">
        <div className="admin-stat"><strong>{stats.totalUsers}</strong><span>Registered users</span></div>
        <div className="admin-stat"><strong>{stats.newLast7Days}</strong><span>New in 7 days</span></div>
        <div className="admin-stat"><strong>{stats.newLast30Days}</strong><span>New in 30 days</span></div>
        <div className="admin-stat"><strong>{stats.unlimitedUsers}</strong><span>On Unlimited</span></div>
        <div className="admin-stat"><strong>{stats.aiDraftsThisMonth}</strong><span>AI drafts this month</span></div>
        <div className="admin-stat">
          <strong>{stats.messages}</strong>
          <span><Link href="/admin/messages">Contact messages</Link></span>
        </div>
      </div>

      <form className="admin-search" action="/admin" method="GET" role="search">
        <input type="text" name="q" defaultValue={query} placeholder="Search by name or email" aria-label="Search users" />
        <button type="submit" className="submit-button">Search</button>
        {query && (
          <Link href="/admin" className="ghost-button">Clear</Link>
        )}
      </form>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Subscribed</th>
              <th>Plan</th>
              <th>Signs in with</th>
              <th className="num">AI drafts (month)</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7}>No users found.</td>
              </tr>
            )}
            {rows.map((u) => (
              <tr key={u.id}>
                <td><Link href={`/admin/users/${u.id}`}>{u.name || "(no name)"}</Link></td>
                <td>{u.email}</td>
                <td>{u.subscribed ? <span className="badge badge-paid">Yes</span> : <span className="badge">No</span>}</td>
                <td><span className={badgeClass(u.plan)}>{u.plan}</span></td>
                <td>{[u.hasPassword && "Password", u.hasGoogle && "Google"].filter(Boolean).join(", ") || "—"}</td>
                <td className="num">{u.draftsThisMonth}</td>
                <td>{date(u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="admin-pager">
        <span>
          {total} {total === 1 ? "user" : "users"}
          {query ? ` matching “${query}”` : ""}
        </span>
        <span style={{ display: "flex", gap: 16 }}>
          {page > 1 && <Link href={link(page - 1)}>Previous</Link>}
          <span>Page {Math.min(page, pages)} of {pages}</span>
          {page < pages && <Link href={link(page + 1)}>Next</Link>}
        </span>
      </div>
    </>
  );
}
