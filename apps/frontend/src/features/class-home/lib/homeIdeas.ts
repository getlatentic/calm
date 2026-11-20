import type { WeekRow } from "@/features/class-landing/lib/weeks";
import { makePlanPath } from "@/features/lesson-plan/lib/planPaths";

/** One thing the teacher can make now, written as the sentence they would say. */
export type Idea = {
  key: string;
  title: string;
  detail: string;
  href: string;
  /** What it makes: "plan", or a material type. */
  making: string;
  /** The idea is about this week's teaching. */
  thisWeek: boolean;
};

export type MaterialType = { type: string; label: string };

export type IdeaInputs = {
  weeks: WeekRow[];
  /** The lessons whose plan is approved: materials are made from an approved plan. */
  approved: Set<string>;
  /** The lessons with a plan drafted and waiting for the teacher: that is a review, not an idea. */
  drafted: Set<string>;
  /** Per lesson, the material types made already. */
  made: Map<string, Set<string>>;
  /** The class's material types, made from a plan, in the order the class shows them. */
  materials: MaterialType[];
};

const LIMIT = 4;
export const lessonPath = (lessonId: string) => `/app/lessons/${lessonId}`;
/** Opens the make-plan page with the agent already writing. */
export const startPlanPath = (lessonId: string) => `${makePlanPath(lessonId)}?start=agent`;

const lower = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

/** The week the teacher is in: the current one, or the first with a lesson still to plan. */
export function weekNow(
  weeks: WeekRow[],
  inputs: Pick<IdeaInputs, "approved" | "drafted">,
): WeekRow | undefined {
  return (
    weeks.find((week) => week.current) ??
    weeks.find((week) =>
      week.lessons.some((lesson) => !inputs.approved.has(lesson.id) && !inputs.drafted.has(lesson.id)),
    )
  );
}

const toPlan = (week: WeekRow, inputs: Pick<IdeaInputs, "approved" | "drafted">) =>
  week.lessons.filter((lesson) => !inputs.approved.has(lesson.id) && !inputs.drafted.has(lesson.id));

/**
 * What a teacher can make now, at most four, this week first: plan this week's next lesson; make
 * a material missing from a lesson this week whose plan is approved; plan its other lessons; plan
 * next week's first. Each is real for this class: its scheme, its plugins, what exists.
 */
export function homeIdeas(inputs: IdeaInputs): Idea[] {
  const weeks = [...inputs.weeks].sort((a, b) => a.number - b.number);
  const now = weekNow(weeks, inputs);
  if (!now) return [];
  const isCurrent = now.current;
  const ideas: Idea[] = [];
  const unplanned = toPlan(now, inputs);

  if (unplanned[0]) {
    ideas.push({
      key: `plan-${unplanned[0].id}`,
      title: isCurrent ? "Plan this week's lesson" : "Plan your next lesson",
      detail: unplanned[0].title,
      href: startPlanPath(unplanned[0].id),
      making: "plan",
      thisWeek: isCurrent,
    });
  }
  for (const lesson of now.lessons.filter((l) => inputs.approved.has(l.id))) {
    const made = inputs.made.get(lesson.id) ?? new Set<string>();
    for (const material of inputs.materials.filter((m) => !made.has(m.type))) {
      ideas.push({
        key: `${material.type}-${lesson.id}`,
        title: `Make the ${lower(material.label)}`,
        detail: lesson.title,
        href: lessonPath(lesson.id),
        making: material.type,
        thisWeek: isCurrent,
      });
    }
  }
  for (const lesson of unplanned.slice(1)) {
    ideas.push({
      key: `plan-${lesson.id}`,
      title: `Plan ${lesson.title}`,
      detail: `Week ${now.number}`,
      href: startPlanPath(lesson.id),
      making: "plan",
      thisWeek: isCurrent,
    });
  }
  const after = weeks.find((week) => week.number > now.number && toPlan(week, inputs).length > 0);
  const nextLesson = after ? toPlan(after, inputs)[0] : undefined;
  if (after && nextLesson) {
    ideas.push({
      key: `plan-${nextLesson.id}`,
      title: isCurrent && after.number === now.number + 1 ? "Plan next week's lesson" : `Plan week ${after.number}`,
      detail: nextLesson.title,
      href: startPlanPath(nextLesson.id),
      making: "plan",
      thisWeek: false,
    });
  }
  return ideas.slice(0, LIMIT);
}
