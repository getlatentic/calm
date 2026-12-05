import type { SyllabusLesson } from "@/features/student/hooks/useStudentSyllabus";

import type { Stage, StageState } from "./lessonStages";

export type StageRowView = {
  action: Stage["action"];
  detail: string;
  label: string;
  labelClass: string;
  /** The mark in the circle: a tick once done, else the stage's place in the order. */
  mark: string;
  ring: string;
  title: string;
};

const STAGE_STYLE: Record<StageState, { label: string; labelClass: string; ring: string }> = {
  done: { ring: "border-success bg-success/10 text-success", label: "Done", labelClass: "text-success" },
  now: { ring: "border-primary bg-accent text-primary", label: "Now", labelClass: "text-primary" },
  waiting: {
    ring: "border-border bg-card text-muted-foreground",
    label: "Waiting",
    labelClass: "text-muted-foreground",
  },
  locked: {
    ring: "border-border bg-card text-muted-foreground/70",
    label: "Locked",
    labelClass: "text-muted-foreground/70",
  },
};

export function weekLabel(lesson: Pick<SyllabusLesson, "week">): string {
  return `Week ${lesson.week ?? "—"}`;
}

export function stageRows(stages: readonly Stage[]): StageRowView[] {
  return stages.map((stage, index) => ({
    title: stage.title,
    detail: stage.detail,
    mark: stage.state === "done" ? "✓" : String(index + 1),
    action: stage.action,
    ...STAGE_STYLE[stage.state],
  }));
}

const NOW_STEPS = ["Take the test", "Get your revision note", "Practise what you missed"];

export type NowLessonView =
  { cta: string; kind: "note" } | { cta: string; kind: "test"; pills: { current: boolean; label: string }[] };

/** The one lesson to act on: its test to take while the test is open, else its revision note to read. */
export function nowLessonView(lesson: Pick<SyllabusLesson, "status">): NowLessonView {
  if (lesson.status !== "open") {
    return { kind: "note", cta: "Read your note" };
  }
  return {
    kind: "test",
    cta: "Start the test",
    pills: NOW_STEPS.map((step, index) => ({ label: `${index + 1} · ${step}`, current: index === 0 })),
  };
}
