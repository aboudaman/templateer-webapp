"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { TemplateMeta } from "@/lib/templateMeta";
import { termRegex } from "@/lib/resume/keywordMap";

const Terms = createContext<RegExp | null>(null);

/** Marks job-description terms inside a piece of text. */
function H({ children }: { children: string }): ReactNode {
  const shared = useContext(Terms);
  if (!shared || !children) return children;
  // A private copy: matching moves lastIndex, and the shared one must not be changed.
  const re = new RegExp(shared.source, shared.flags.includes("g") ? shared.flags : shared.flags + "g");
  const out: ReactNode[] = [];
  let last = 0;
  for (let m = re.exec(children); m; m = re.exec(children)) {
    if (m.index > last) out.push(children.slice(last, m.index));
    out.push(<mark key={m.index} className="doc-term">{m[0]}</mark>);
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < children.length) out.push(children.slice(last));
  return out;
}

type Json = unknown;
const obj = (v: Json): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: Json): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const list = (v: Json): unknown[] => (Array.isArray(v) ? v : []);
const strings = (v: Json): string[] => list(v).map(str).filter(Boolean);

function humanize(key: string): string {
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function ResumePreview({ data }: { data: Record<string, unknown> }) {
  const c = obj(data.contact);
  const contactLine = [c.email, c.phone, c.location, c.linkedin, c.website].map(str).filter(Boolean);
  const jobs = list(data.experience).map(obj).filter((j) => str(j.title) || str(j.company));
  const schools = list(data.education).map(obj).filter((e) => str(e.degree) || str(e.school));
  const skills = strings(data.skills);
  const certs = strings(data.certifications);
  return (
    <>
      <h1 className="doc-name">{str(c.fullName) || "Your name"}</h1>
      {contactLine.length > 0 && <p className="doc-contact">{contactLine.join("  |  ")}</p>}
      {str(data.summary) && (
        <section>
          <h2>Summary</h2>
          <p><H>{str(data.summary)}</H></p>
        </section>
      )}
      {jobs.length > 0 && (
        <section>
          <h2>Experience</h2>
          {jobs.map((j, i) => (
            <div className="doc-job" key={i}>
              <div className="doc-row">
                <strong><H>{str(j.title)}</H>{str(j.title) && str(j.company) ? ", " : ""}{str(j.company)}</strong>
                <span>{[str(j.startDate), str(j.endDate)].filter(Boolean).join(" to ")}</span>
              </div>
              {str(j.location) && <div className="doc-sub">{str(j.location)}</div>}
              {strings(j.bullets).length > 0 && (
                <ul>
                  {strings(j.bullets).map((b, k) => (
                    <li key={k}><H>{b}</H></li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}
      {schools.length > 0 && (
        <section>
          <h2>Education</h2>
          {schools.map((e, i) => (
            <div className="doc-row" key={i}>
              <span>{[str(e.degree), str(e.school)].filter(Boolean).join(", ")}</span>
              <span>{str(e.graduationDate)}</span>
            </div>
          ))}
        </section>
      )}
      {skills.length > 0 && (
        <section>
          <h2>Skills</h2>
          <p><H>{skills.join(", ")}</H></p>
        </section>
      )}
      {certs.length > 0 && (
        <section>
          <h2>Certifications</h2>
          <ul>
            {certs.map((x, i) => (
              <li key={i}><H>{x}</H></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function CoverLetterPreview({ data }: { data: Record<string, unknown> }) {
  const c = obj(data.contact);
  const contactLine = [c.email, c.phone, c.location].map(str).filter(Boolean);
  const paragraphs = strings(data.bodyParagraphs);
  return (
    <>
      <h1 className="doc-name">{str(c.fullName) || "Your name"}</h1>
      {contactLine.length > 0 && <p className="doc-contact">{contactLine.join("  |  ")}</p>}
      <p className="doc-letter-meta">{str(data.date)}</p>
      {(str(data.recipientName) || str(data.companyName)) && (
        <p className="doc-letter-meta">
          {str(data.recipientName)}
          {str(data.recipientName) && str(data.companyName) && <br />}
          {str(data.companyName)}
        </p>
      )}
      {str(data.jobTitle) && (
        <p>
          <strong>Re: {str(data.jobTitle)}</strong>
        </p>
      )}
      {paragraphs.length > 0 && <p>{str(data.recipientName) ? `Dear ${str(data.recipientName)},` : "Dear Hiring Manager,"}</p>}
      {paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {str(data.signOff) && (
        <p>
          {str(data.signOff)}
          <br />
          {str(c.fullName)}
        </p>
      )}
    </>
  );
}

function Value({ name, value, level }: { name: string; value: Json; level: number }) {
  const Heading = level === 0 ? "h2" : "h3";
  if (Array.isArray(value)) {
    const items = value.filter((x) => (typeof x === "object" && x !== null ? Object.values(x as object).some((y) => str(y) || (Array.isArray(y) && y.length)) : str(x)));
    if (items.length === 0) return null;
    if (typeof items[0] === "object") {
      const cols = Object.keys(items[0] as object);
      return (
        <section>
          <Heading>{humanize(name)}</Heading>
          <div className="doc-table-scroll">
            <table className="doc-table">
              <thead>
                <tr>
                  {cols.map((k) => (
                    <th key={k}>{humanize(k)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((row, r) => (
                  <tr key={r}>
                    {cols.map((k) => {
                      const v = obj(row)[k];
                      return <td key={k}>{Array.isArray(v) ? strings(v).join(", ") : typeof v === "object" && v !== null ? Object.entries(v).map(([a, b]) => `${a}: ${str(b)}`).join(", ") : str(v)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      );
    }
    return (
      <section>
        <Heading>{humanize(name)}</Heading>
        <ul>
          {items.map((x, i) => (
            <li key={i}>{str(x)}</li>
          ))}
        </ul>
      </section>
    );
  }
  if (value && typeof value === "object") {
    const inner = Object.entries(value as object).filter(([, v]) => (typeof v === "object" && v !== null ? true : str(v)));
    if (inner.length === 0) return null;
    return (
      <section>
        <Heading>{humanize(name)}</Heading>
        {inner.map(([k, v]) => (
          <Value key={k} name={k} value={v} level={level + 1} />
        ))}
      </section>
    );
  }
  if (!str(value)) return null;
  return (
    <section>
      <Heading>{humanize(name)}</Heading>
      <p>{str(value)}</p>
    </section>
  );
}

/** The document as it will read, built from the form data. It follows every edit. */
export default function DocumentPreview({ template, data, highlight }: { template: TemplateMeta; data: Record<string, unknown>; highlight?: string[] }) {
  const body = template.id.startsWith("resume-") ? (
    <ResumePreview data={data} />
  ) : template.id === "cover-letter" ? (
    <CoverLetterPreview data={data} />
  ) : (
    <>
      <h1 className="doc-name">{template.name}</h1>
      {Object.entries(data)
        .filter(([k]) => k !== "design")
        .map(([k, v]) => (
          <Value key={k} name={k} value={v} level={0} />
        ))}
    </>
  );
  const re = highlight && highlight.length ? termRegex(highlight) : null;
  return (
    <>
      {re && (
        <p className="doc-legend">
          <mark className="doc-term">Highlighted</mark> terms are the ones from the job description that your document already uses.
        </p>
      )}
      <Terms.Provider value={re}>
        <article className="doc-paper" aria-label={`Preview of your ${template.name}`}>
          {body}
        </article>
      </Terms.Provider>
    </>
  );
}

function Lines({ widths }: { widths: number[] }) {
  return (
    <>
      {widths.map((w, i) => (
        <span className="doc-line" style={{ width: `${w}%` }} key={i} />
      ))}
    </>
  );
}

function BlankResume() {
  return (
    <>
      <h1 className="doc-name"><span className="doc-line doc-line-name" /></h1>
      <p className="doc-contact"><span className="doc-line" style={{ width: "62%" }} /></p>
      <section>
        <h2>Summary</h2>
        <Lines widths={[100, 96, 70]} />
      </section>
      <section>
        <h2>Experience</h2>
        {[0, 1].map((j) => (
          <div className="doc-job" key={j}>
            <div className="doc-row">
              <span className="doc-line" style={{ width: "46%" }} />
              <span className="doc-line" style={{ width: "16%" }} />
            </div>
            <ul className="doc-blank-list">
              {[92, 84, 88].map((w, i) => (
                <li key={i}><span className="doc-line" style={{ width: `${w}%` }} /></li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      <section>
        <h2>Education</h2>
        <div className="doc-row">
          <span className="doc-line" style={{ width: "50%" }} />
          <span className="doc-line" style={{ width: "12%" }} />
        </div>
      </section>
      <section>
        <h2>Skills</h2>
        <Lines widths={[90]} />
      </section>
    </>
  );
}

function BlankCoverLetter() {
  return (
    <>
      <h1 className="doc-name"><span className="doc-line doc-line-name" /></h1>
      <p className="doc-contact"><span className="doc-line" style={{ width: "58%" }} /></p>
      <p className="doc-letter-meta"><Lines widths={[18]} /></p>
      <p className="doc-letter-meta"><Lines widths={[28, 34]} /></p>
      <p><Lines widths={[40]} /></p>
      <p><Lines widths={[22]} /></p>
      {[0, 1, 2].map((p) => (
        <p key={p}>
          <Lines widths={[100, 97, 99, 64]} />
        </p>
      ))}
      <p><Lines widths={[16, 24]} /></p>
    </>
  );
}

/** True when a blank preview can be drawn the way the real document looks. */
export function hasBlankDocument(template: TemplateMeta): boolean {
  return template.id.startsWith("resume-") || template.id === "cover-letter";
}

/** An empty resume or cover letter: the real layout with grey placeholder lines instead of text. */
export function BlankDocument({ template }: { template: TemplateMeta }) {
  return (
    <article className="doc-paper doc-blank" aria-label={`Blank ${template.name}`}>
      {template.id === "cover-letter" ? <BlankCoverLetter /> : <BlankResume />}
    </article>
  );
}
