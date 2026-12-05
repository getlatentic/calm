import { Level } from "@calm/react";
import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ExpertSources } from "@/features/content/types";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { runJob } from "@/shared/api/jobs";
import { followedJobKey, useFollowJob } from "@/shared/hooks/useFollowJob";

import {
  approveContent,
  contentGenerationSubject,
  findContent,
  GENERATE_CONTENT,
  generateContent,
  getContent,
  getSpec,
  listApprovals,
  listContentTypes,
  listRevisions,
  rejectContent,
  reviseContent,
  setDefaultGenerator,
} from "../api/content";

const keys = {
  types: ["contentTypes"] as const,
  spec: (type: string, revision: number) =>
    ["contentSpec", type, revision] as const,
  lesson: (planVersionId: null | string) =>
    ["content", "lesson", planVersionId] as const,
  one: (contentId: string) => ["content", "one", contentId] as const,
  revisions: (contentId: string) =>
    ["content", "revisions", contentId] as const,
  approvals: (contentId: string) =>
    ["content", "approvals", contentId] as const,
};

/** The content types; given a class's workspace, only those its classes can make. */
export function useContentTypes(workspaceId?: null | string) {
  return useQuery({
    queryKey: [...keys.types, workspaceId ?? "every"],
    queryFn: () => listContentTypes(workspaceId),
  });
}

/** The content types the open class can make: its workspace's plugins decide the optional ones. */
export function useClassContentTypes() {
  const { currentWorkspace } = useTeachingWorkspace();
  return useContentTypes(currentWorkspace?.school_id);
}

/** Switching the default changes what the types list says, so it is read again. */
export function useSetDefaultGenerator() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (choice: {
      generator: string;
      level: Level;
      type: string;
    }) => setDefaultGenerator(choice.type, choice.level, choice.generator),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.types });
      void queryClient.invalidateQueries({ queryKey: ["generators"] });
    },
  });
}

/** A spec revision never changes once stored, so it is read once. */
export function useSpec(type: string, revision: number | undefined) {
  return useQuery({
    queryKey: keys.spec(type, revision ?? 0),
    queryFn: revision === undefined ? skipToken : () => getSpec(type, revision),
    staleTime: Infinity,
  });
}

export function useLessonContent(planVersionId: null | string) {
  return useQuery({
    queryKey: keys.lesson(planVersionId),
    queryFn: planVersionId ? () => findContent(planVersionId) : skipToken,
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
  return useQuery({
    queryKey: keys.revisions(contentId),
    queryFn: () => listRevisions(contentId),
  });
}

export function useContentApprovals(contentId: string) {
  return useQuery({
    queryKey: keys.approvals(contentId),
    queryFn: () => listApprovals(contentId),
  });
}

/**
 * Generate one type of class content for a lesson, as a job the page follows.
 *
 * `isPending` holds from the click until the content exists, and across a reload: the
 * page picks up the job still making it. Asking again while it runs follows the same job.
 */
export function useGenerateContent(
  planVersionId: null | string,
  type: string,
) {
  const queryClient = useQueryClient();
  const subject = planVersionId
    ? contentGenerationSubject(planVersionId, type)
    : null;
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["content"] });
    void queryClient.invalidateQueries({ queryKey: ["assessmentStatus"] });
    void queryClient.invalidateQueries({ queryKey: ["experiment"] });
    void queryClient.invalidateQueries({ queryKey: ["experiments"] });
  };
  const followed = useFollowJob(GENERATE_CONTENT, subject, refresh);
  const mutation = useMutation({
    mutationFn: ({
      sources,
      instructions,
    }: { instructions?: string; sources?: ExpertSources; } = {}) =>
      runJob<{ content_id: string }>(async () => {
        if (!planVersionId) throw new Error("Choose a lesson to generate for.");
        const accepted = await generateContent(
          planVersionId,
          type,
          "class",
          { sources, instructions },
        );
        void queryClient.invalidateQueries({
          queryKey: followedJobKey(GENERATE_CONTENT, subject),
        });
        return accepted;
      }),
    onSuccess: refresh,
  });
  const {job} = followed;
  const stopped = job?.state === "failed" || job?.state === "cancelled";
  return {
    create: mutation.mutate,
    createAsync: mutation.mutateAsync,
    isPending: mutation.isPending || followed.running,
    isError: mutation.isError,
    error: mutation.error,
    /** Why the latest attempt stopped, when it did; it stays until the next attempt. */
    failure: stopped ? (job.error ?? `job_${job.state}`) : null,
    /** How the latest attempt stands, on the server: a reload still finds it. */
    jobState: job?.state ?? null,
    /** The latest attempt's job, to quote when reporting how it ended. */
    job,
  };
}

export function useReviseContent(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (feedback: string) => reviseContent(contentId, feedback),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["content"] }),
  });
}

export function useRejectContent(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      expectedVersion,
      reason,
    }: {
      expectedVersion: number;
      reason: string;
    }) => rejectContent(contentId, expectedVersion, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["content"] });
    },
  });
}

export function useApproveContent(contentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (expectedVersion: number) =>
      approveContent(contentId, expectedVersion),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["content"] });
      void queryClient.invalidateQueries({ queryKey: ["assessmentStatus"] });
      void queryClient.invalidateQueries({ queryKey: ["experiment"] });
      void queryClient.invalidateQueries({ queryKey: ["experiments"] });
    },
  });
}
