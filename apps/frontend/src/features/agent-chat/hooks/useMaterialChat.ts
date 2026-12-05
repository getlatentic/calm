import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ContentSummary } from "@/features/content/types";

import { contentGenerationSubject, GENERATE_CONTENT, stopGeneration } from "@/features/content/api/content";
import {
  useApproveContent,
  useClassContentTypes,
  useContent,
  useGenerateContent,
  useLessonContent,
} from "@/features/content/hooks/useContent";
import { useGenerationProgress } from "@/features/content/hooks/useGenerationProgress";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { lessonOf } from "@/features/lesson-home/lib/lessonHome";
import { useSessionPlans } from "@/features/lesson-plan/hooks/useSessionPlans";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { followedJobKey } from "@/shared/hooks/useFollowJob";

import { chatPhase, draftEnd } from "../lib/chatPhase";
import { markStarted, readAsk } from "../lib/chatRequest";
import { failureReference } from "../lib/failureText";
import { approvedVersionOf, madeOfType } from "../lib/materialSource";
import { useChatsRefresh, useHeldMessages, useSawWriting, useStartOnce } from "./useChatSession";

const labelOfType = (types: undefined | { label: string; type: string }[], type: string): string =>
  types?.find((info) => info.type === type)?.label ?? type;

/** What the material is made from and what has been made: the lesson, its approved plan, the material. */
function useMaterialSource(lessonPeriodId: string, type: string, classSubjectId: string | undefined) {
  const scheme = useSchemeOfWork(classSubjectId);
  const types = useClassContentTypes();
  const plans = useSessionPlans(lessonPeriodId);
  const versionId = approvedVersionOf(plans.data ?? []);
  const made = useLessonContent(versionId);
  const summary = madeOfType(made.data ?? [], type);
  const item = useContent(summary?.id ?? "");
  const isLoading = [plans.isLoading, scheme.isLoading, types.isLoading, versionId !== null && made.isLoading].some(
    Boolean,
  );
  return {
    lesson: lessonOf(scheme.data, lessonPeriodId),
    label: labelOfType(types.data, type),
    versionId,
    ready: versionId !== null && made.isSuccess,
    /** Whether there is an approved plan to make it from; without one, nothing can be made yet. */
    hasPlan: versionId !== null,
    made: summary,
    item: item.data ?? null,
    isLoading,
  };
}

/** Stopping the agent making the material, and refreshing how its job stands once it has stopped. */
function useStopWriting(versionId: null | string, type: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (versionId) {
        await stopGeneration(versionId, type);
      }
    },
    onSettled: () => {
      if (!versionId) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: followedJobKey(GENERATE_CONTENT, contentGenerationSubject(versionId, type)),
      });
    },
  });
}

/** The agent making the material: its progress, how it stands, and the ways to start and stop it. */
function useMaterialWriter({
  lessonPeriodId,
  type,
  versionId,
  hasMade,
}: {
  hasMade: boolean;
  lessonPeriodId: string;
  type: string;
  versionId: null | string;
}) {
  const generate = useGenerateContent(versionId, type);
  const writing = generate.isPending;
  const lines = useGenerationProgress(versionId, type, writing);
  const wrote = useSawWriting(writing);
  const stop = useStopWriting(versionId, type);
  const start = () => {
    if (!versionId) {
      return;
    }
    markStarted(lessonPeriodId, type);
    stop.reset();
    generate.create({});
  };
  return {
    writing,
    lines,
    start,
    phase: chatPhase({ writing, hasPlan: hasMade, ended: draftEnd(generate.jobState, generate.error) }),
    failure: generate.failure ?? generate.error?.message ?? null,
    reference: failureReference(generate.job),
    wrote,
    stop: () => stop.mutate(),
    isStopping: stop.isPending,
  };
}

function useMaterialApproval(summary: ContentSummary | null) {
  const approval = useApproveContent(summary?.id ?? "");
  return {
    approved: summary?.review_status === "approved",
    approve: () => {
      if (summary) {
        approval.mutate(summary.version);
      }
    },
    isApproving: approval.isPending,
  };
}

/**
 * A lesson's chat about one material: what she asked, the agent making it from the lesson's
 * approved plan (followed on the server, so a reload keeps showing it), and the material once made.
 * Opened with a request to start, it starts once, when there is an approved plan to make it from.
 */
export function useMaterialChat(lessonPeriodId: string, type: string) {
  const { currentWorkspace } = useTeachingWorkspace();
  const source = useMaterialSource(lessonPeriodId, type, currentWorkspace?.term_class_subject_id);
  const writer = useMaterialWriter({
    lessonPeriodId,
    type,
    versionId: source.versionId,
    hasMade: source.made !== null,
  });
  const approval = useMaterialApproval(source.made);
  const held = useHeldMessages(lessonPeriodId, type);
  const chatted = useChatsRefresh(currentWorkspace?.id ?? null, writer.writing);
  const asked = readAsk(lessonPeriodId, type);
  useStartOnce(source.ready && asked?.start === true && source.made === null && !writer.writing, writer.start);
  return { lessonPeriodId, askedText: asked?.text ?? null, chatted, ...source, ...writer, ...approval, ...held };
}
