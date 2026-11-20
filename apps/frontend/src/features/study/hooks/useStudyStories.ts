import { useQuery } from "@tanstack/react-query";

import { listStudyStories } from "../api";
import type { StudyStory } from "../types";

export type StoriesView =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "empty" }
  | { kind: "list"; stories: StudyStory[] };

export function useStudyStories(): StoriesView {
  const query = useQuery({
    queryKey: ["studyStories"],
    queryFn: listStudyStories,
  });
  if (query.isPending) return { kind: "loading" };
  if (query.isError) return { kind: "error" };
  if (query.data.length === 0) return { kind: "empty" };
  return { kind: "list", stories: query.data };
}
