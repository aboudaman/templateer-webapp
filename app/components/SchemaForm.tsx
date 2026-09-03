"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { getFieldIcon } from "./fieldIcons";

type Json = any;

const SUGGESTIONS: Record<string, string[]> = {
  skills: [
    // Broadly applicable, cross-industry
    "Communication", "Leadership", "Problem Solving", "Team Collaboration", "Time Management",
    "Critical Thinking", "Adaptability", "Attention to Detail", "Public Speaking", "Multitasking",
    "Conflict Resolution", "Decision Making", "Customer Service",
    // Business, management & operations
    "Project Management", "Strategic Planning", "Budget Management", "Vendor Management",
    "Contract Negotiation", "Process Improvement", "Quality Assurance", "Inventory Management",
    "Supply Chain Management", "Logistics Coordination", "Scheduling", "Risk Management",
    // Sales, marketing & communications
    "Sales", "Digital Marketing", "Social Media Marketing", "Content Creation", "SEO",
    "Copywriting", "Market Research", "Brand Management", "Public Relations",
    // Finance & accounting
    "Financial Analysis", "Bookkeeping", "Budgeting & Forecasting", "Accounts Payable/Receivable",
    "Payroll Processing", "Tax Preparation",
    // Healthcare
    "Patient Care", "Medical Coding", "Electronic Health Records (EHR)", "HIPAA Compliance",
    // Education
    "Curriculum Development", "Classroom Management", "Lesson Planning", "Student Assessment",
    // Legal & compliance
    "Legal Research", "Contract Review", "Regulatory Compliance",
    // Creative & design
    "Graphic Design", "Adobe Creative Suite", "UX/UI Design", "Video Editing", "Photography",
    // Trades & hospitality
    "Equipment Maintenance", "Safety Compliance", "Event Planning", "Food Safety",
    // Technology
    "Microsoft Excel", "Data Analysis", "JavaScript", "Python", "SQL", "Cloud Platforms (AWS/Azure)",
    "CRM Software (Salesforce/HubSpot)",
  ],
  certifications: [
    "PMP", "Certified ScrumMaster (CSM)", "AWS Certified Developer – Associate",
    "AWS Certified Solutions Architect", "Google Project Management Certificate",
    "Microsoft Certified: Azure Fundamentals", "CompTIA Security+", "Six Sigma Green Belt",
  ],
  signoff: ["Sincerely,", "Best regards,", "Kind regards,", "Warm regards,", "Respectfully,"],
};

function humanize(key: string): string {
  const spaced = key.replace(/([a-z])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function looksLikeLongText(key: string): boolean {
  return /summary|purpose|discussion|description|notes|bio|body/i.test(key);
}

function isComplexValue(value: Json): boolean {
  return Array.isArray(value) || (value !== null && typeof value === "object");
}

function emptyLike(value: Json): Json {
  if (Array.isArray(value)) return [];
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    const out: Json = {};
    for (const key of Object.keys(value)) out[key] = emptyLike(value[key]);
    return out;
  }
  if (typeof value === "number") return 0;
  return "";
}

/** Rough, purely-cosmetic check used for the "filled in" dot next to each tab. */
function hasContent(value: Json): boolean {
  if (Array.isArray(value)) return value.some(hasContent);
  if (value !== null && typeof value === "object") return Object.values(value).some(hasContent);
  if (typeof value === "number") return value !== 0;
  return typeof value === "string" && value.trim().length > 0;
}

function SuggestionChips({ words, onPick }: { words: string[]; onPick: (word: string) => void }) {
  if (!words.length) return null;
  return (
    <div className="chip-row">
      {words.map((word) => (
        <button key={word} type="button" className="chip" onClick={() => onPick(word)}>
          + {word}
        </button>
      ))}
    </div>
  );
}

/** Direct children of an object (nested contact/from/billTo, or one array-item card)
 *  always render as a responsive grid — this is what removes most of the vertical scroll. */
function SchemaObjectFields({
  value,
  onChange,
}: {
  value: Record<string, Json>;
  onChange: (next: Record<string, Json>) => void;
}) {
  return (
    <div className="field-grid">
      {Object.keys(value).map((key) => (
        <SchemaField
          key={key}
          fieldKey={key}
          value={value[key]}
          onChange={(next) => onChange({ ...value, [key]: next })}
          spanFull={isComplexValue(value[key]) || looksLikeLongText(key)}
        />
      ))}
    </div>
  );
}

function SchemaField({
  fieldKey,
  value,
  onChange,
  hideLabel = false,
  spanFull = false,
}: {
  fieldKey: string;
  value: Json;
  onChange: (next: Json) => void;
  hideLabel?: boolean;
  spanFull?: boolean;
}) {
  const suggestions = SUGGESTIONS[fieldKey.toLowerCase()];
  const wrapperClass = `field-group${spanFull ? " full-span" : ""}`;

  // Array of primitives (strings) — one per line, plus suggestion chips if any.
  if (Array.isArray(value) && value.every((v) => v === null || typeof v !== "object")) {
    const current = value.map((v) => String(v).trim().toLowerCase()).filter(Boolean);
    const remainingSuggestions = (suggestions ?? []).filter((s) => !current.includes(s.toLowerCase()));

    return (
      <div className={wrapperClass}>
        {!hideLabel && <label className="field-label">{humanize(fieldKey)}</label>}
        <textarea
          value={value.join("\n")}
          onChange={(e) => onChange(e.target.value.split("\n"))}
          rows={Math.max(3, value.length + 1)}
        />
        <p className="field-hint">One per line.</p>
        <SuggestionChips
          words={remainingSuggestions}
          onPick={(word) => onChange([...value.filter((v) => String(v).trim() !== ""), word])}
        />
      </div>
    );
  }

  // Array of objects — repeatable cards, each laid out as an internal grid.
  if (Array.isArray(value)) {
    return (
      <div className={wrapperClass}>
        <div className="array-header">
          {!hideLabel && <label className="field-label">{humanize(fieldKey)}</label>}
          {value.length > 0 && (
            <button type="button" className="ghost-button" onClick={() => onChange([...value, emptyLike(value[0])])}>
              <Plus size={14} /> Add
            </button>
          )}
        </div>
        {value.length === 0 && (
          <p className="field-hint">None yet — add more detail to your description and draft again.</p>
        )}
        {value.map((item, idx) => (
          <div className="array-item-card" key={idx}>
            <div className="array-item-header">
              <span>
                {humanize(fieldKey)} {idx + 1}
              </span>
              <button
                type="button"
                className="ghost-button danger"
                onClick={() => onChange(value.filter((_: Json, i: number) => i !== idx))}
              >
                <Trash2 size={14} /> Remove
              </button>
            </div>
            <SchemaObjectFields
              value={item}
              onChange={(next) => {
                const copy = [...value];
                copy[idx] = next;
                onChange(copy);
              }}
            />
          </div>
        ))}
      </div>
    );
  }

  // Nested object (not array) — its own compact grid, inline.
  if (value !== null && typeof value === "object") {
    return (
      <div className={wrapperClass}>
        {!hideLabel && <label className="field-label">{humanize(fieldKey)}</label>}
        <div className="nested-fields">
          <SchemaObjectFields value={value} onChange={onChange} />
        </div>
      </div>
    );
  }

  // Primitive scalar.
  const stringValue = value === null || value === undefined ? "" : String(value);
  const isLong = looksLikeLongText(fieldKey) || stringValue.length > 60;

  return (
    <div className={wrapperClass}>
      {!hideLabel && <label className="field-label">{humanize(fieldKey)}</label>}
      {isLong ? (
        <textarea value={stringValue} onChange={(e) => onChange(e.target.value)} rows={3} />
      ) : (
        <input
          type={typeof value === "number" ? "number" : "text"}
          value={stringValue}
          onChange={(e) => onChange(typeof value === "number" ? Number(e.target.value) : e.target.value)}
        />
      )}
      {suggestions && <SuggestionChips words={suggestions} onPick={(word) => onChange(word)} />}
    </div>
  );
}

/**
 * The form for a full template draft. Top-level fields become horizontal
 * tabs (Contact, Experience, Education, Skills, ...) instead of one long
 * stacked page — you jump straight to the section you want instead of
 * scrolling past everything else.
 */
export default function SchemaForm({
  value,
  onChange,
}: {
  value: Record<string, Json>;
  onChange: (next: Record<string, Json>) => void;
}) {
  const keys = Object.keys(value);
  const [activeKey, setActiveKey] = useState(keys[0]);
  const safeActiveKey = keys.includes(activeKey) ? activeKey : keys[0];

  return (
    <div>
      <div className="tab-bar" role="tablist">
        {keys.map((key) => {
          const Icon = getFieldIcon(key);
          return (
            <button
              key={key}
              role="tab"
              type="button"
              className={`tab${key === safeActiveKey ? " tab-active" : ""}`}
              aria-selected={key === safeActiveKey}
              onClick={() => setActiveKey(key)}
            >
              <Icon size={15} />
              {humanize(key)}
              {hasContent(value[key]) && <span className="tab-dot-filled" />}
            </button>
          );
        })}
      </div>
      <div className="tab-panel" key={safeActiveKey}>
        <SchemaField
          fieldKey={safeActiveKey}
          value={value[safeActiveKey]}
          onChange={(next) => onChange({ ...value, [safeActiveKey]: next })}
          hideLabel
        />
      </div>
    </div>
  );
}
