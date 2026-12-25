/**
 * Guided tours. Each tour belongs to a kind of page. Steps point at elements with a CSS selector
 * (the page marks them with data-tour="..."). A step whose element is not on the page is skipped,
 * so one tour fits pages that differ (signed in or out, subscribed or not, resume or invoice).
 * "before" can change the page first, for example open a tab, so the person sees what is described.
 */

export type TourStep = {
  /** CSS selector of the element to point at. Without one the step is shown in the middle of the screen. */
  target?: string;
  title: string;
  /** Text, or a function that reads the page when the step is shown. */
  body: string | (() => string);
  before?: () => void | Promise<void>;
};

export type Tour = { id: string; label: string; steps: TourStep[] };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Opens one of the tabs on a template page. */
async function openTab(name: "describe" | "manual" | "document" | "score") {
  const tab = document.querySelector<HTMLElement>(`[data-tour="tab-${name}"]`);
  if (tab && tab.getAttribute("aria-selected") !== "true") {
    tab.click();
    await wait(350);
  }
}

const usageText = () => document.querySelector(".site-header-usage")?.textContent?.trim() ?? "";

const END: TourStep = {
  title: "That is the tour",
  body: "You can run it again at any time with Tour in the top bar.",
};

const HOME: Tour = {
  id: "home",
  label: "Home",
  steps: [
    {
      title: "Welcome to Templateer",
      body: "A one-minute look at how it works. Use the arrow keys or the buttons, and press Esc to leave.",
    },
    {
      target: ".masthead",
      title: "Pick a document",
      body: "Resumes, cover letters, invoices and project management documents. You can fill in and preview any of them for free.",
    },
    {
      target: ".category-block .template-grid",
      title: "Start with a template",
      body: "Open a card to get a guided form. You can also ask Sophie, your AI assistant, to draft it from a short description.",
    },
    {
      target: "#pm-docs",
      title: "Project management library",
      body: "Charters, status reports, RACI matrices and more. Search or filter to find the one you need.",
    },
    {
      target: ".site-header-right",
      title: "Your account",
      body: () =>
        usageText()
          ? `Your allowance for Sophie's drafts is shown here (${usageText()}). Downloading finished files is part of the Pro plan.`
          : "Sign in or create an account here. Signed-in accounts get a free draft from Sophie, and Pro unlocks downloads and 50 drafts a month.",
    },
    END,
  ],
};

const RESUME: Tour = {
  id: "resume",
  label: "Resume",
  steps: [
    {
      title: "Build your resume",
      body: "Here is how a resume goes from idea to download. It takes about a minute.",
    },
    {
      target: '[data-tour="tabs"]',
      title: "One flow, four tabs",
      body: "Move through them in order, or jump to any tab. Whatever you enter is kept as you switch.",
    },
    {
      target: '[data-tour="tab-describe"]',
      before: () => openTab("describe"),
      title: "Ask Sophie",
      body: () =>
        `Say what role you want and paste the job posting if you have one. Sophie, your AI assistant, drafts the whole resume.${usageText() ? ` Your allowance: ${usageText()}.` : ""}`,
    },
    {
      target: '[data-tour="tab-manual"]',
      before: () => openTab("manual"),
      title: "Fill in manually",
      body: "Prefer to write it yourself? Every section is here. You can also edit Sophie's draft here.",
    },
    {
      target: '[data-tour="tab-document"]',
      before: () => openTab("document"),
      title: "Your document",
      body: "See the resume as it will read. It updates as you type, and it shows what is still missing.",
    },
    {
      target: '[data-tour="tab-score"]',
      before: () => openTab("score"),
      title: "ATS score and job match",
      body: "Paste the job posting to see which keywords and duties your resume covers. Red, yellow and green show what to fix, and Fix with Sophie writes the wording for you.",
    },
    {
      target: '[data-tour="preview-blank"]',
      before: () => openTab("document"),
      title: "Preview the blank layout",
      body: "Want to see the layout before you start? This shows the empty template.",
    },
    {
      target: ".action-bar",
      before: () => openTab("document"),
      title: "Download",
      body: () =>
        document.querySelector(".action-bar a")
          ? "This bar stays at the bottom. Anyone can preview, and downloading is part of the Pro plan. If you change the resume with Sophie's suggestions, regenerate it before you download."
          : "This bar stays at the bottom, with your ATS score next to the download button. If you change the resume with Sophie's suggestions, regenerate it before you download.",
    },
    END,
  ],
};

const GENERIC: Tour = {
  id: "template",
  label: "Template",
  steps: [
    {
      title: "How this page works",
      body: "Fill in the document, check how it looks, then download it.",
    },
    {
      target: '[data-tour="tabs"]',
      title: "Choose how to fill it in",
      body: "Ask Sophie, your AI assistant, to draft it from a short description, or fill in each field yourself. You can switch at any time.",
    },
    {
      target: ".pm-describe",
      title: "Describe it",
      body: "Write a few lines about your project and Sophie drafts the content for you to edit.",
    },
    {
      target: '[data-tour="preview-blank"]',
      title: "Preview the blank template",
      body: "See the empty layout before you start.",
    },
    {
      target: ".pm-colours",
      title: "Make it yours",
      body: "Choose the colours. The preview below and your downloaded file both use them.",
    },
    {
      target: ".action-bar, .pm-actions",
      title: "Download",
      body: "Anyone can preview. Downloading the finished Word or Excel file is part of the Pro plan.",
    },
    END,
  ],
};

export function tourForPath(path: string): Tour | null {
  if (path === "/") return HOME;
  if (path.startsWith("/templates/resume-")) return RESUME;
  if (path.startsWith("/templates/") || path.startsWith("/pm-templates/")) return GENERIC;
  return null;
}

export const tourSeenKey = (id: string) => `templateer-tour-seen:${id}`;
