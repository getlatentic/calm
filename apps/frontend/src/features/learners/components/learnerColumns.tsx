import type { ColumnDef } from "@tanstack/react-table";

import { ChevronRightIcon } from "lucide-react";

import { initialsOf } from "@/shared/components/layouts/initials";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Link } from "@/shared/router";

import type { ClassLearner } from "../types";

import { objectiveShort } from "../lib/objectiveText";
import { RecentTrend, ScoreBar, StandingBadge } from "./LearnerScores";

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
  const text = learner.notes_approved > 0 ? "All approved" : "No notes yet";
  return <span>{text}</span>;
}

/** A class's columns. The name's link covers its row, so the row is the way into the learner. */
export const LEARNER_COLUMNS: ColumnDef<ClassLearner>[] = [
  {
    id: "name",
    header: "Learner",
    meta: { cellClassName: "font-medium text-foreground" },
    cell: ({ row }) => (
      <span className="flex items-center gap-3">
        <Avatar aria-hidden="true" size="sm">
          <AvatarFallback>{initialsOf(row.original.full_name)}</AvatarFallback>
        </Avatar>
        <Link
          className="after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-primary"
          href={`/app/learners/${row.original.student_id}`}
        >
          {row.original.full_name}
        </Link>
      </span>
    ),
  },
  {
    id: "standing",
    header: "Standing",
    meta: { cellClassName: "whitespace-nowrap" },
    cell: ({ row }) => <StandingBadge learner={row.original} />,
  },
  {
    id: "weakest",
    header: "Weakest objective",
    meta: { className: "max-md:hidden", cellClassName: "max-w-72 whitespace-normal text-muted-foreground" },
    cell: ({ row }) =>
      row.original.weakest_objective ? (
        <span className="line-clamp-2" title={row.original.weakest_objective}>
          {objectiveShort(row.original.weakest_objective)}
        </span>
      ) : (
        "—"
      ),
  },
  {
    id: "last-test",
    header: "Last test",
    meta: { cellClassName: "whitespace-nowrap" },
    cell: ({ row }) =>
      row.original.last_test ? (
        <ScoreBar score={row.original.last_test} />
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    id: "recent",
    header: "Last 3",
    meta: { className: "max-xl:hidden", cellClassName: "whitespace-nowrap" },
    cell: ({ row }) => <RecentTrend recent={row.original.recent} />,
  },
  {
    id: "notes",
    header: "Notes",
    meta: { className: "max-sm:hidden", cellClassName: "whitespace-nowrap text-muted-foreground" },
    cell: ({ row }) => <Notes learner={row.original} />,
  },
  {
    id: "open",
    meta: { className: "w-10" },
    cell: () => <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />,
  },
];
