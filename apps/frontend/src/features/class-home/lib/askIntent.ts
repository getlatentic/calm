import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { lessonChatAsking } from "@/features/agent-chat/lib/chatPaths";

import { MATERIAL_WORDS, materialNamed } from "./materialNamed";

/** What a teacher asks to make: the lesson plan, or a material type from the class's plugins. */
export type Making = { kind: "material"; label: string; type: string } | { kind: "plan" };

export type LessonMatch = { id: string; title: string; weekNumber: number };

/** What the ask resolved to: one lesson, a few to choose from, or nothing in the scheme. */
export type AskResult =
  | { kind: "choose"; lessons: LessonMatch[]; making: Making }
  | { kind: "lesson"; lesson: LessonMatch; making: Making }
  | { kind: "none" };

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
  const named = materialNamed(text, materials);
  return named ? { kind: "material", ...named } : { kind: "plan" };
}

/** How many of the topic words a lesson's title and its week's topic share. */
function score(topic: string[], lessonTitle: string, weekTitle: string): number {
  const lesson = new Set(words(lessonTitle));
  const week = new Set(words(weekTitle));
  return topic.reduce((sum, word) => sum + (lesson.has(word) ? 2 : 0) + (week.has(word) ? 1 : 0), 0);
}

const lessonsOf = (week: WeekRow): LessonMatch[] =>
  week.lessons.map((lesson) => ({ id: lesson.id, title: lesson.title, weekNumber: week.number }));

/** What the ask box shows: its week, and the lesson of that week it names. */
export type Shown = { lessonId?: null | string; week: null | number };

/** An ask that names no topic: the lesson the box names, else the week's one lesson, else a choice. */
function lessonOfWeek(lessons: LessonMatch[], shownLessonId: null | string, making: Making): AskResult {
  const shown = lessons.find((lesson) => lesson.id === shownLessonId);
  if (shown) {
    return { kind: "lesson", lesson: shown, making };
  }
  if (lessons.length === 1) {
    return { kind: "lesson", lesson: lessons[0], making };
  }
  return lessons.length > 1 ? { kind: "choose", lessons, making } : { kind: "none" };
}

/**
 * Find what the teacher asked for in the class's scheme of work. A week alone picks that week's
 * lessons, and with neither a week nor a topic named, the shown week does, and within it the lesson
 * the box names; topic words pick the lessons whose titles share the most; a clear best is one
 * lesson, a tie is a choice. ``materials`` are the class's material types, so only those can be named.
 */
export function resolveAsk(
  text: string,
  weeks: WeekRow[],
  shown: Shown,
  materials: { label: string; type: string }[],
): AskResult {
  const making = makingNamed(text, materials);
  const topic = words(text).filter((word) => !IGNORED.has(word) && !/^\d+$/.test(word));
  // With no week and no topic named, the ask is about the week the box shows.
  const weekNumber = weekNamed(text, shown.week) ?? (topic.length === 0 ? shown.week : null);
  const inWeek = weekNumber === null ? weeks : weeks.filter((week) => week.number === weekNumber);

  if (topic.length === 0) {
    const lessons = weekNumber === null ? [] : inWeek.flatMap(lessonsOf);
    return lessonOfWeek(lessons, weekNumber === shown.week ? (shown.lessonId ?? null) : null, making);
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

/** What the teacher is taken to have asked when the box held only a lesson and what to make. */
export function askedFor(lesson: LessonMatch, making: Making, typed: string): string {
  if (typed) {
    return typed;
  }
  return making.kind === "plan" ? `Plan ${lesson.title}` : `Make the ${making.label.toLowerCase()}`;
}

/** Where an ask opens: the lesson's chat, which makes the plan and every material, asked ``said``. */
export function askHref(lesson: LessonMatch, said: string): string {
  return lessonChatAsking(lesson.id, said);
}
