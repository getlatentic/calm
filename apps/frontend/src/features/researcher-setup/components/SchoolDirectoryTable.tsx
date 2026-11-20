import { Link } from "@/shared/router";
import { useMemo } from "react";

import { LINK, ROW_HEAD, TABLE, TD, TH } from "@/shared/components/ui/table";

import type { ResearchSchool } from "../types";

type SchoolDirectoryTableProps = {
  schools: ResearchSchool[];
  /** Id of a just-created school (from `?created=`) to highlight + float to the top. */
  highlightId?: string | null;
};

/** Sort newest-first when `created_at` is present, otherwise keep API order. A just-
 *  created school is forced to the top so the highlight is always visible. */
function sortSchools(schools: ResearchSchool[], highlightId?: string | null): ResearchSchool[] {
  return [...schools].sort((a, b) => {
    if (highlightId) {
      if (a.id === highlightId) return -1;
      if (b.id === highlightId) return 1;
    }
    if (a.created_at && b.created_at) return b.created_at.localeCompare(a.created_at);
    return 0;
  });
}

/** The schools as a table: name and code, term and year, counts; the name opens the school. */
export function SchoolDirectoryTable({ schools, highlightId }: SchoolDirectoryTableProps) {
  const rows = useMemo(() => sortSchools(schools, highlightId), [schools, highlightId]);

  return (
    <div className="overflow-x-auto">
      <table className={TABLE}>
        <thead>
          <tr>
            <th className={TH}>School</th>
            <th className={TH}>Term · Year</th>
            <th className={TH}>Classes</th>
            <th className={TH}>Workspaces</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((school) => (
            <tr key={school.id} className={school.id === highlightId ? "animate-highlight" : undefined}>
              <th scope="row" className={ROW_HEAD}>
                <Link href={`/admin/schools/${school.id}/details`} className={LINK}>
                  {school.name}
                </Link>
                <span className="ml-2 font-normal text-(--ink-2)">{school.school_code}</span>
              </th>
              <td className={`${TD} text-(--ink-2)`}>
                {school.current_term ?? "—"} · {school.default_academic_year ?? "—"}
              </td>
              <td className={`${TD} text-(--ink-2)`}>{school.class_count}</td>
              <td className={`${TD} text-(--ink-2)`}>{school.workspace_count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
