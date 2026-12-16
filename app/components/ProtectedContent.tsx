"use client";

import { useEffect, useState, type ReactNode } from "react";
import { EyeOff } from "lucide-react";

/**
 * Wraps a template or document preview so it is harder to lift off the page:
 * no selecting, copying, dragging or right-click, hidden when printed, watermarked,
 * and blurred while the window is not in focus or after a Print Screen key press.
 *
 * A browser cannot truly stop a screenshot or someone reading the page source. This raises
 * the effort; the real protection is that downloads are checked on the server.
 */
export default function ProtectedContent({ children, active = true }: { children: ReactNode; active?: boolean }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!active) return;
    const hide = () => setHidden(true);
    const show = () => setHidden(false);
    const onVisibility = () => (document.hidden ? hide() : show());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen" || (e.metaKey && e.shiftKey && ["3", "4", "5"].includes(e.key))) {
        hide();
        navigator.clipboard?.writeText("").catch(() => {});
        window.setTimeout(show, 2000);
      }
    };
    window.addEventListener("blur", hide);
    window.addEventListener("focus", show);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keyup", onKey);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("blur", hide);
      window.removeEventListener("focus", show);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("keydown", onKey);
    };
  }, [active]);

  if (!active) return <>{children}</>;

  const stop = (e: React.SyntheticEvent) => e.preventDefault();
  return (
    <div
      className={`protected${hidden ? " protected-hidden" : ""}`}
      onCopy={stop}
      onCut={stop}
      onContextMenu={stop}
      onDragStart={stop}
      onSelectCapture={stop}
    >
      <div className="protected-inner">{children}</div>
      {hidden && (
        <div className="protected-notice" role="status">
          <EyeOff size={18} /> Preview hidden. Click back into the page to show it again.
        </div>
      )}
    </div>
  );
}
