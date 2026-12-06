import { columnHint } from "@/lib/pm/hints";
import type { PmTemplate } from "@/lib/pm/types";

/** Shows a template the way it will look in the downloaded file: headings, empty boxes and tables. */
export default function PmPreview({ template }: { template: PmTemplate }) {
  return (
    <article className="pm-paper" aria-label={`Preview of ${template.name}`}>
      <h1 className="pm-doc-title">{template.name}</h1>
      <p className="pm-doc-sub">
        {template.area} management | {template.group}
      </p>

      {template.blocks.map((b, i) => {
        if (b.kind === "fields") {
          return (
            <div className="pm-fields" key={i}>
              {b.items.map((label) => (
                <FieldRow key={label} label={label} />
              ))}
            </div>
          );
        }
        if (b.kind === "text") {
          return (
            <section key={i}>
              <h2>{b.label}</h2>
              <div className="pm-box" style={{ minHeight: 28 * Math.min(4, b.lines ?? 4) }}>
                {b.hint}
              </div>
            </section>
          );
        }
        if (b.kind === "heatmap") {
          return (
            <p className="pm-note" key={i}>
              The Excel file adds a heat map under the register that counts your risks by probability and impact.
            </p>
          );
        }
        if (b.kind === "checklist") {
          return (
            <section key={i}>
              <h2>{b.label}</h2>
              <ul className="pm-checks">
                {b.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          );
        }
        const rows = b.firstCol?.length ?? 3;
        return (
          <section key={i}>
            {b.label && <h2>{b.label}</h2>}
            <div className="pm-table-scroll">
              <table className="pm-table">
                <thead>
                  <tr>
                    {b.cols.map((c) => (
                      <th key={c} title={columnHint(template.slug, b, c)}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: rows }, (_, r) => (
                    <tr key={r}>
                      {b.cols.map((c, ci) =>
                        ci === 0 && b.firstCol ? (
                          <td className="pre" key={c}>{b.firstCol[r]}</td>
                        ) : b.calc?.[c] ? (
                          <td className="calc" key={c}>calculated</td>
                        ) : (
                          <td key={c} />
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!b.firstCol && <p className="pm-note">Use Add row in the editor to add more rows.</p>}
            {b.note && <p className="pm-note">{b.note}</p>}
            {b.sum && <p className="pm-note">The file adds a total row.</p>}
          </section>
        );
      })}
    </article>
  );
}

function FieldRow({ label }: { label: string }) {
  return (
    <>
      <div>{label}</div>
      <div />
    </>
  );
}
