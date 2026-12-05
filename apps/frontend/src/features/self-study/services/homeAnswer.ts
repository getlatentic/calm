import type { Topic } from "@/features/self-study/api/selfStudy";

import { matchTopics } from "./matchTopics";

/** How many ready lessons are offered when a request matches none. */
const FALLBACK_LESSONS = 6;

/** What the home page says back to a learner's request. */
export type HomeAnswer =
  | { kind: "notAskedYet" }
  | { kind: "matches"; asked: string; intro: string; lessons: Topic[] }
  | { kind: "noMatch"; asked: string; intro: string; lessons: Topic[] };

export function resolveHomeAnswer(asked: string | null, topics: readonly Topic[]): HomeAnswer {
  if (!asked) return { kind: "notAskedYet" };
  const matched = matchTopics(asked, topics);
  if (matched.length === 0) {
    return {
      kind: "noMatch",
      asked,
      intro: "That isn't in the lessons yet, so I can't open it here. These are ready:",
      lessons: topics.slice(0, FALLBACK_LESSONS),
    };
  }
  return {
    kind: "matches",
    asked,
    intro: matched.length === 1 ? "This lesson matches:" : "These lessons match:",
    lessons: matched,
  };
}
