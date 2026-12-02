"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Send } from "lucide-react";

export default function ContactForm({ defaultName = "", defaultEmail = "" }: { defaultName?: string; defaultEmail?: string }) {
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: real visitors never see or fill this
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message, website }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Request failed with status ${res.status}`);
      setStatus("sent");
      setSubject("");
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div className="success-box">
        <CheckCircle2 size={15} /> Thanks, your message has been sent. We&rsquo;ll reply to {email}.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
        <div>
          <label className="field-label" htmlFor="contact-name">Name</label>
          <input id="contact-name" type="text" required maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="contact-email">Email</label>
          <input id="contact-email" type="email" required maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </div>

      <label className="field-label" htmlFor="contact-subject">Subject (optional)</label>
      <input id="contact-subject" type="text" maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} style={{ marginBottom: 16 }} />

      <label className="field-label" htmlFor="contact-message">Message</label>
      <textarea id="contact-message" required minLength={10} maxLength={5000} rows={7} value={message} onChange={(e) => setMessage(e.target.value)} />

      <div aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="contact-website">Leave this field empty</label>
        <input id="contact-website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <div className="submit-row">
        <button type="submit" className="submit-button" disabled={status === "sending"}>
          <Send size={16} /> {status === "sending" ? "Sending…" : "Send message"}
        </button>
      </div>

      {status === "error" && error && (
        <div className="error-box">
          <AlertCircle size={15} /> {error}
        </div>
      )}
    </form>
  );
}
