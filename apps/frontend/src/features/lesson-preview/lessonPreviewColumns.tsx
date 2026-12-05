import type { ColumnDef } from "@tanstack/react-table";

import { ReviewBasePackButton } from "@/features/pack-review/components/ReviewBasePackButton";
import { Badge } from "@/shared/components/ui/badge";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { LessonPreview } from "./api";

function LessonName({ lesson }: { lesson: LessonPreview }) {
  const name = lesson.subtopic ?? lesson.session_id;
  const topic = lesson.topic ?? "Lesson";
  return (
    <>
      <div className="font-medium text-foreground">{name}</div>
      <div className="text-xs text-muted-foreground">{topic}</div>
    </>
  );
}

function StatusBadge({ status }: { status: LessonPreview["status"] }) {
  const variant = status === "approved" ? "success" : "outline";
  return <Badge variant={variant}>{status}</Badge>;
}

/** The lesson previews table's columns; each row opens the pack, its review and its assessment. */
export const LESSON_PREVIEW_COLUMNS: ColumnDef<LessonPreview>[] = [
  {
    id: "lesson",
    header: "Lesson",
    cell: ({ row: { original: lesson } }) => <LessonName lesson={lesson} />,
  },
  {
    id: "when",
    header: "Week · Day",
    meta: { cellClassName: "whitespace-nowrap text-muted-foreground" },
    cell: ({ row: { original: lesson } }) => `Week ${lesson.week ?? "?"} · Day ${lesson.day_index ?? "?"}`,
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row: { original: lesson } }) => <StatusBadge status={lesson.status} />,
  },
  {
    id: "actions",
    meta: { className: "text-right" },
    cell: ({ row: { original: lesson } }) => (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link
          className={buttonVariants({ variant: "outline", size: "sm" })}
          href={`/app/lesson-preview/${lesson.artefact_id}`}
        >
          Preview
        </Link>
        <ReviewBasePackButton planVersionId={lesson.version_id} />
        <Link
          className={buttonVariants({ variant: "ghost", size: "sm" })}
          href={`/app/diagnostics/${lesson.version_id}`}
        >
          Review assessment
        </Link>
      </div>
    ),
  },
];
