import { useSyncExternalStore } from "react";
import type { RoleSelection } from "./categories";

/**
 * What the visitor has already given us, shared between the resume and cover
 * letter pages so nothing has to be uploaded twice. It lives only in this
 * browser tab (sessionStorage) and is gone when the tab is closed.
 */
export interface Workspace {
  role: RoleSelection | null;
  jobDescription: string;
  jobTitle: string; // the job applied for, reused by the cover letter
  company: string;
  resume: { name: string; text: string } | null; // an uploaded resume, as text
  resumeData: Record<string, unknown> | null; // a resume built or drafted on this site
}

const EMPTY: Workspace = { role: null, jobDescription: "", jobTitle: "", company: "", resume: null, resumeData: null };
const KEY = "templateer-workspace";

let cache: Workspace | null = null;
const listeners = new Set<() => void>();

function load(): Workspace {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw) return { ...EMPTY, ...(JSON.parse(raw) as Partial<Workspace>) };
  } catch {
    // Storage blocked or corrupt — start empty.
  }
  return EMPTY;
}

function getWorkspace(): Workspace {
  if (!cache) cache = load();
  return cache;
}

export function updateWorkspace(patch: Partial<Workspace>) {
  cache = { ...getWorkspace(), ...patch };
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Too large or blocked — it still works for this page view.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Current shared workspace. Empty during server render and hydration, then the saved values. */
export function useWorkspace(): Workspace {
  return useSyncExternalStore(subscribe, getWorkspace, () => EMPTY);
}

/** True when a built/drafted resume has enough in it to write a cover letter from. */
export function hasUsableResumeData(data: Record<string, unknown> | null): boolean {
  if (!data) return false;
  const contact = data.contact as Record<string, unknown> | undefined;
  const experience = Array.isArray(data.experience) ? data.experience : [];
  const hasName = typeof contact?.fullName === "string" && contact.fullName.trim().length > 0;
  const hasJob = experience.some((j) => {
    const job = j as Record<string, unknown>;
    return typeof job?.title === "string" && job.title.trim().length > 0;
  });
  return hasName && hasJob;
}
