import "@/app/pm-templates/pm.css";
import type { TemplateMeta } from "@/lib/templateMeta";

type Json = unknown;

const SKIP = new Set(["design", "logo", "logoBase64"]);

function humanize(key: string): string {
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const isObject = (v: Json): v is Record<string, Json> => typeof v === "object" && v !== null && !Array.isArray(v);

/** One blank section for a field, in the order the document uses. */
function Section({ name, value, level }: { name: string; value: Json; level: number }) {
  const Heading = level === 0 ? "h2" : "h3";
  if (Array.isArray(value)) {
    const first = value[0];
    if (isObject(first)) {
      const cols = Object.keys(first).filter((k) => !SKIP.has(k));
      return (
        <section>
          <Heading>{humanize(name)}</Heading>
          <div className="pm-table-scroll">
            <table className="pm-table">
              <thead>
                <tr>
                  {cols.map((c) => (
                    <th key={c}>{humanize(c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[0, 1, 2].map((r) => (
                  <tr key={r}>
                    {cols.map((c) => (
                      <td key={c} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pm-note">Add more rows when you fill it in.</p>
        </section>
      );
    }
    return (
      <section>
        <Heading>{humanize(name)}</Heading>
        <ul className="pm-checks">
          {[0, 1, 2].map((n) => (
            <li key={n}>&nbsp;</li>
          ))}
        </ul>
      </section>
    );
  }
  if (isObject(value)) {
    const children = Object.entries(value).filter(([k]) => !SKIP.has(k));
    const scalars = children.filter(([, v]) => typeof v !== "object" || v === null);
    const nested = children.filter(([, v]) => typeof v === "object" && v !== null);
    return (
      <section>
        <Heading>{humanize(name)}</Heading>
        {scalars.length > 0 && (
          <div className="pm-fields">
            {scalars.map(([k]) => (
              <FieldRow key={k} label={humanize(k)} />
            ))}
          </div>
        )}
        {nested.map(([k, v]) => (
          <Section key={k} name={k} value={v} level={level + 1} />
        ))}
      </section>
    );
  }
  return (
    <section>
      <Heading>{humanize(name)}</Heading>
      <div className="pm-box" style={{ minHeight: /summary|description|purpose|notes|details|discussion/i.test(name) ? 84 : 32 }} />
    </section>
  );
}

/** A blank outline of a template built from its fields: the sections and tables the finished document will have. */
export default function TemplateOutline({ template }: { template: TemplateMeta }) {
  const entries = Object.entries(template.emptyData).filter(([k]) => !SKIP.has(k));
  const simple = entries.filter(([, v]) => typeof v !== "object" || v === null);
  const rest = entries.filter(([, v]) => typeof v === "object" && v !== null);
  return (
    <article className="pm-paper" aria-label={`Preview of ${template.name}`}>
      <h1 className="pm-doc-title">{template.name}</h1>
      <p className="pm-doc-sub">{template.description}</p>
      {simple.length > 0 && (
        <div className="pm-fields">
          {simple.map(([k]) => (
            <FieldRow key={k} label={humanize(k)} />
          ))}
        </div>
      )}
      {rest.map(([k, v]) => (
        <Section key={k} name={k} value={v} level={0} />
      ))}
      <p className="pm-note">The downloaded {template.fileExtension === "xlsx" ? "Excel" : "Word"} file is laid out and styled for you. This outline shows what goes in it.</p>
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
