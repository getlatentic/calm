import type { ColumnDef } from "@tanstack/react-table";

import { LINK } from "@/shared/components/ui/link-style";
import { Link } from "@/shared/router";

import type { ResearchSchool } from "../types";

const addedOn = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

/** The schools table's columns: the name opens the school; the rest is on the school's own page. */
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
    id: "added",
    header: "Added",
    meta: { className: "w-40", cellClassName: "text-muted-foreground" },
    cell: ({ row }) => addedOn(row.original.created_at),
  },
];
