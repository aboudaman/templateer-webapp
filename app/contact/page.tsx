import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import ContactForm from "@/app/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions, feedback or a request about your data? Send us a message.",
};

export default async function ContactPage() {
  const session = await auth();
  return (
    <main className="shell">
      <div className="masthead">
        <h1>Contact us</h1>
        <p>Questions, feedback, or a request about your data. We&rsquo;ll reply by email.</p>
      </div>
      <ContactForm defaultName={session?.user?.name ?? ""} defaultEmail={session?.user?.email ?? ""} />
    </main>
  );
}
