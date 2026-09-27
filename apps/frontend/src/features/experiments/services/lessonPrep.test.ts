import { describe, expect, it } from "vitest";

import type { ExperimentReadiness, ExperimentSummary } from "../lib/experiments";
import { buildLessonPrepSteps } from "./lessonPrep";

const lesson = (readiness: Partial<ExperimentReadiness>): ExperimentSummary =>
  ({
    experiment_id: "EXP-1",
    plan_version_id: "LPV-1",
    baseline_approved_by: "Teacher One",
    h1_summary: { execution_count: 0 },
    readiness: {
      lesson_approved: true,
      baseline_selected: true,
      h1_ready: false,
      base_pack_ready: false,
      learner_evidence_ready: false,
      h2_ready: false,
      ...readiness,
    },
  }) as unknown as ExperimentSummary;

const statusOf = (steps: ReturnType<typeof buildLessonPrepSteps>, title: string) =>
  steps.find((step) => step.title === title);

describe("buildLessonPrepSteps", () => {
  it("asks for the lesson note once the plan is accepted, before the class revision note", () => {
    const steps = buildLessonPrepSteps(lesson({}));

    expect(steps.map((step) => step.title).slice(2, 5)).toEqual([
      "Create the lesson note",
      "Review & accept the lesson note",
      "Create the class revision note",
    ]);
    expect(statusOf(steps, "Create the lesson note")?.status).toBe("current");
    expect(statusOf(steps, "Create the class revision note")?.status).toBe("upcoming");
  });

  it("sends the teacher to review a created note, and holds the class note until it is accepted", () => {
    const steps = buildLessonPrepSteps(lesson({ lesson_note_artefact_id: "AT-note" }));

    expect(statusOf(steps, "Review & accept the lesson note")).toMatchObject({
      status: "current",
      href: "/research/teacher/content/AT-note",
    });
    expect(statusOf(steps, "Create the class revision note")?.status).toBe("upcoming");
  });

  it("opens the class revision note once the lesson note is accepted", () => {
    const steps = buildLessonPrepSteps(
      lesson({ lesson_note_artefact_id: "AT-note", lesson_note_approved: true }),
    );

    expect(statusOf(steps, "Review & accept the lesson note")?.status).toBe("done");
    expect(statusOf(steps, "Create the class revision note")?.status).toBe("current");
  });
});
