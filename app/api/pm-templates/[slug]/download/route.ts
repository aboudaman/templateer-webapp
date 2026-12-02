import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isActiveSubscriber } from "@/lib/usage";
import { getPmTemplate } from "@/lib/pm/catalog";
import { sanitizeFill } from "@/lib/pm/fill";
import { sanitizeTheme } from "@/lib/pm/theme";
import { PM_MIME, renderPmTemplate } from "@/lib/pm/render";
import type { PmFill } from "@/lib/pm/fill";
import type { PmTheme } from "@/lib/pm/theme";
import type { PmTemplate } from "@/lib/pm/types";

export const runtime = "nodejs";

function file(template: PmTemplate, buffer: Buffer) {
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": PM_MIME[template.format],
      "Content-Disposition": `attachment; filename="${template.slug}.${template.format}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/**
 * Downloading a project template is part of the Pro plan.
 *
 * GET gives the blank file and is a plain link, so people who aren't allowed are redirected
 * to the right page. POST gives the file with what the person typed in; it answers with
 * JSON errors because the page calls it with fetch.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const template = getPmTemplate(slug);
  if (!template) return NextResponse.json({ error: "Template not found." }, { status: 404 });

  const session = await auth();
  if (!session?.user?.id) {
    const back = encodeURIComponent(`/pm-templates/${template.slug}`);
    return NextResponse.redirect(new URL(`/sign-in?callbackUrl=${back}`, request.url));
  }
  if (!(await isActiveSubscriber(session.user.id))) {
    return NextResponse.redirect(new URL("/pricing", request.url));
  }
  return file(template, await renderPmTemplate(template));
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const template = getPmTemplate(slug);
  if (!template) return NextResponse.json({ error: "Template not found." }, { status: 404 });

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to download this template." }, { status: 401 });
  }
  if (!(await isActiveSubscriber(session.user.id))) {
    return NextResponse.json({ error: "Downloading project templates is part of the Pro plan." }, { status: 402 });
  }

  let fill: PmFill | undefined;
  let theme: PmTheme | undefined;
  try {
    const body = (await request.json()) as { fill?: unknown; theme?: unknown };
    fill = sanitizeFill(template, body.fill);
    theme = sanitizeTheme(body.theme);
  } catch {
    return NextResponse.json({ error: "That request could not be read." }, { status: 400 });
  }
  return file(template, await renderPmTemplate(template, fill, theme));
}
