"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { tourForPath, tourSeenKey, type Tour, type TourStep } from "./tours";

export const START_TOUR_EVENT = "templateer:start-tour";

const PAD = 6;
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

async function waitFor(selector: string, ms: number): Promise<HTMLElement | null> {
  const end = performance.now() + ms;
  for (;;) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el && el.getBoundingClientRect().width > 0) return el;
    if (performance.now() > end) return null;
    await nextFrame();
  }
}

function seen(id: string): boolean {
  try {
    return localStorage.getItem(tourSeenKey(id)) === "1";
  } catch {
    return true; // cannot remember, so do not start on its own
  }
}
function markSeen(id: string) {
  try {
    localStorage.setItem(tourSeenKey(id), "1");
  } catch {
    /* ignore */
  }
}

type Box = { top: number; left: number; width: number; height: number };

/** Walks the person through a page. Starts once on a first visit, and again from the Tour button. */
export default function TourHost() {
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const [tour, setTour] = useState<Tour | null>(null);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [popSize, setPopSize] = useState({ w: 340, h: 180 });
  const [vp, setVp] = useState({ w: 1200, h: 800 });

  const targetEl = useRef<HTMLElement | null>(null);
  const token = useRef(0);
  const startTab = useRef<HTMLElement | null>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const active = useRef<Tour | null>(null);

  const finish = useCallback(async () => {
    token.current++;
    const t = active.current;
    active.current = null;
    if (t) markSeen(t.id);
    setTour(null);
    setBox(null);
    targetEl.current = null;
    const tab = startTab.current;
    startTab.current = null;
    if (tab && tab.isConnected && tab.getAttribute("aria-selected") !== "true") tab.click();
  }, []);

  /** Shows step i, skipping steps whose element is not on the page. d is the direction of travel. */
  const goTo = useCallback(
    async (t: Tour, from: number, d: 1 | -1) => {
      const mine = ++token.current;
      let i = from;
      let dir = d;
      while (i < t.steps.length) {
        const step: TourStep = t.steps[i];
        await step.before?.();
        if (mine !== token.current) return;
        if (!step.target) {
          targetEl.current = null;
          setBox(null);
          setIndex(i);
          return;
        }
        const el = await waitFor(step.target, 1500);
        if (mine !== token.current) return;
        if (el) {
          targetEl.current = el;
          el.scrollIntoView({ block: "center", behavior: "auto" });
          await nextFrame();
          setIndex(i);
          return;
        }
        i += dir;
        if (i < 0) {
          // Nothing before this step can be shown, so go forward from the start.
          i = 0;
          dir = 1;
        }
      }
      void finish();
    },
    [finish]
  );

  const start = useCallback(
    (t: Tour | null) => {
      if (!t || active.current) return;
      startTab.current = document.querySelector<HTMLElement>('[data-tour^="tab-"][aria-selected="true"]');
      active.current = t;
      setTour(t);
      setIndex(0);
      void goTo(t, 0, 1);
    },
    [goTo]
  );

  // First visit: start on its own, after the page has settled.
  useEffect(() => {
    const t = tourForPath(pathname);
    if (!t || seen(t.id)) return;
    const timer = window.setTimeout(() => {
      if (document.querySelector("dialog[open]")) return;
      start(t);
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [pathname, start]);

  // The Tour button in the header.
  useEffect(() => {
    const onStart = () => start(tourForPath(pathRef.current));
    window.addEventListener(START_TOUR_EVENT, onStart);
    return () => window.removeEventListener(START_TOUR_EVENT, onStart);
  }, [start]);

  // A page change ends the tour.
  useEffect(() => {
    if (active.current) void finish();
  }, [pathname, finish]);

  // Keep the highlight on the element, even if the page moves or resizes.
  useEffect(() => {
    if (!tour) return;
    let raf = 0;
    const tick = () => {
      setVp((v) => (v.w === window.innerWidth && v.h === window.innerHeight ? v : { w: window.innerWidth, h: window.innerHeight }));
      const el = targetEl.current;
      if (el && el.isConnected) {
        const r = el.getBoundingClientRect();
        setBox((b) =>
          b && Math.abs(b.top - r.top) < 0.5 && Math.abs(b.left - r.left) < 0.5 && Math.abs(b.width - r.width) < 0.5 && Math.abs(b.height - r.height) < 0.5
            ? b
            : { top: r.top, left: r.left, width: r.width, height: r.height }
        );
      }
      const p = popRef.current;
      if (p) setPopSize((s) => (Math.abs(s.w - p.offsetWidth) < 1 && Math.abs(s.h - p.offsetHeight) < 1 ? s : { w: p.offsetWidth, h: p.offsetHeight }));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [tour]);

  // Keyboard.
  useEffect(() => {
    if (!tour) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void finish();
      else if (e.key === "ArrowRight") void goTo(tour, index + 1, 1);
      else if (e.key === "ArrowLeft" && index > 0) void goTo(tour, index - 1, -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tour, index, goTo, finish]);

  // Move focus into the card when a step appears, so screen readers read it.
  useEffect(() => {
    if (tour) popRef.current?.focus({ preventScroll: true });
  }, [tour, index]);

  if (!tour) return null;
  const step = tour.steps[index];
  if (!step) return null;
  const last = index === tour.steps.length - 1;
  const body = typeof step.body === "function" ? step.body() : step.body;

  const popW = Math.min(360, vp.w - 24);
  let popStyle: React.CSSProperties;
  if (!box || box.height > vp.h * 0.6) {
    // Centered steps, or a target too tall to sit next to.
    popStyle = box
      ? { left: Math.max(12, (vp.w - popW) / 2), bottom: 20, width: popW }
      : { left: Math.max(12, (vp.w - popW) / 2), top: Math.max(12, (vp.h - popSize.h) / 2 - 20), width: popW };
  } else {
    const below = vp.h - (box.top + box.height) - PAD;
    const above = box.top - PAD;
    const left = Math.min(Math.max(12, box.left), vp.w - popW - 12);
    if (below >= popSize.h + 16 || below >= above) {
      popStyle = { left, top: Math.min(box.top + box.height + PAD + 12, vp.h - popSize.h - 12), width: popW };
    } else {
      popStyle = { left, top: Math.max(12, box.top - PAD - 12 - popSize.h), width: popW };
    }
  }

  const ui = (
    <div className="tour-root">
      <div className="tour-blocker" onClick={() => void 0} />
      {box ? (
        <div
          className="tour-spot"
          style={{ top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }}
        />
      ) : (
        <div className="tour-dim" />
      )}
      <div ref={popRef} className="tour-card" style={popStyle} role="dialog" aria-modal="false" aria-live="polite" aria-label={step.title} tabIndex={-1}>
        <button type="button" className="tour-close" onClick={() => void finish()} aria-label="Close the tour">
          <X size={15} />
        </button>
        <h2>{step.title}</h2>
        <p>{body}</p>
        <div className="tour-foot">
          <span className="tour-count">
            {index + 1} of {tour.steps.length}
          </span>
          <div className="tour-actions">
            {index > 0 && (
              <button type="button" className="ghost-button" onClick={() => void goTo(tour, index - 1, -1)}>
                <ArrowLeft size={14} /> Back
              </button>
            )}
            <button type="button" className="submit-button" onClick={() => (last ? void finish() : void goTo(tour, index + 1, 1))}>
              {last ? "Done" : index === 0 ? "Start" : "Next"} {!last && <ArrowRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
  return createPortal(ui, document.body);
}
