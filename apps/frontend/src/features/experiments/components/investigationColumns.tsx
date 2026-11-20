import type { ColumnDef } from "@tanstack/react-table";

import { LINK } from "@/shared/components/ui/link-style";
import { Link } from "@/shared/router";

import type { InvestigationSummary } from "../lib/experiments";

/** The Studies table's columns; the title opens the study. */
export const INVESTIGATION_COLUMNS: ColumnDef<InvestigationSummary>[] = [
  {
    id: "study",
    header: "Study",
    meta: { cellClassName: "font-medium whitespace-normal text-foreground" },
    cell: ({ row: { original: study } }) => (
      <>
        <Link href={`/research/investigations/${study.investigation_id}`} className={LINK}>
          {study.title}
        </Link>
        <p className="font-mono text-xs font-normal text-muted-foreground">{study.investigation_code}</p>
      </>
    ),
  },
  { id: "experiments", header: "Experiments", cell: ({ row }) => row.original.experiment_count },
  {
    id: "status",
    header: "Status",
    meta: { cellClassName: "capitalize text-muted-foreground" },
    cell: ({ row }) => row.original.status,
  },
];
