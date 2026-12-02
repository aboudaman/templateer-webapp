import { NextResponse, type NextRequest } from "next/server";

/**
 * Launch switch. In production the site shows a "coming soon" page until APP_OPEN=true
 * is set in the environment (Vercel → Settings → Environment Variables, then redeploy).
 * Local development is always open.
 *
 * To look at the real site while it is closed, set APP_PREVIEW_KEY to a long random value and
 * open  https://your-domain/?preview=<that value>  once. A cookie then lets that browser through.
 * The Stripe webhook is always reachable so payments keep working.
 */

const PREVIEW_COOKIE = "templateer_preview";

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Templateer: coming soon</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:32px;background:#0e1630;color:#fff;
font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
background-image:radial-gradient(800px 480px at 90% 110%,#0f9f7855,transparent 70%),radial-gradient(700px 420px at 0% -10%,#3d4fd644,transparent 70%)}
main{max-width:640px}.brand{font-weight:700;font-size:1.2rem;margin-bottom:40px}
h1{margin:0 0 16px;font-size:clamp(2rem,6vw,3.2rem);line-height:1.08;letter-spacing:-.02em}
p{margin:0;font-size:1.15rem;line-height:1.5;color:#b6bfdc}
.chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:32px}
.chips span{padding:8px 16px;border:1.5px solid #ffffff40;border-radius:999px;font-size:.95rem;color:#cfd5ea}
</style></head><body><main>
<div class="brand">Templateer</div>
<h1>We're almost ready.</h1>
<p>Resumes and cover letters, invoices, and project management templates are launching soon.</p>
<div class="chips"><span>Resumes &amp; cover letters</span><span>Invoices</span><span>Project management templates</span></div>
</main></body></html>`;

export function proxy(request: NextRequest) {
    const closed = process.env.NODE_ENV === "production" && process.env.APP_OPEN !== "true";
    if (!closed) return NextResponse.next();
    // The *.vercel.app address stays open for testing. Only the real domain shows "coming soon".
    if (request.nextUrl.hostname.endsWith(".vercel.app")) return NextResponse.next();

    const { pathname, searchParams } = request.nextUrl;

    // Stripe must always be able to reach the webhook.
    if (pathname === "/api/stripe/webhook") return NextResponse.next();

    // Owner preview: ?preview=<APP_PREVIEW_KEY> sets a cookie, then everything works for that browser.
    const key = process.env.APP_PREVIEW_KEY;
    if (key && key.length >= 16) {
        if (searchParams.get("preview") === key) {
            const url = request.nextUrl.clone();
            url.searchParams.delete("preview");
            const res = NextResponse.redirect(url);
            res.cookies.set(PREVIEW_COOKIE, key, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 14 });
            return res;
        }
        if (request.cookies.get(PREVIEW_COOKIE)?.value === key) return NextResponse.next();
    }

    const headers = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };
    if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Templateer is not open yet." }, { status: 503, headers });
    }
    return new NextResponse(PAGE, {
        status: 503,
        headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Retry-After": "3600" },
    });
}

export const config = {
    // Skip Next's own assets; everything else goes through the switch.
    matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};