import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { lessonOf } from "@/features/lesson-home/lib/lessonHome";
import { useDraftingProgress } from "@/features/lesson-plan/hooks/useDraftingProgress";
import { usePlanGenerator } from "@/features/lesson-plan/hooks/usePlanGenerator";
import { useSessionPlans } from "@/features/lesson-plan/hooks/useSessionPlans";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { useFollowJob } from "@/shared/hooks/useFollowJob";

import { chatPhase } from "../lib/chatPhase";
import { markStarted, readAsk } from "../lib/chatRequest";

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
  const draft = useFollowJob(DRAFT_KIND, `lesson:${lessonPeriodId}`, () => {
    void queryClient.invalidateQueries({ queryKey: ["sessionPlans", lessonPeriodId] });
  });
  const writing = generator.isGenerating || draft.running;
  const progress = useDraftingProgress(lessonPeriodId, writing);
  // Whether this chat saw the agent write the plan, as opposed to opening on one already there.
  const [sawWriting, setSawWriting] = useState(false);
  if (writing && !sawWriting) setSawWriting(true);
  const asked = readAsk(lessonPeriodId);
  const teacherId = currentWorkspace?.teacher_id;

  const startDraft = () => {
    if (!teacherId) return;
    markStarted(lessonPeriodId);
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
      failed: Boolean(generator.generateError) || draft.job?.state === "failed",
    }),
    failure: generator.generateError ?? (draft.job?.state === "failed" ? draft.job.error : null),
    lines: progress.lines,
    outline: progress.outline,
    plan: generator.planData,
    wrote: sawWriting,
    approved: generator.planData?.version_status === "approved",
    approve: generator.approve,
    isApproving: generator.isApproving,
    startDraft,
    isLoading: plans.isLoading || scheme.isLoading,
  };
}
