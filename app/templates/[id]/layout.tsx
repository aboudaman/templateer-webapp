import type { Metadata } from "next";
import { TEMPLATE_META } from "@/lib/templateMeta";

// The template page itself is a client component, which can't export
// metadata — this server layout supplies per-template titles and descriptions.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const template = TEMPLATE_META.find((t) => t.id === id);
  if (!template) return { title: "Template not found", robots: { index: false } };

  const format = template.fileExtension === "xlsx" ? "Excel" : "Word";
  const title = `Free ${template.name} (${format} download)`;
  const description = `${template.description} Fill in a guided form or let Sophie, your AI assistant, draft it, then download a ready-to-use .${template.fileExtension} file.`;

  return {
    title,
    description,
    alternates: { canonical: `/templates/${template.id}` },
    openGraph: { title, description, url: `/templates/${template.id}` },
  };
}

export default function TemplateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
