"use client";

import { Plus, Trash2 } from "lucide-react";

type Data = Record<string, unknown>;
type Task = { task: string; assignments: Record<string, string> };

const LETTERS = [
  { value: "R", label: "R  Responsible" },
  { value: "A", label: "A  Accountable" },
  { value: "C", label: "C  Consulted" },
  { value: "I", label: "I  Informed" },
];

const asStrings = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : "")) : []);
const asTasks = (v: unknown): Task[] =>
  Array.isArray(v)
    ? v.map((t) => {
        const o = (t ?? {}) as Record<string, unknown>;
        const a = o.assignments && typeof o.assignments === "object" ? (o.assignments as Record<string, string>) : {};
        return { task: typeof o.task === "string" ? o.task : "", assignments: { ...a } };
      })
    : [];

/**
 * The RACI form: roles across the top, tasks down the side, one R, A, C or I per cell.
 * Roles and tasks can always be added or removed, and renaming a role keeps its letters.
 */
export default function RaciForm({ value, onChange }: { value: Data; onChange: (next: Data) => void }) {
  const roles = asStrings(value.roles);
  const tasks = asTasks(value.tasks);
  const duplicate = roles.some((r, i) => roles.indexOf(r) !== i);

  const set = (patch: Data) => onChange({ ...value, ...patch });

  function renameRole(i: number, name: string) {
    const old = roles[i];
    const nextRoles = roles.map((r, k) => (k === i ? name : r));
    const unique = !roles.some((r, k) => k !== i && r === name);
    const nextTasks = tasks.map((t) => {
      if (!unique || old === name || !(old in t.assignments)) return t;
      const { [old]: letter, ...rest } = t.assignments;
      return { ...t, assignments: { ...rest, [name]: letter } };
    });
    set({ roles: nextRoles, tasks: nextTasks });
  }

  function addRole() {
    let n = roles.length + 1;
    while (roles.includes(`Role ${n}`)) n++;
    set({ roles: [...roles, `Role ${n}`] });
  }

  function removeRole(i: number) {
    const name = roles[i];
    const nextTasks = tasks.map((t) => {
      const rest = { ...t.assignments };
      if (roles.filter((r) => r === name).length === 1) delete rest[name];
      return { ...t, assignments: rest };
    });
    set({ roles: roles.filter((_, k) => k !== i), tasks: nextTasks });
  }

  const setTask = (i: number, next: Task) => set({ tasks: tasks.map((t, k) => (k === i ? next : t)) });

  return (
    <div className="form-sections">
      <section className="form-section">
        <h2 className="form-section-title">Project name</h2>
        <input type="text" value={typeof value.projectName === "string" ? value.projectName : ""} aria-label="Project name" onChange={(e) => set({ projectName: e.target.value })} />
      </section>

      <section className="form-section">
        <div className="array-header">
          <h2 className="form-section-title">Roles</h2>
          <button type="button" className="ghost-button" onClick={addRole}>
            <Plus size={14} /> Add role
          </button>
        </div>
        {roles.length === 0 && <p className="field-hint">No roles yet. Use Add role to create the columns of the matrix.</p>}
        <div className="raci-roles">
          {roles.map((r, i) => (
            <div className="raci-role" key={i}>
              <input type="text" value={r} aria-label={`Role ${i + 1}`} onChange={(e) => renameRole(i, e.target.value)} />
              <button type="button" className="ghost-button danger" onClick={() => removeRole(i)} aria-label={`Remove role ${r || i + 1}`}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        {duplicate && <p className="field-hint">Give each role a different name so their letters stay separate.</p>}
      </section>

      <section className="form-section">
        <div className="array-header">
          <h2 className="form-section-title">Tasks</h2>
          <button type="button" className="ghost-button" onClick={() => set({ tasks: [...tasks, { task: "", assignments: {} }] })}>
            <Plus size={14} /> Add task
          </button>
        </div>
        {tasks.length === 0 && <p className="field-hint">No tasks yet. Use Add task to add the first row.</p>}
        {tasks.length > 0 && (
          <div className="pm-table-scroll">
            <table className="raci-table">
              <thead>
                <tr>
                  <th>Task</th>
                  {roles.map((r, i) => (
                    <th key={i}>{r || `Role ${i + 1}`}</th>
                  ))}
                  <th aria-label="Remove" />
                </tr>
              </thead>
              <tbody>
                {tasks.map((t, ti) => (
                  <tr key={ti}>
                    <td>
                      <input type="text" value={t.task} aria-label={`Task ${ti + 1}`} onChange={(e) => setTask(ti, { ...t, task: e.target.value })} />
                    </td>
                    {roles.map((r, ri) => (
                      <td key={ri}>
                        <select
                          value={t.assignments[r] ?? ""}
                          aria-label={`${t.task || `Task ${ti + 1}`}, ${r || `Role ${ri + 1}`}`}
                          onChange={(e) => setTask(ti, { ...t, assignments: { ...t.assignments, [r]: e.target.value } })}
                        >
                          <option value="">–</option>
                          {LETTERS.map((l) => (
                            <option key={l.value} value={l.value}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                    <td>
                      <button type="button" className="ghost-button danger" aria-label={`Remove task ${ti + 1}`} onClick={() => set({ tasks: tasks.filter((_, k) => k !== ti) })}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="field-hint">R Responsible does the work. A Accountable signs it off (one per task). C Consulted gives input. I Informed is kept up to date.</p>
      </section>
    </div>
  );
}
