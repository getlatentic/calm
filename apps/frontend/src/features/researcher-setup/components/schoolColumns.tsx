import type { ColumnDef } from "@tanstack/react-table";

import { Badge } from "@/shared/components/ui/badge";
import { LINK } from "@/shared/components/ui/link-style";
import { Link } from "@/shared/router";

import type { ResearchSchool } from "../types";

/** The schools table's columns; the name opens the school, and a personal workspace has no code to show. */
export const SCHOOL_COLUMNS: ColumnDef<ResearchSchool>[] = [
  {
    id: "school",
    header: "Name",
    meta: { cellClassName: "font-medium text-foreground" },
    cell: ({ row: { original: school } }) => (
      <Link href={`/admin/schools/${school.id}/details`} className={LINK}>
        {school.name}
      </Link>
    ),
  },
  {
    id: "code",
    header: "Code",
    meta: { cellClassName: "font-mono text-xs text-muted-foreground" },
    cell: ({ row: { original: school } }) => (school.kind === "school" ? school.school_code : "—"),
  },
  {
    id: "kind",
    header: "Type",
    cell: ({ row: { original: school } }) => (
      <Badge variant={school.kind === "school" ? "secondary" : "outline"}>
        {school.kind === "school" ? "School" : "Personal workspace"}
      </Badge>
    ),
  },
  {
    id: "term",
    header: "Term · Year",
    meta: { cellClassName: "text-muted-foreground" },
    cell: ({ row: { original: school } }) =>
      [school.current_term, school.default_academic_year].filter(Boolean).join(" · ") || "—",
  },
  { id: "classes", header: "Classes", meta: { cellClassName: "text-muted-foreground" }, cell: ({ row }) => row.original.class_count },
  {
    id: "class-subjects",
    header: "Class subjects",
    meta: { cellClassName: "text-muted-foreground" },
    cell: ({ row }) => row.original.workspace_count,
  },
];
