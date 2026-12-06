import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { isActiveSubscriber } from "@/lib/usage";
import { getPmTemplate } from "@/lib/pm/catalog";
import BackLink from "@/app/components/BackLink";
import PmEditor from "../PmEditor";
import "../pm.css";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = getPmTemplate(slug);
  if (!t) return {};
  return { title: `${t.name} template`, description: t.description };
}

export default async function PmTemplatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const template = getPmTemplate(slug);
  if (!template) notFound();

  const session = await auth();
  const signedIn = Boolean(session?.user?.id);
  const subscribed = signedIn ? await isActiveSubscriber(session!.user!.id!) : false;

  return (
    <main className="shell shell-xwide">
      <BackLink />
      <div className="masthead">
        <h1>{template.name}</h1>
        <p>{template.description}</p>
      </div>
      <PmEditor template={template} signedIn={signedIn} subscribed={subscribed} />
    </main>
  );
}
