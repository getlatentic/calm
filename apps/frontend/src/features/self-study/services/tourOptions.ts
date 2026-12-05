import type { Topic } from "@/features/self-study/api/selfStudy";

export type TourOption = { id: string; title: string; detail: string | null; disabled: boolean; opening: boolean };

export type TourOptionsView = { kind: "loading"; count: number } | { kind: "topics"; options: TourOption[] };

/** "Grade 9 · Biology", or null when the lesson has neither. */
export function topicDetail(topic: Pick<Topic, "grade" | "subject">): string | null {
  if (!topic.grade && !topic.subject) return null;
  return [topic.grade, topic.subject].filter(Boolean).join(" · ");
}

/** The lessons offered on the tour card: placeholders while loading, else the first few, all locked while one opens. */
export function tourOptionsView(topics: readonly Topic[], loading: boolean, opening: string | null, offered: number): TourOptionsView {
  if (loading) return { kind: "loading", count: offered };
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
