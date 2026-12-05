import type { Topic } from "@/features/self-study/api/selfStudy";

const STOP = new Set([
  "a",
  "an",
  "and",
  "the",
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "is",
  "are",
  "i",
  "me",
  "my",
  "how",
  "what",
  "which",
  "help",
  "can",
  "you",
  "do",
  "does",
  "about",
  "learn",
  "teach",
  "study",
  "keep",
  "up",
  "mixing",
  "bigger",
  "smaller",
  "please",
]);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !STOP.has(word))
    .map((word) => word.replace(/(ies|es|s)$/, ""));
}

/**
 * The lessons a learner's own words point to: every topic sharing a word with the request,
 * most shared first. No model is asked; a request that matches nothing gets an empty list.
 */
export function matchTopics(request: string, topics: readonly Topic[]): Topic[] {
  const wanted = new Set(words(request));
  if (wanted.size === 0) {
    return [];
  }
  return topics
    .map((topic) => ({
      topic,
      score: words(`${topic.title} ${topic.topic ?? ""}`).filter((word) => wanted.has(word)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ topic }) => topic);
}
