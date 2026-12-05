import { currentContent } from "./status";
import type { Audience, ContentSummary, ContentTypeInfo } from "./types";

export const SECTIONS: { audience: Audience; title: string; lede: string }[] = [
  {
    audience: "teacher",
    title: "Teaching content",
    lede: "What you teach from: your plan and the note for each step.",
  },
  {
    audience: "learner",
    title: "Learning materials",
    lede: "What your students get. Each reaches no one until you approve it.",
  },
];

/** What the lesson's content card shows: loading, a failure to load, or the sections. */
export type LessonContentView = { kind: "loading" } | { kind: "failed" } | { kind: "ready" };

export function lessonContentView(
  types: { isLoading: boolean; isError: boolean },
  lesson: { isLoading: boolean; isError: boolean },
): LessonContentView {
  if (types.isLoading || lesson.isLoading) return { kind: "loading" };
  if (types.isError || lesson.isError) return { kind: "failed" };
  return { kind: "ready" };
}

/** The types of one audience to list: left-out types are dropped, and so is a retired type with nothing made. */
export function typesToShow(
  types: readonly ContentTypeInfo[],
  audience: Audience,
  without: readonly string[],
  made: ContentSummary[],
): ContentTypeInfo[] {
  return types
    .filter((info) => info.audience === audience)
    .filter((info) => !without.includes(info.type))
    .filter((info) => !info.retired || currentContent(made, info.type));
}
