import { useQuery } from "@tanstack/react-query";

import type { StudyStory } from "../types";

import { listStudyStories } from "../api";

export type StoriesView =
  { kind: "empty" } | { kind: "error" } | { kind: "list"; stories: StudyStory[] } | { kind: "loading" };

export function useStudyStories(): StoriesView {
  const query = useQuery({
    queryKey: ["studyStories"],
    queryFn: listStudyStories,
  });
  if (query.isPending) {
    return { kind: "loading" };
  }
  if (query.isError) {
    return { kind: "error" };
  }
  if (query.data.length === 0) {
    return { kind: "empty" };
  }
  return { kind: "list", stories: query.data };
}
