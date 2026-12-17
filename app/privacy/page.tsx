import type { Metadata } from "next";
import Link from "next/link";
import "./privacy.css";

export const metadata: Metadata = {
    title: "Privacy policy",
    description: "What Templateer collects, why, who it is shared with, and the choices you have.",
};

const UPDATED = "December 1, 2026";
// Optional: set NEXT_PUBLIC_CONTACT_EMAIL to also show an email address next to the contact form.
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function PrivacyPage() {
    return (
        <main className="shell legal">
            <div className="masthead">
                <h1>Privacy policy</h1>
                <p className="updated">Last updated {UPDATED}</p>
            </div>

            <p>
                Templateer (&ldquo;we&rdquo;) is a website that creates resumes, cover letters, invoices and project documents
                as files you download. This page explains what personal data we handle, why, who helps us handle it, and the
                choices you have. We have tried to write it in plain language.
            </p>

            <h2>The short version</h2>
            <ul>
                <li>You can fill in forms and download files without an account. In that case we keep nothing you type.</li>
                <li>An account is needed for AI drafting and the paid features. We store the basics needed to run it.</li>
                <li>We do not sell your data and we do not run advertising.</li>
                <li>Analytics cookies are off unless you accept them.</li>
            </ul>

            <h2>What we collect</h2>
            <table>
                <thead>
                <tr>
                    <th>What</th>
                    <th>Why</th>
                </tr>
                </thead>
                <tbody>
                <tr>
                    <td>
                        <strong>Account details.</strong> Your name and email. If you register with a password, only a one-way
                        scrambled version of it is stored, so we cannot read it. If you sign in with Google, we receive your name,
                        email and profile picture from Google.
                    </td>
                    <td>To create your account and sign you in.</td>
                </tr>
                <tr>
                    <td>
                        <strong>AI draft log.</strong> The date and the template of each AI draft you request. The content of the
                        draft is not kept.
                    </td>
                    <td>To apply the free monthly allowance.</td>
                </tr>
                <tr>
                    <td>
                        <strong>Subscription details.</strong> Your Stripe customer reference, plan status and renewal date. Card
                        numbers go straight to Stripe. We never see or store them.
                    </td>
                    <td>To give you the paid features and let you manage billing.</td>
                </tr>
                <tr>
                    <td>
                        <strong>Saved invoice tools</strong> (paid plan, only if you use them). Saved clients with their names,
                        emails and addresses, your invoice numbering, your business details and your logo.
                    </td>
                    <td>To fill in your invoices for you. You can change or remove them at any time.</td>
                </tr>
                <tr>
                    <td>
                        <strong>Messages you send us.</strong> The name, email and message you enter in the contact form.
                    </td>
                    <td>To read and answer your message.</td>
                </tr>
                <tr>
                    <td>
                        <strong>Technical data.</strong> Your IP address, browser type and the pages requested, recorded by our
                        hosting provider in ordinary server logs.
                    </td>
                    <td>To keep the site running and secure.</td>
                </tr>
                <tr>
                    <td>
                        <strong>Analytics</strong>. Page views and general usage, collected by Vercel Analytics (no cookies,
                        no personal profile) and, only if you accept cookies, by Google Analytics.
                    </td>
                    <td>To understand what works and improve Templateer.</td>
                </tr>
                </tbody>
            </table>

            <h2>What we do not keep</h2>
            <p>
                When you fill in a form and download a file, the content is used to build the file and then discarded. We do not
                store your resume, cover letter, invoice or project document. If you upload a resume or a job description, its
                text is read and held only in your browser tab, so it can be reused between the resume and cover letter pages.
                It is cleared when you close the tab.
            </p>
            <p>
                If you enter other people&rsquo;s details, such as a client&rsquo;s name and address on an invoice, please make
                sure you are entitled to use them for that purpose.
            </p>

            <h2>AI drafting</h2>
            <p>
                When you ask for an AI draft, the text you provide for that request is sent to Anthropic, the company that
                provides the AI model we use. That can include your description, the text of an uploaded resume or job
                description, and for invoices the names, amounts and payment details you entered. It is sent only to produce
                your draft. Anthropic processes it under its own terms and privacy policy. Please do not include information you
                would not want processed this way, such as government ID numbers or health details.
            </p>

            <h2>Cookies and similar storage</h2>
            <ul>
                <li>
                    <strong>Needed to sign in.</strong> When you sign in we set cookies that keep you signed in and protect the
                    sign-in process. The site cannot work for signed-in users without them.
                </li>
                <li>
                    <strong>Your cookie choice.</strong> Your answer to the cookie banner is saved in your browser.
                </li>
                <li>
                    <strong>Google Analytics (optional).</strong> These cookies are set only if you click Accept. Choosing Decline,
                    or ignoring the banner, means no analytics script loads. You can change your mind at any time with the
                    &ldquo;Cookie settings&rdquo; link at the bottom of every page.
                </li>
            </ul>

            <h2>Who helps us run Templateer</h2>
            <p>We share data only with the services needed to provide the site, and only what each one needs:</p>
            <ul>
                <li>
                    <strong>Vercel</strong> hosts the website.
                </li>
                <li>
                    <strong>Neon</strong> hosts our database.
                </li>
                <li>
                    <strong>Stripe</strong> processes subscription payments.
                </li>
                <li>
                    <strong>Google</strong> provides Google sign-in and, if you accept cookies, analytics.
                </li>
                <li>
                    <strong>Anthropic</strong> provides the AI model used for drafting.
                </li>
                <li>
                    <strong>Resend</strong> sends sign-in emails, if you use an email sign-in link.
                </li>
            </ul>
            <p>
                These providers may process data in other countries, including the United States. We do not sell personal data
                and do not share it for advertising.
            </p>

            <h2>How long we keep data</h2>
            <p>
                Account, subscription and saved invoice data are kept while your account exists. The AI draft log is kept for as
                long as your account exists. When you ask us to delete your account, we delete this data, except records we
                must keep by law. Stripe keeps its own payment records as the law requires. Server logs are kept by our host for
                a short period.
            </p>

            <h2>Your choices and rights</h2>
            <p>
                Depending on where you live (for example under the EU and UK GDPR, the Swiss data protection law or California
                law), you can ask to see the personal data we hold about you, correct it, delete it, receive a copy, object to
                some uses, or withdraw a consent you gave. You can also complain to your local data protection authority. To
                make a request, use our <Link href="/contact">contact form</Link>
                {CONTACT_EMAIL ? (
                    <>
                        {" "}
                        or write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                    </>
                ) : null}
                . We will answer within a reasonable time, and within the period the law requires.
            </p>

            <h2>Security</h2>
            <p>
                We use encrypted connections, store passwords only as one-way hashes, and limit who can reach the database. No
                online service can promise perfect security, so please choose a strong password that you do not use elsewhere.
            </p>

            <h2>Children</h2>
            <p>Templateer is not meant for children under 16, and we do not knowingly collect their data.</p>

            <h2>Changes to this policy</h2>
            <p>
                If we change how we handle data, we will update this page and the date at the top. For significant changes we
                will tell signed-in users.
            </p>
        </main>
    );
}
