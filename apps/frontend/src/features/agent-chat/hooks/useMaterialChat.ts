import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";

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
import { ContentTypeSlug } from "@calm/react";

import { classChatsKey } from "../api/classChats";
import { chatPhase, draftEnd } from "../lib/chatPhase";
import { markStarted, readAsk } from "../lib/chatRequest";
import { failureReference } from "../lib/failureText";
import { clearHeld, dropHeld, holdMessage, readHeld } from "../lib/heldMessages";
import { approvedVersionOf, madeOfType } from "../lib/materialSource";

/**
 * A lesson's chat about one material: what she asked, the agent making it from the lesson's
 * approved plan (followed on the server, so a reload keeps showing it), and the material once made.
 * Opened with a request to start, it starts once, when there is an approved plan to make it from.
 */
export function useMaterialChat(lessonPeriodId: string, type: string) {
  const queryClient = useQueryClient();
  const { currentWorkspace } = useTeachingWorkspace();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  const lesson = lessonOf(scheme.data, lessonPeriodId);
  const types = useClassContentTypes();
  const label = types.data?.find((info) => info.type === type)?.label ?? type;
  const plans = useSessionPlans(lessonPeriodId);
  const versionId = approvedVersionOf(plans.data ?? []);
  const made = useLessonContent(versionId);
  const summary = madeOfType(made.data ?? [], type);
  const item = useContent(summary?.id ?? "");
  const slug = type as ContentTypeSlug;
  const generate = useGenerateContent(versionId, slug);
  const writing = generate.isPending;
  const lines = useGenerationProgress(versionId, slug, writing);
  const approval = useApproveContent(summary?.id ?? "");
  const [sawWriting, setSawWriting] = useState(false);
  if (writing && !sawWriting) setSawWriting(true);
  const asked = readAsk(lessonPeriodId, type);
  const workspaceId = currentWorkspace?.id ?? null;
  const chatted = () => void queryClient.invalidateQueries({ queryKey: classChatsKey(workspaceId) });
  useEffect(() => {
    if (writing) void queryClient.invalidateQueries({ queryKey: classChatsKey(workspaceId) });
  }, [writing, queryClient, workspaceId]);

  const [held, setHeld] = useState(() => readHeld(lessonPeriodId, type));
  const stop = useMutation({
    mutationFn: () => stopGeneration(versionId as string, slug),
    onSettled: () =>
      void queryClient.invalidateQueries({
        queryKey: followedJobKey(GENERATE_CONTENT, contentGenerationSubject(versionId as string, slug)),
      }),
  });
  const start = () => {
    if (!versionId) return;
    markStarted(lessonPeriodId, type);
    stop.reset();
    generate.create({});
  };

  const started = useRef(false);
  const startAsked = useEffectEvent(() => {
    started.current = true;
    start();
  });
  const ready = Boolean(versionId) && made.isSuccess;
  useEffect(() => {
    if (ready && !started.current && asked?.start && !summary && !writing) startAsked();
  }, [ready, asked?.start, summary, writing]);

  const phase = chatPhase({
    writing,
    hasPlan: Boolean(summary),
    ended: draftEnd(generate.jobState, generate.error),
  });
  return {
    lessonPeriodId,
    lesson,
    label,
    askedText: asked?.text ?? null,
    /** Whether there is an approved plan to make it from; without one, nothing can be made yet. */
    hasPlan: Boolean(versionId),
    phase,
    failure: generate.failure ?? (generate.error ? generate.error.message : null),
    lines,
    reference: failureReference(generate.job),
    made: summary,
    item: item.data ?? null,
    wrote: sawWriting,
    approved: summary?.review_status === "approved",
    approve: () => summary && approval.mutate(summary.version),
    isApproving: approval.isPending,
    start,
    stop: () => stop.mutate(),
    isStopping: stop.isPending,
    held,
    hold: (text: string) => setHeld(holdMessage(lessonPeriodId, text, type)),
    unhold: (index: number) => setHeld(dropHeld(lessonPeriodId, index, type)),
    heldSent: () => {
      clearHeld(lessonPeriodId, type);
      setHeld([]);
    },
    chatted,
    isLoading: plans.isLoading || scheme.isLoading || types.isLoading || (Boolean(versionId) && made.isLoading),
  };
}
