"use client";

import { useMemo, useState } from "react";
import { Briefcase, Search, X } from "lucide-react";
import { OTHER_GROUP_ID, ROLE_GROUPS, RoleSelection, totalRoleCount } from "@/lib/resume/categories";

export default function RoleCategoryPicker({
  value,
  onChange,
}: {
  value: RoleSelection | null;
  onChange: (next: RoleSelection | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [otherTitle, setOtherTitle] = useState("");

  const q = query.trim().toLowerCase();
  const groups = useMemo(() => {
    if (!q) return ROLE_GROUPS.map((g) => ({ group: g, roles: g.roles }));
    return ROLE_GROUPS.map((g) => ({
      group: g,
      roles: g.roles.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          g.name.toLowerCase().includes(q) ||
          r.keywords.some((k) => k.toLowerCase().includes(q))
      ),
    })).filter((x) => x.roles.length > 0);
  }, [q]);

  if (value) {
    const groupName = ROLE_GROUPS.find((g) => g.id === value.groupId)?.name;
    return (
      <div className="role-selected">
        <Briefcase size={16} />
        <div className="role-selected-text">
          <strong>{value.title}</strong>
          {groupName && <span>{groupName}</span>}
        </div>
        <button type="button" className="ghost-button" onClick={() => onChange(null)}>
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="role-picker">
      <div className="role-search">
        <Search size={15} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${totalRoleCount()} roles — e.g. nurse, accountant, welder`}
          aria-label="Search job roles"
        />
        {query && (
          <button type="button" className="role-search-clear" onClick={() => setQuery("")} aria-label="Clear search">
            <X size={14} />
          </button>
        )}
      </div>

      <div className="role-list">
        {groups.length === 0 && <p className="field-hint" style={{ padding: "10px 12px" }}>No match. Use “Other role” below.</p>}
        {groups.map(({ group, roles }) => (
          <details key={group.id} open={q ? true : undefined}>
            <summary>
              {group.name}
              <span className="role-count">{roles.length}</span>
            </summary>
            <div className="role-options">
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="chip"
                  onClick={() => onChange({ groupId: group.id, roleId: r.id, title: r.title })}
                >
                  {r.title}
                </button>
              ))}
            </div>
          </details>
        ))}
      </div>

      <div className="role-other">
        <input
          type="text"
          value={otherTitle}
          onChange={(e) => setOtherTitle(e.target.value)}
          placeholder="Other role — type your job title"
          aria-label="Other role title"
        />
        <button
          type="button"
          className="ghost-button"
          disabled={!otherTitle.trim()}
          onClick={() => onChange({ groupId: OTHER_GROUP_ID, roleId: "custom", title: otherTitle.trim() })}
        >
          Use this title
        </button>
      </div>
    </div>
  );
}
