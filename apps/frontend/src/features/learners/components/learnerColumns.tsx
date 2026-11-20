import type { ColumnDef } from "@tanstack/react-table";
import { ChevronRightIcon } from "lucide-react";

import { Link } from "@/shared/router";

import { BAND_LABEL } from "../lib/bands";
import type { ClassLearner } from "../types";

const lastTestScore = (test: NonNullable<ClassLearner["last_test"]>): string =>
  test.correct === null ? "Taken" : `${test.correct} of ${test.out_of}`;

/** Where a learner's notes stand: some to review, all approved, or none made yet. */
function Notes({ learner }: { learner: ClassLearner }) {
  if (learner.notes_to_review > 0) {
    return (
      <span className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-primary" />
        {learner.notes_to_review} to review
      </span>
    );
  }
  return <span>{learner.notes_approved > 0 ? "All approved" : "No notes yet"}</span>;
}

/** A class's columns. The name's link covers its row, so the row is the way into the learner. */
export const LEARNER_COLUMNS: ColumnDef<ClassLearner>[] = [
  {
    id: "name",
    header: "Name",
    meta: { cellClassName: "font-medium text-foreground" },
    cell: ({ row }) => (
      <Link href={`/app/learners/${row.original.student_id}`} className="after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-primary">
        {row.original.full_name}
      </Link>
    ),
  },
  {
    id: "band",
    header: "Band",
    meta: { cellClassName: "whitespace-nowrap text-muted-foreground" },
    cell: ({ row }) => (row.original.last_test ? BAND_LABEL[row.original.last_test.band] : "Not answered"),
  },
  {
    id: "last-test",
    header: "Last test",
    meta: { cellClassName: "whitespace-nowrap text-muted-foreground" },
    cell: ({ row }) => (row.original.last_test ? lastTestScore(row.original.last_test) : "—"),
  },
  { id: "notes", header: "Notes", meta: { cellClassName: "whitespace-nowrap text-muted-foreground" }, cell: ({ row }) => <Notes learner={row.original} /> },
  { id: "open", meta: { className: "w-10" }, cell: () => <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" /> },
];
