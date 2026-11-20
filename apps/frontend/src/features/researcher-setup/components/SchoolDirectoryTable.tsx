import { Link } from "@/shared/router";
import { useMemo } from "react";

import { LINK } from "@/shared/components/ui/link-style";

import type { ResearchSchool } from "../types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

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
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>School</TableHead>
            <TableHead>Term · Year</TableHead>
            <TableHead>Classes</TableHead>
            <TableHead>Workspaces</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((school) => (
            <TableRow key={school.id} className={school.id === highlightId ? "animate-highlight" : undefined}>
              <TableHead scope="row" className="align-top font-medium whitespace-normal text-(--ink)">
                <Link href={`/admin/schools/${school.id}/details`} className={LINK}>
                  {school.name}
                </Link>
                <span className="ml-2 font-normal text-(--ink-2)">{school.school_code}</span>
              </TableHead>
              <TableCell className="text-(--ink-2)">
                {school.current_term ?? "—"} · {school.default_academic_year ?? "—"}
              </TableCell>
              <TableCell className="text-(--ink-2)">{school.class_count}</TableCell>
              <TableCell className="text-(--ink-2)">{school.workspace_count}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
