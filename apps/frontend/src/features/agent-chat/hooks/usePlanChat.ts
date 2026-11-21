import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { lessonOf } from "@/features/lesson-home/lib/lessonHome";
import { useDraftingProgress } from "@/features/lesson-plan/hooks/useDraftingProgress";
import { usePlanGenerator } from "@/features/lesson-plan/hooks/usePlanGenerator";
import { useSessionPlans } from "@/features/lesson-plan/hooks/useSessionPlans";
import { stopPlanDraft } from "@/features/lesson-plan/api/stopDraft";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { followedJobKey, useFollowJob } from "@/shared/hooks/useFollowJob";

import { classChatsKey } from "../api/classChats";
import { chatPhase, draftEnd } from "../lib/chatPhase";
import { markStarted, readAsk } from "../lib/chatRequest";
import { failureReference } from "../lib/failureText";
import { clearHeld, dropHeld, holdMessage, readHeld } from "../lib/heldMessages";

/** The job that drafts a lesson's plan, as the server names its kind. */
const DRAFT_KIND = "lesson_plans.generate";

/**
 * A lesson's chat about its plan: what she asked, the lesson it is about, the agent writing the plan
 * (followed on the server, so a reload keeps showing it), and the plan once written. Opened with a
 * request to start, it starts the draft once.
 */
export function usePlanChat(lessonPeriodId: string) {
  const queryClient = useQueryClient();
  const { currentWorkspace } = useTeachingWorkspace();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  const lesson = lessonOf(scheme.data, lessonPeriodId);
  const plans = useSessionPlans(lessonPeriodId);
  const live = (plans.data ?? []).find((plan) => plan.status === "draft" || plan.status === "approved") ?? null;
  const generator = usePlanGenerator(live?.plan_id);
  const subject = `lesson:${lessonPeriodId}`;
  const draft = useFollowJob(DRAFT_KIND, subject, () => {
    void queryClient.invalidateQueries({ queryKey: ["sessionPlans", lessonPeriodId] });
  });
  const writing = generator.isGenerating || draft.running;
  const progress = useDraftingProgress(lessonPeriodId, writing);
  const workspaceId = currentWorkspace?.id ?? null;
  // The class's chats list this lesson from the moment it is written, or spoken to.
  const chatted = () => void queryClient.invalidateQueries({ queryKey: classChatsKey(workspaceId) });
  useEffect(() => {
    if (writing) void queryClient.invalidateQueries({ queryKey: classChatsKey(workspaceId) });
  }, [writing, queryClient, workspaceId]);
  // Whether this chat saw the agent write the plan, as opposed to opening on one already there.
  const [sawWriting, setSawWriting] = useState(false);
  if (writing && !sawWriting) setSawWriting(true);
  const asked = readAsk(lessonPeriodId);
  const teacherId = currentWorkspace?.teacher_id;
  // What she typed while the plan was being written, sent into its chat once the plan is there.
  const [held, setHeld] = useState(() => readHeld(lessonPeriodId));
  const hold = (text: string) => setHeld(holdMessage(lessonPeriodId, text));
  const heldSent = () => {
    clearHeld(lessonPeriodId);
    setHeld([]);
  };
  const stop = useMutation({
    mutationFn: () => stopPlanDraft(lessonPeriodId),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: followedJobKey(DRAFT_KIND, subject) }),
  });

  const startDraft = () => {
    if (!teacherId) return;
    markStarted(lessonPeriodId);
    stop.reset();
    generator.generate(
      { session_id: lessonPeriodId, teacher_id: teacherId },
      { onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["sessionPlans", lessonPeriodId] }) },
    );
  };

  // Asked for on Home: start once the lesson's plans are known to hold none, and never twice.
  const started = useRef(false);
  const startAsked = useEffectEvent(() => {
    started.current = true;
    startDraft();
  });
  const ready = Boolean(teacherId) && plans.isSuccess;
  useEffect(() => {
    if (ready && !started.current && asked?.start && !live && !writing) startAsked();
  }, [ready, asked?.start, live, writing]);

  return {
    lesson,
    askedText: asked?.text ?? null,
    phase: chatPhase({
      writing,
      hasPlan: Boolean(live && generator.planData),
      ended: draftEnd(draft.job?.state ?? null, generator.generateError),
    }),
    failure: generator.generateError ?? (draft.job?.state === "failed" ? draft.job.error : null),
    reference: failureReference(draft.job),
    stopDraft: () => stop.mutate(),
    isStopping: stop.isPending,
    held,
    hold,
    unhold: (index: number) => setHeld(dropHeld(lessonPeriodId, index)),
    heldSent,
    chatted,
    lines: progress.lines,
    outline: progress.outline,
    progress: progress.outline ? { done: progress.outline.written, total: progress.outline.total } : null,
    plan: generator.planData,
    wrote: sawWriting,
    approved: generator.planData?.version_status === "approved",
    approve: generator.approve,
    isApproving: generator.isApproving,
    startDraft,
    isLoading: plans.isLoading || scheme.isLoading,
  };
}
