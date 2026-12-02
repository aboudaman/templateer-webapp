import type { Metadata } from "next";
import { pmSummaries } from "@/lib/pm/catalog";
import PmLibrary from "./PmLibrary";
import "./pm.css";

export const metadata: Metadata = {
  title: "Project management templates",
  description:
    "Blank PMBOK-aligned project templates: plans, registers, logs and forms for every knowledge area. Preview for free, download as Word or Excel.",
};

export default function PmTemplatesPage() {
  const templates = pmSummaries();
  return (
    <main className="shell shell-wide">
      <div className="masthead">
        <h1>Project management templates</h1>
        <p>
          {templates.length} blank, PMBOK-aligned templates: plans, registers, logs and forms for every knowledge area.
          Preview any of them for free. Downloading the Word or Excel file is part of the Unlimited plan.
        </p>
      </div>
      <PmLibrary templates={templates} />
    </main>
  );
}
