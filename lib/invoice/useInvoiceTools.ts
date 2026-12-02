"use client";

import { useCallback, useEffect, useState } from "react";
import type { InvoiceTools } from "./types";

/**
 * Loads a subscriber's saved clients, numbering and saved details.
 * `onLoaded` (keep it stable with useCallback) runs once the first load finishes.
 */
export function useInvoiceTools(enabled: boolean, onLoaded?: (tools: InvoiceTools) => void) {
  const [tools, setTools] = useState<InvoiceTools | null>(null);

  const reload = useCallback(async (): Promise<InvoiceTools | null> => {
    try {
      const res = await fetch("/api/invoice/tools");
      if (!res.ok) return null;
      const next = (await res.json()) as InvoiceTools;
      setTools(next);
      return next;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetch("/api/invoice/tools")
      .then((r) => (r.ok ? r.json() : null))
      .then((t: InvoiceTools | null) => {
        if (cancelled || !t) return;
        setTools(t);
        onLoaded?.(t);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled, onLoaded]);

  return { tools: enabled ? tools : null, reload };
}
