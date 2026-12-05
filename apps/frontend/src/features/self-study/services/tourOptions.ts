import type { Topic } from "@/features/self-study/api/selfStudy";

type TourOption = { detail: null | string; disabled: boolean; id: string; opening: boolean; title: string };

export type TourOptionsView = { count: number; kind: "loading" } | { kind: "topics"; options: TourOption[] };

/** "Grade 9 · Biology", or null when the lesson has neither. */
export function topicDetail(topic: Pick<Topic, "grade" | "subject">): null | string {
  if (!topic.grade && !topic.subject) {
    return null;
  }
  return [topic.grade, topic.subject].filter(Boolean).join(" · ");
}

/** The lessons offered on the tour card: placeholders while loading, else the first few, all locked while one opens. */
export function tourOptionsView(
  topics: readonly Topic[],
  loading: boolean,
  opening: null | string,
  offered: number,
): TourOptionsView {
  if (loading) {
    return { kind: "loading", count: offered };
  }
  return {
    kind: "topics",
    options: topics.slice(0, offered).map((topic) => ({
      id: topic.plan_version_id,
      title: topic.title,
      detail: topicDetail(topic),
      disabled: opening !== null,
      opening: opening === topic.plan_version_id,
    })),
  };
}
