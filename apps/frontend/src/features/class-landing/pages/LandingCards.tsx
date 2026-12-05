import type { ReactNode } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { LessonToStart, LessonWaiting } from "../lib/weeks";

const CARD = "flex items-center gap-4 border border-border bg-card px-4 py-3";

function CardText({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 flex-col gap-0.5">{children}</div>;
}

/** The lesson that has had something waiting longest, with the button that reviews it. */
export function WaitingCard({ waiting }: { waiting: LessonWaiting }) {
  return (
    <section className={CARD}>
      <CardText>
        <span className="text-sm font-semibold text-foreground">{waiting.title}</span>
        <span className="text-xs text-muted-foreground">Waiting since {waiting.since}</span>
      </CardText>
      <Link className={buttonVariants({ size: "sm" })} href={`/app/lessons/${waiting.id}`}>
        {waiting.action}
      </Link>
    </section>
  );
}

/** The first lesson with no plan, offered as where to start. */
export function StartCard({ lesson }: { lesson: LessonToStart }) {
  return (
    <section className={CARD}>
      <CardText>
        <span className="text-xs text-muted-foreground">Start with · Wk {lesson.weekNumber}</span>
        <span className="text-sm font-semibold text-foreground">{lesson.title}</span>
      </CardText>
      <Link className={buttonVariants({ size: "sm" })} href={`/app/lessons/${lesson.id}`}>
        Start planning
      </Link>
    </section>
  );
}
