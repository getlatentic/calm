import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { lessonChatPath } from "@/features/agent-chat/lib/chatPaths";

/** What a teacher asks to make: the lesson plan, or a material type from the class's plugins. */
export type Making = { kind: "material"; label: string; type: string } | { kind: "plan" };

export type LessonMatch = { id: string; title: string; weekNumber: number };

/** What the ask resolved to: one lesson, a few to choose from, or nothing in the scheme. */
export type AskResult =
  | { kind: "choose"; lessons: LessonMatch[]; making: Making }
  | { kind: "lesson"; lesson: LessonMatch; making: Making }
  | { kind: "none" };

/** The material a word names. A plan is asked for by "plan"; the rest by their plugin type. */
const MATERIAL_WORDS: { type: string; words: string[] }[] = [
  { words: ["questions"], type: "exam-questions" },
  { words: ["examples", "worked"], type: "worked-examples" },
  { words: ["test", "tests", "quiz", "assessment", "exam"], type: "class-test" },
  { words: ["slide", "slides", "deck", "presentation", "powerpoint"], type: "slide-deck" },
  { words: ["note", "notes"], type: "lesson-note" },
];

const IGNORED = new Set([
  "a",
  "an",
  "the",
  "for",
  "on",
  "of",
  "in",
  "to",
  "and",
  "my",
  "me",
  "make",
  "plan",
  "lesson",
  "lessons",
  "week",
  "wk",
  "this",
  "next",
  "last",
  "please",
  "create",
  "write",
  "draft",
  "about",
  "with",
  "class",
  "some",
  "i",
  "want",
  "need",
  "teaching",
  "teach",
  "am",
  ...MATERIAL_WORDS.flatMap((entry) => entry.words),
]);

const words = (text: string): string[] => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** The week the text names: "week 4", "wk 4", "this week", "next week", "last week". */
function weekNamed(text: string, current: null | number): null | number {
  const numbered = /\b(?:week|wk)\s*(\d{1,2})\b/.exec(text.toLowerCase());
  if (numbered) {
    return Number(numbered[1]);
  }
  if (current === null) {
    return null;
  }
  if (/\bnext week\b/i.test(text)) {
    return current + 1;
  }
  if (/\blast week\b/i.test(text)) {
    return current - 1;
  }
  if (/\bthis week\b/i.test(text)) {
    return current;
  }
  return null;
}

function makingNamed(text: string, materials: { label: string; type: string }[]): Making {
  const said = new Set(words(text));
  const named = MATERIAL_WORDS.flatMap((entry): Making[] => {
    const material = materials.find((m) => m.type === entry.type);
    if (!material || !entry.words.some((word) => said.has(word))) {
      return [];
    }
    return [{ kind: "material", type: material.type, label: material.label }];
  });
  return named[0] ?? { kind: "plan" };
}

/** How many of the topic words a lesson's title and its week's topic share. */
function score(topic: string[], lessonTitle: string, weekTitle: string): number {
  const lesson = new Set(words(lessonTitle));
  const week = new Set(words(weekTitle));
  return topic.reduce((sum, word) => sum + (lesson.has(word) ? 2 : 0) + (week.has(word) ? 1 : 0), 0);
}

const lessonsOf = (week: WeekRow): LessonMatch[] =>
  week.lessons.map((lesson) => ({ id: lesson.id, title: lesson.title, weekNumber: week.number }));

/**
 * Find what the teacher asked for in the class's scheme of work. A week alone picks that week's
 * lessons, and with neither a week nor a topic named, ``currentWeek`` does; topic words pick the
 * lessons whose titles share the most; a clear best is one lesson, a tie is a choice.
 * ``materials`` are the class's material types, so only those can be named.
 */
export function resolveAsk(
  text: string,
  weeks: WeekRow[],
  currentWeek: null | number,
  materials: { label: string; type: string }[],
): AskResult {
  const making = makingNamed(text, materials);
  const topic = words(text).filter((word) => !IGNORED.has(word) && !/^\d+$/.test(word));
  // With no week and no topic named, the ask is about the week the box shows.
  const weekNumber = weekNamed(text, currentWeek) ?? (topic.length === 0 ? currentWeek : null);
  const inWeek = weekNumber === null ? weeks : weeks.filter((week) => week.number === weekNumber);

  if (topic.length === 0) {
    const lessons = inWeek.length === weeks.length ? [] : inWeek.flatMap(lessonsOf);
    if (lessons.length === 1) {
      return { kind: "lesson", lesson: lessons[0], making };
    }
    return lessons.length > 1 ? { kind: "choose", lessons, making } : { kind: "none" };
  }

  const ranked = inWeek
    .flatMap((week) =>
      week.lessons.map((lesson) => ({
        lesson: { id: lesson.id, title: lesson.title, weekNumber: week.number },
        score: score(topic, lesson.title, week.title),
      })),
    )
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.lesson.weekNumber - b.lesson.weekNumber);

  if (ranked.length === 0) {
    return { kind: "none" };
  }
  const best = ranked[0].score;
  const tied = ranked.filter((entry) => entry.score === best).map((entry) => entry.lesson);
  if (tied.length === 1) {
    return { kind: "lesson", lesson: tied[0], making };
  }
  return { kind: "choose", lessons: tied.slice(0, 4), making };
}

/**
 * Where an ask opens: a plan, the lesson's chat with the agent (which writes it, or shows the one
 * already there); a material, the lesson, where each material is made from the approved plan.
 */
export function askHref(lesson: LessonMatch, making: Making): string {
  return making.kind === "plan" ? lessonChatPath(lesson.id) : lessonChatPath(lesson.id, making.type);
}
