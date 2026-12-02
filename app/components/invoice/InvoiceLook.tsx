"use client";

import { ImageUp } from "lucide-react";
import {
  ACCENT_PRESETS,
  DEFAULT_ACCENT,
  DEFAULT_DESIGN,
  accentOf,
  styleOf,
  type InvoiceDesign,
} from "@/lib/invoice/palette";
import "./invoice.css";

const STYLES = [
  { id: "Clean" as const, key: "clean" as const, note: "Light, with thin lines" },
  { id: "Formal" as const, key: "formal" as const, note: "Title band and boxed sections" },
];

/** Style, brand colour and logo for the invoice. */
export default function InvoiceLook({
  design,
  onDesign,
  logoDataUrl,
  logoIsSaved,
  logoError,
  onLogoSelect,
  onLogoRemove,
}: {
  design: unknown;
  onDesign: (next: InvoiceDesign) => void;
  logoDataUrl: string | null;
  /** True when the logo shown is the one saved to the account, not one chosen on this page. */
  logoIsSaved: boolean;
  logoError: string | null;
  onLogoSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLogoRemove: () => void;
}) {
  const style = styleOf(design);
  const accent = `#${accentOf(design)}`;

  function chooseStyle(next: "Clean" | "Formal") {
    // Switching style also switches the colour, unless the person picked their own.
    const wasDefault = accent.toUpperCase() === DEFAULT_ACCENT[style].toUpperCase();
    onDesign({
      style: next,
      accentColor: wasDefault ? DEFAULT_ACCENT[next === "Formal" ? "formal" : "clean"] : accent,
    });
  }

  return (
    <div className="invoice-look">
      <h3>Look</h3>
      <div className="look-grid">
        <div>
          <span className="field-label">Style</span>
          <div className="style-cards" role="radiogroup" aria-label="Invoice style">
            {STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={style === s.key}
                className={`style-card${style === s.key ? " style-card-on" : ""}`}
                onClick={() => chooseStyle(s.id)}
                style={{ "--swatch": accent } as React.CSSProperties}
              >
                <span className={`mini mini-${s.key}`} aria-hidden="true">
                  <i className="mini-title" />
                  <i className="mini-line" />
                  <i className="mini-line short" />
                  <i className="mini-table" />
                </span>
                <strong>{s.id}</strong>
                <span>{s.note}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="field-label">Colour</span>
          <div className="swatches">
            {ACCENT_PRESETS.map((c) => (
              <button
                key={c.hex}
                type="button"
                className={`swatch${accent.toUpperCase() === c.hex.toUpperCase() ? " swatch-on" : ""}`}
                style={{ background: c.hex }}
                aria-label={c.name}
                title={c.name}
                onClick={() => onDesign({ ...DEFAULT_DESIGN, ...(design as object), style: style === "formal" ? "Formal" : "Clean", accentColor: c.hex })}
              />
            ))}
            <label className="swatch-custom" title="Pick any colour">
              <input
                type="color"
                value={accent}
                onChange={(e) => onDesign({ style: style === "formal" ? "Formal" : "Clean", accentColor: e.target.value.toUpperCase() })}
                aria-label="Custom colour"
              />
              <span>Custom</span>
            </label>
          </div>

          <span className="field-label" style={{ marginTop: 16 }}>Logo (optional)</span>
          {logoDataUrl ? (
            <div className="logo-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoDataUrl} alt="Logo preview" />
              <button type="button" className="ghost-button danger" onClick={onLogoRemove}>
                Remove
              </button>
            </div>
          ) : (
            <div className="logo-drop">
              <ImageUp size={18} />
              <input type="file" accept="image/png,image/jpeg" onChange={onLogoSelect} />
            </div>
          )}
          <p className="field-hint">
            {logoIsSaved
              ? "Your saved logo. Remove removes it from this invoice only; use Save my business details to change what is saved."
              : "PNG or JPEG, up to 2MB. Appears at the top of the invoice."}
          </p>
          {logoError && <p className="field-hint field-error">{logoError}</p>}
        </div>
      </div>
    </div>
  );
}
