"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** A dialog that opens over the page. Esc, the Close button and a click outside all close it. */
export default function PreviewModal({ open, onClose, title, heading, children }: { open: boolean; onClose: () => void; title: string; heading?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="pm-modal"
      aria-label={`Preview of ${title}`}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="pm-modal-bar">
        <strong>{heading ?? "Preview: blank template"}</strong>
        <button type="button" className="ghost-button" onClick={onClose}>
          <X size={14} /> Close
        </button>
      </div>
      <div className="pm-modal-body">{open && children}</div>
    </dialog>
  );
}
