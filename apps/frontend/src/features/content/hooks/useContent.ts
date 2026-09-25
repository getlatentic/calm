import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  approveContent,
  findContent,
  generateContent,
  getContent,
  listApprovals,
  listContentTypes,
  listRevisions,
  reviseContent,
} from "../api/content";
import { ContentTypeSlug, ExpertSources } from "../types";

const keys = {
  types: ["contentTypes"] as const,
  lesson: (planVersionId: string | null) => ["content", "lesson", planVersionId] as const,
  one: (contentId: string) => ["content", "one", contentId] as const,
  revisions: (contentId: string) => ["content", "revisions", contentId] as const,
  approvals: (contentId: string) => ["content", "approvals", contentId] as const,
};

export function useContentTypes() {
  return useQuery({ queryKey: keys.types, queryFn: listContentTypes });
}

export function useLessonContent(planVersionId: string | null) {
  return useQuery({
    queryKey: keys.lesson(planVersionId),
    queryFn: () => findContent(planVersionId as string),
    enabled: Boolean(planVersionId),
  });
}

export function useContent(contentId: string) {
  return useQuery({
    queryKey: keys.one(contentId),
    queryFn: () => getContent(contentId),
    enabled: Boolean(contentId),
  });
}

export function useContentRevisions(contentId: string) {
  return useQuery({ queryKey: keys.revisions(contentId), queryFn: () => listRevisions(contentId) });
}

export function useContentApprovals(contentId: string) {
  return useQuery({ queryKey: keys.approvals(contentId), queryFn: () => listApprovals(contentId) });
}

export function useGenerateContent(planVersionId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, sources }: { type: ContentTypeSlug; sources?: ExpertSources }) =>
      generateContent(planVersionId as string, type, "class", sources),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["content"] });
      void queryClient.invalidateQueries({ queryKey: ["experiment"] });
      void queryClient.invalidateQueries({ queryKey: ["experiments"] });
    },
  });
}

export function useReviseContent(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (feedback: string) => reviseContent(contentId, feedback),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["content"] }),
  });
}

export function useApproveContent(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (expectedVersion: number) => approveContent(contentId, expectedVersion),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["content"] });
      void queryClient.invalidateQueries({ queryKey: ["assessmentStatus"] });
      void queryClient.invalidateQueries({ queryKey: ["experiment"] });
      void queryClient.invalidateQueries({ queryKey: ["experiments"] });
    },
  });
}
