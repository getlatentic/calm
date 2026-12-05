import type { ReactNode } from "react";

import type { Stage } from "@/features/student/lib/lessonStages";

import { stageRows, type StageRowView } from "@/features/student/lib/lessonRows";
import { buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Link } from "@/shared/router";

function StageOrder({ children }: { children: ReactNode }) {
  return <ol className="space-y-3">{children}</ol>;
}

function StageRow({ row }: { row: StageRowView }) {
  return (
    <li className="flex gap-3">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${row.ring}`}
      >
        {row.mark}
      </span>
      <div className="flex-1 border-b border-border/60 pb-3 last:border-b-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">{row.title}</p>
          <span className={`text-[11px] font-semibold tracking-wide uppercase ${row.labelClass}`}>{row.label}</span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{row.detail}</p>
        {row.action && (
          <Link className={buttonVariants({ size: "sm", className: "mt-2 inline-block" })} href={row.action.href}>
            {row.action.label}
          </Link>
        )}
      </div>
    </li>
  );
}

/** The lesson's stages in order, each with where it stands and, when it is next, the way to do it. */
export function LessonStages({ stages }: { stages: readonly Stage[] }) {
  const rows = stageRows(stages);
  return (
    <Card size="sm">
      <CardContent>
        <StageOrder>
          {rows.map((row) => (
            <StageRow key={row.title} row={row} />
          ))}
        </StageOrder>
      </CardContent>
    </Card>
  );
}
