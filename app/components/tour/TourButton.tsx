"use client";

import { usePathname } from "next/navigation";
import { CircleHelp } from "lucide-react";
import { tourForPath } from "./tours";
import { START_TOUR_EVENT } from "./TourHost";

/** A "?" in the top bar that replays the tour. Only shown on pages that have one. */
export default function TourButton() {
  const pathname = usePathname();
  if (!tourForPath(pathname)) return null;
  return (
      <button
          type="button"
          className="ghost-button tour-icon-button"
          onClick={() => window.dispatchEvent(new Event(START_TOUR_EVENT))}
          aria-label="Take the tour"
          title="Take the tour"
      >
        <CircleHelp size={17} aria-hidden="true" />
      </button>
  );
}
