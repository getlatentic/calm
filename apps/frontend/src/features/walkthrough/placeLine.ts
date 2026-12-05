import type { ExperimentStoryCurriculum } from "@/features/experiments/lib/experiments";

type Curriculum = ExperimentStoryCurriculum | null | undefined;

/** Where a lesson sits in the scheme of work, as one line: subject, grade, term, week. */
export function placeLine(curriculum: Curriculum): string {
  const parts = [
    curriculum?.subject,
    curriculum?.grade,
    curriculum?.term,
    curriculum?.week == null ? null : `Week ${curriculum.week}`,
  ];
  return parts.filter(Boolean).join(" · ");
}
