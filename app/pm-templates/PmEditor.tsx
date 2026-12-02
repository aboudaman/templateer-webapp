"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Download, Palette, Plus, RotateCcw, Sparkles } from "lucide-react";
import type { PmTemplate } from "@/lib/pm/types";
import type { PmFill } from "@/lib/pm/fill";
import { DATE_COLUMN } from "@/lib/pm/fill";
import { barShare, computeTable, ganttModel, heatCounts, todaySerial, type ComputedTable } from "@/lib/pm/compute";
import { COLOUR_BLIND_STATUS, DEFAULT_THEME, sanitizeTheme, statusColours, type PmTheme } from "@/lib/pm/theme";
import PmPreview from "./PmPreview";

const noop = () => () => {};
const storageKey = (slug: string) => `pm-fill:${slug}`;
const THEME_KEY = "pm-theme";

function loadTheme(): PmTheme {
  try {
    return sanitizeTheme(JSON.parse(localStorage.getItem(THEME_KEY) ?? "null"));
  } catch {
    return DEFAULT_THEME;
  }
}

const ACCENT_CHOICES = ["#1F3A5F", "#0F766E", "#4C1D95", "#374151", "#9A3412"];

function blankFill(t: PmTemplate): PmFill {
  return t.blocks.map((b) => {
    if (b.kind === "fields") return b.items.map(() => "");
    if (b.kind === "heatmap") return null;
    if (b.kind === "text") return "";
    if (b.kind === "checklist") return b.items.map(() => false);
    return Array.from({ length: b.firstCol?.length ?? b.rows ?? 5 }, () => b.cols.map(() => ""));
  });
}

/** Restores what the person typed earlier in this browser, if it still fits the template. */
function loadFill(t: PmTemplate): PmFill {
  const blank = blankFill(t);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(t.slug)) ?? "null");
    if (!Array.isArray(saved) || saved.length !== blank.length) return blank;
    return blank.map((empty, i) => {
      const v = saved[i];
      const b = t.blocks[i];
      if (b.kind === "heatmap") return null;
      if (b.kind === "text") return typeof v === "string" ? v : "";
      if (b.kind === "table") {
        if (!Array.isArray(v) || v.length === 0) return empty;
        return v.map((row: unknown) => b.cols.map((_, c) => (Array.isArray(row) && typeof row[c] === "string" ? row[c] : "")));
      }
      return Array.isArray(v) && v.length === (empty as unknown[]).length ? v : empty;
    });
  } catch {
    return blank;
  }
}

export default function PmEditor(props: { template: PmTemplate; signedIn: boolean; subscribed: boolean }) {
  // Until the page is running in the browser, show the plain preview (also what search engines see).
  const ready = useSyncExternalStore(noop, () => true, () => false);
  if (!ready) return <PmPreview template={props.template} />;
  return <Editor {...props} />;
}

function Editor({ template, signedIn, subscribed }: { template: PmTemplate; signedIn: boolean; subscribed: boolean }) {
  const router = useRouter();
  const [fill, setFill] = useState<PmFill>(() => loadFill(template));
  const [theme, setThemeState] = useState<PmTheme>(() => loadTheme());
  const [today] = useState(() => todaySerial());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formatName = template.format === "docx" ? "Word" : "Excel";

  function change(next: PmFill) {
    setFill(next);
    try {
      localStorage.setItem(storageKey(template.slug), JSON.stringify(next));
    } catch {
      /* private browsing or storage full: the form still works, it just isn't remembered */
    }
  }
  function setBlock(i: number, value: PmFill[number]) {
    const next = fill.slice();
    next[i] = value;
    change(next);
  }
  function setCell(i: number, r: number, c: number, value: string) {
    const rows = (fill[i] as string[][]).map((row) => row.slice());
    rows[r][c] = value;
    setBlock(i, rows);
  }
  function setTheme(next: PmTheme) {
    setThemeState(next);
    try {
      localStorage.setItem(THEME_KEY, JSON.stringify(next));
    } catch {
      /* not remembered, still applied */
    }
  }
  function clearAll() {
    if (!window.confirm("Clear everything you typed in this template?")) return;
    change(blankFill(template));
  }

  async function download() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/pm-templates/${template.slug}/download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fill, theme }),
      });
      if (res.status === 401) {
        router.push(`/sign-in?callbackUrl=${encodeURIComponent(`/pm-templates/${template.slug}`)}`);
        return;
      }
      if (res.status === 402) {
        router.push("/pricing");
        return;
      }
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "The download failed. Try again.");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `${template.slug}.${template.format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The download failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const usesStatus = template.blocks.some((b) => b.kind === "heatmap" || (b.kind === "table" && (b.cf?.length ?? 0) > 0));
  const usesChart = template.blocks.some((b) => b.kind === "table" && ((b.bars?.length ?? 0) > 0 || b.gantt));
  const good = statusColours(theme.good);
  const warn = statusColours(theme.warn);
  const bad = statusColours(theme.bad);
  const vars = {
    "--pm-accent": theme.accent,
    "--pm-chart": theme.chart,
    "--pm-good-bg": good.bg,
    "--pm-good-fg": good.fg,
    "--pm-warn-bg": warn.bg,
    "--pm-warn-fg": warn.fg,
    "--pm-bad-bg": bad.bg,
    "--pm-bad-fg": bad.fg,
  } as React.CSSProperties;
  const computedTables: Array<ComputedTable | null> = template.blocks.map((b, i) =>
    b.kind === "table" ? computeTable(b, fill[i] as string[][], today) : null
  );

  return (
    <>
      <div className="pm-actions">
        {subscribed ? (
          <button type="button" className="submit-button" onClick={download} disabled={busy}>
            <Download size={15} /> {busy ? "Preparing…" : `Download ${formatName} file`}
          </button>
        ) : (
          <>
            <Link className="submit-button" href="/pricing">
              <Sparkles size={15} /> Subscribe to download
            </Link>
            {!signedIn && (
              <Link className="ghost-button" href={`/sign-in?callbackUrl=${encodeURIComponent(`/pm-templates/${template.slug}`)}`}>
                Sign in
              </Link>
            )}
          </>
        )}
        <button type="button" className="ghost-button" onClick={clearAll}>
          <RotateCcw size={14} /> Clear
        </button>
        <span className="hint">Fill it in here for free. Your entries are kept in this browser.</span>
      </div>
      {error && <div className="error-box" style={{ marginTop: 0, marginBottom: 16 }}>{error}</div>}

      <section className="pm-colours" aria-labelledby="pm-colours-title">
        <h2 className="pm-colours-title" id="pm-colours-title">
          <Palette size={18} /> Choose your colours
        </h2>
        <p className="pm-colours-sub">The preview below and your downloaded file use these colours.</p>
        <div className="pm-colour-grid">
          <ColourField label="Headings and table headers" value={theme.accent} onChange={(v) => setTheme({ ...theme, accent: v })} choices={ACCENT_CHOICES} />
          {usesChart && <ColourField label="Progress bars and Gantt chart" value={theme.chart} onChange={(v) => setTheme({ ...theme, chart: v })} />}
          {usesStatus && (
            <>
              <ColourField label="Good: on track, done, low risk" value={theme.good} onChange={(v) => setTheme({ ...theme, good: v })} />
              <ColourField label="Warning: watch, medium risk" value={theme.warn} onChange={(v) => setTheme({ ...theme, warn: v })} />
              <ColourField label="Critical: late, over budget, high risk" value={theme.bad} onChange={(v) => setTheme({ ...theme, bad: v })} />
            </>
          )}
        </div>
        <div className="pm-colour-actions">
          {usesStatus && (
            <>
              <button type="button" className="ghost-button" onClick={() => setTheme({ ...theme, good: DEFAULT_THEME.good, warn: DEFAULT_THEME.warn, bad: DEFAULT_THEME.bad })}>
                Standard green, amber, red
              </button>
              <button type="button" className="ghost-button" onClick={() => setTheme({ ...theme, ...COLOUR_BLIND_STATUS })}>
                Colour-blind safe
              </button>
            </>
          )}
          <button type="button" className="ghost-button" onClick={() => setTheme(DEFAULT_THEME)}>
            Reset all colours
          </button>
        </div>
        <p className="pm-note">
          Green, amber and red status colours are the usual project-reporting convention. The colours you choose are used in the downloaded file as well.
        </p>
      </section>

      <article className="pm-paper" aria-label={template.name} style={vars}>
        <h1 className="pm-doc-title">{template.name}</h1>
        <p className="pm-doc-sub">
          {template.area} management | {template.group}
        </p>

        {template.blocks.map((b, i) => {
          if (b.kind === "fields") {
            const values = fill[i] as string[];
            return (
              <div className="pm-fields" key={i}>
                {b.items.map((label, k) => (
                  <FieldInput key={label} label={label} value={values[k] ?? ""} onChange={(v) => setBlock(i, values.map((x, j) => (j === k ? v : x)))} />
                ))}
              </div>
            );
          }
          if (b.kind === "text") {
            return (
              <section key={i}>
                <h2>{b.label}</h2>
                <textarea
                  className="pm-textarea"
                  rows={Math.max(3, b.lines ?? 4)}
                  value={(fill[i] as string) ?? ""}
                  placeholder={b.hint}
                  aria-label={b.label}
                  onChange={(e) => setBlock(i, e.target.value)}
                />
              </section>
            );
          }
          if (b.kind === "heatmap") {
            let source: ComputedTable | null = null;
            for (let k = i - 1; k >= 0; k--) if (computedTables[k]) { source = computedTables[k]; break; }
            const counts = source ? heatCounts(source, b.probCol, b.impactCol) : [];
            return (
              <section key={i}>
                <h2>{b.label}</h2>
                <table className="pm-heat">
                  <thead>
                    <tr>
                      <th>Probability / Impact</th>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <th key={n}>{n}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[5, 4, 3, 2, 1].map((p, ri) => (
                      <tr key={p}>
                        <th>{p}</th>
                        {[1, 2, 3, 4, 5].map((n, ci) => (
                          <td key={n} className={p * n >= 15 ? "cf-red" : p * n >= 8 ? "cf-amber" : "cf-green"}>
                            {counts[ri]?.[ci] ?? 0}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            );
          }
          if (b.kind === "checklist") {
            const ticks = fill[i] as boolean[];
            return (
              <section key={i}>
                <h2>{b.label}</h2>
                <ul className="pm-checks pm-checks-live">
                  {b.items.map((item, k) => (
                    <li key={item}>
                      <label>
                        <input type="checkbox" checked={ticks[k] ?? false} onChange={(e) => setBlock(i, ticks.map((x, j) => (j === k ? e.target.checked : x)))} />
                        {item}
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            );
          }
          const rows = fill[i] as string[][];
          const computed = computedTables[i]!;
          const gantt = ganttModel(b, computed, today);
          return (
            <section key={i}>
              {b.label && <h2>{b.label}</h2>}
              <div className="pm-table-scroll">
                <table className="pm-table">
                  <thead>
                    <tr>
                      {b.cols.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                      {gantt?.heads.map((h, k) => (
                        <th key={`g${k}`} className={`g${h.today ? " today" : ""}`} title="Week starting">
                          {h.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, r) => (
                      <tr key={r}>
                        {b.cols.map((c, ci) => {
                          const colour = computed.rows[r]?.colour[c];
                          const cls = colour ? ` cf-${colour}` : "";
                          if (ci === 0 && b.firstCol) {
                            return <td className="pre" key={c}>{b.firstCol[r]}</td>;
                          }
                          if (b.calc?.[c]) {
                            const text = computed.rows[r]?.display[c] ?? "";
                            const share = b.bars?.includes(c) ? barShare(text) : null;
                            return (
                              <td className={`calc${cls}`} key={c} title={share !== null ? `${Math.round(share * 100)}%` : undefined}>
                                {share !== null ? (
                                  <span className="pm-bar" role="img" aria-label={`${Math.round(share * 100)} percent`}>
                                    <i style={{ width: `${share * 100}%` }} />
                                  </span>
                                ) : (
                                  text
                                )}
                              </td>
                            );
                          }
                          return (
                            <td className={`edit${cls}`} key={c}>
                              <input
                                type={DATE_COLUMN.test(c) ? "date" : "text"}
                                placeholder={b.pct?.includes(c) ? "e.g. 50%" : undefined}
                                value={row[ci] ?? ""}
                                aria-label={`${c}, row ${r + 1}`}
                                onChange={(e) => setCell(i, r, ci, e.target.value)}
                              />
                            </td>
                          );
                        })}
                        {gantt?.heads.map((_, k) => (
                          <td key={`g${k}`} className={`g ${gantt.cell(r, k)}`} />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  {b.sum && (
                    <tfoot>
                      <tr>
                        {b.cols.map((c, ci) => (
                          <td key={c}>{ci === 0 ? "Total" : (computed.sums[c] ?? "")}</td>
                        ))}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
              {!b.firstCol && (
                <button
                  type="button"
                  className="ghost-button pm-add-row"
                  onClick={() => setBlock(i, [...rows, b.cols.map(() => "")])}
                >
                  <Plus size={14} /> Add row
                </button>
              )}
              {b.note && <p className="pm-note">{b.note}</p>}
              {b.calc && <p className="pm-note">Shaded columns calculate as you type, and the Excel file calculates them the same way.</p>}
            </section>
          );
        })}
      </article>
    </>
  );
}

function FieldInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <>
      <div>{label}</div>
      <div className="edit">
        <input value={value} aria-label={label} onChange={(e) => onChange(e.target.value)} />
      </div>
    </>
  );
}

function ColourField({ label, value, onChange, choices }: { label: string; value: string; onChange: (v: string) => void; choices?: string[] }) {
  return (
    <div className="pm-colour-field">
      <span>{label}</span>
      <div className="pm-colour-row">
        <input type="color" value={value} aria-label={label} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        {choices?.map((c) => (
          <button
            key={c}
            type="button"
            className="pm-swatch"
            style={{ background: c }}
            aria-label={`Use ${c}`}
            aria-pressed={value.toUpperCase() === c}
            onClick={() => onChange(c)}
          />
        ))}
      </div>
    </div>
  );
}
