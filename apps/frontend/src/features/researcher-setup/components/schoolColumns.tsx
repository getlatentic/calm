import type { ColumnDef } from "@tanstack/react-table";

import { LINK } from "@/shared/components/ui/link-style";
import { Link } from "@/shared/router";

import type { ResearchSchool } from "../types";

/** The schools table's columns; the name opens the school. */
export const SCHOOL_COLUMNS: ColumnDef<ResearchSchool>[] = [
  {
    id: "school",
    header: "School",
    meta: { cellClassName: "font-medium text-foreground" },
    cell: ({ row: { original: school } }) => (
      <>
        <Link href={`/admin/schools/${school.id}/details`} className={LINK}>
          {school.name}
        </Link>
        <span className="ml-2 font-normal text-muted-foreground">{school.school_code}</span>
      </>
    ),
  },
  {
    id: "term",
    header: "Term · Year",
    meta: { cellClassName: "text-muted-foreground" },
    cell: ({ row: { original: school } }) => `${school.current_term ?? "—"} · ${school.default_academic_year ?? "—"}`,
  },
  { id: "classes", header: "Classes", meta: { cellClassName: "text-muted-foreground" }, cell: ({ row }) => row.original.class_count },
  {
    id: "workspaces",
    header: "Workspaces",
    meta: { cellClassName: "text-muted-foreground" },
    cell: ({ row }) => row.original.workspace_count,
  },
];
