import { listMessages } from "@/lib/admin/queries";
import { deleteMessage } from "@/lib/admin/actions";

function dateTime(d: Date) {
  return d.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
}

export default async function AdminMessages() {
  const messages = await listMessages();
  return (
    <>
      <div className="masthead">
        <h1>Messages</h1>
        <p>Sent from the contact form, newest first.</p>
      </div>

      {messages.length === 0 && <p className="field-hint">No messages yet.</p>}

      {messages.map((m) => (
        <article className="admin-message" key={m.id}>
          <header>
            <span>
              <strong>{m.name}</strong> &lt;{m.email}&gt;
            </span>
            <span>{dateTime(m.createdAt)}</span>
          </header>
          {m.subject && <p style={{ margin: "0 0 6px", fontWeight: 600 }}>{m.subject}</p>}
          <pre>{m.message}</pre>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <a
              className="ghost-button"
              href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject || "Your message to Templateer"}`)}`}
            >
              Reply by email
            </a>
            <form action={deleteMessage}>
              <input type="hidden" name="messageId" value={m.id} />
              <button type="submit" className="ghost-button danger">Delete</button>
            </form>
          </div>
        </article>
      ))}
    </>
  );
}
