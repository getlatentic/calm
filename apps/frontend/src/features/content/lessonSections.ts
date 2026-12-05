import type { Audience, ContentSummary, ContentTypeInfo } from "./types";

import { currentContent } from "./status";

export const SECTIONS: { audience: Audience; lede: string; title: string }[] = [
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
export type LessonContentView = { kind: "failed" } | { kind: "loading" } | { kind: "ready" };

export function lessonContentView(
  types: { isError: boolean; isLoading: boolean },
  lesson: { isError: boolean; isLoading: boolean },
): LessonContentView {
  if (types.isLoading || lesson.isLoading) {
    return { kind: "loading" };
  }
  if (types.isError || lesson.isError) {
    return { kind: "failed" };
  }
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
