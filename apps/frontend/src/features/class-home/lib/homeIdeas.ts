import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { lessonChatPath } from "@/features/agent-chat/lib/chatPaths";

/** One thing the teacher can make now: the lesson it is for, what it makes, and the sentence she would say. */
export type Idea = {
  /** What it makes, as an action. */
  detail: string;
  href: string;
  key: string;
  /** The lesson it is for. */
  lessonId: string;
  /** What it makes: "plan", or a material type. */
  making: string;
  /** Her words in the lesson's chat, when she picks it. */
  said: string;
  /** The idea is about this week's teaching. */
  thisWeek: boolean;
  /** The week and the lesson, as the scheme of work names them. */
  title: string;
};

export type MaterialType = { label: string; type: string };

export type IdeaInputs = {
  /** The lessons whose plan is approved: materials are made from an approved plan. */
  approved: Set<string>;
  /** The lessons with a plan drafted and waiting for the teacher: that is a review, not an idea. */
  drafted: Set<string>;
  /** Per lesson, the material types made already. */
  made: Map<string, Set<string>>;
  /** The class's material types, made from a plan, in the order the class shows them. */
  materials: MaterialType[];
  /** The week the ideas are for: the one the teacher chose, else the week they are in. */
  week?: null | WeekRow;
  weeks: WeekRow[];
};

const LIMIT = 4;

const lower = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

/** The week the teacher is in: the current one, or the first with a lesson still to plan. */
export function weekNow(weeks: WeekRow[], inputs: Pick<IdeaInputs, "approved" | "drafted">): undefined | WeekRow {
  return (
    weeks.find((week) => week.current) ??
    weeks.find((week) =>
      week.lessons.some((lesson) => !inputs.approved.has(lesson.id) && !inputs.drafted.has(lesson.id)),
    )
  );
}

const toPlan = (week: WeekRow, inputs: Pick<IdeaInputs, "approved" | "drafted">) =>
  week.lessons.filter((lesson) => !inputs.approved.has(lesson.id) && !inputs.drafted.has(lesson.id));

type LessonRef = { id: string; title: string };

const planIdea = (lesson: LessonRef, week: number, thisWeek: boolean): Idea => ({
  key: `plan-${lesson.id}`,
  title: `Week ${week} · ${lesson.title}`,
  detail: "Write the lesson plan",
  said: `Write the lesson plan for ${lesson.title}`,
  href: lessonChatPath(lesson.id),
  making: "plan",
  lessonId: lesson.id,
  thisWeek,
});

/** The materials a lesson with an approved plan has not had made yet. */
function missingMaterialIdeas(lesson: LessonRef, week: WeekRow, inputs: IdeaInputs): Idea[] {
  const made = inputs.made.get(lesson.id) ?? new Set<string>();
  return inputs.materials
    .filter((material) => !made.has(material.type))
    .map((material) => ({
      key: `${material.type}-${lesson.id}`,
      title: `Week ${week.number} · ${lesson.title}`,
      detail: `Make the ${lower(material.label)}`,
      said: `Make the ${lower(material.label)} for ${lesson.title}`,
      href: lessonChatPath(lesson.id, material.type),
      making: material.type,
      lessonId: lesson.id,
      thisWeek: week.current,
    }));
}

/** Planning the first lesson of the next week that has one to plan. */
function nextWeekIdeas(weeks: WeekRow[], now: WeekRow, inputs: IdeaInputs): Idea[] {
  const after = weeks.find((week) => week.number > now.number && toPlan(week, inputs).length > 0);
  if (!after) {
    return [];
  }
  return toPlan(after, inputs)
    .slice(0, 1)
    .map((lesson) => planIdea(lesson, after.number, after.current));
}

/**
 * What a teacher can make now, at most four, for the week Home is about: plan its next lesson;
 * make a material missing from one of its lessons whose plan is approved; plan its other lessons;
 * plan the next week's first. Each is real for this class: its scheme, its plugins, what exists.
 */
export function homeIdeas(inputs: IdeaInputs): Idea[] {
  const weeks = [...inputs.weeks].sort((a, b) => a.number - b.number);
  const now = inputs.week ?? weekNow(weeks, inputs);
  if (!now) {
    return [];
  }
  const unplanned = toPlan(now, inputs);
  const planNow = (lesson: LessonRef) => planIdea(lesson, now.number, now.current);
  const ideas = [
    ...unplanned.slice(0, 1).map(planNow),
    ...now.lessons
      .filter((lesson) => inputs.approved.has(lesson.id))
      .flatMap((lesson) => missingMaterialIdeas(lesson, now, inputs)),
    ...unplanned.slice(1).map(planNow),
    ...nextWeekIdeas(weeks, now, inputs),
  ];
  return ideas.slice(0, LIMIT);
}
