"use client";

import { usePathname } from "next/navigation";
import { CircleHelp } from "lucide-react";
import { tourForPath } from "./tours";
import { START_TOUR_EVENT } from "./TourHost";

/** "Tour" in the top bar. Only shown on pages that have a tour. */
export default function TourButton() {
  const pathname = usePathname();
  if (!tourForPath(pathname)) return null;
  return (
    <button type="button" className="ghost-button" onClick={() => window.dispatchEvent(new Event(START_TOUR_EVENT))}>
      <CircleHelp size={14} /> Tour
    </button>
  );
}
