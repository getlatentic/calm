import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";

import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { lessonOf } from "@/features/lesson-home/lib/lessonHome";
import { stopPlanDraft } from "@/features/lesson-plan/api/stopDraft";
import { useDraftingProgress } from "@/features/lesson-plan/hooks/useDraftingProgress";
import { usePlanGenerator } from "@/features/lesson-plan/hooks/usePlanGenerator";
import { useSessionPlans } from "@/features/lesson-plan/hooks/useSessionPlans";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { followedJobKey, useFollowJob } from "@/shared/hooks/useFollowJob";

import { chatPhase, draftEnd } from "../lib/chatPhase";
import { markStarted, readAsk } from "../lib/chatRequest";
import { failureReference } from "../lib/failureText";
import { draftFailure, liveVersionOf, outlineProgress } from "../lib/planDraftFacts";
import { useChatsRefresh, useHeldMessages, useSawWriting, useStartOnce } from "./useChatSession";

/** The job that drafts a lesson's plan, as the server names its kind. */
const DRAFT_KIND = "lesson_plans.generate";

const subjectOf = (lessonPeriodId: string) => `lesson:${lessonPeriodId}`;

function refreshPlans(queryClient: QueryClient, lessonPeriodId: string) {
  void queryClient.invalidateQueries({ queryKey: ["sessionPlans", lessonPeriodId] });
}

/** Stopping the draft, and refreshing what the server says about the job afterwards. */
function usePlanDraftStop(lessonPeriodId: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => stopPlanDraft(lessonPeriodId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: followedJobKey(DRAFT_KIND, subjectOf(lessonPeriodId)) });
    },
  });
  return { stop: () => mutation.mutate(), isStopping: mutation.isPending, reset: mutation.reset };
}

/** The agent writing the plan: its progress, the plan once written, and the ways to start, stop and approve. */
function usePlanWriter(lessonPeriodId: string, livePlanId: string | undefined, teacherId: string | undefined) {
  const queryClient = useQueryClient();
  const generator = usePlanGenerator(livePlanId);
  const draft = useFollowJob(DRAFT_KIND, subjectOf(lessonPeriodId), () => refreshPlans(queryClient, lessonPeriodId));
  const writing = generator.isGenerating || draft.running;
  const progress = useDraftingProgress(lessonPeriodId, writing);
  const stop = usePlanDraftStop(lessonPeriodId);
  const wrote = useSawWriting(writing);
  const startDraft = () => {
    if (!teacherId) {
      return;
    }
    markStarted(lessonPeriodId);
    stop.reset();
    generator.generate(
      { session_id: lessonPeriodId, teacher_id: teacherId },
      { onSuccess: () => refreshPlans(queryClient, lessonPeriodId) },
    );
  };
  return {
    writing,
    wrote,
    startDraft,
    canStart: Boolean(teacherId),
    phase: chatPhase({
      writing,
      hasPlan: Boolean(livePlanId && generator.planData),
      ended: draftEnd(draft.job?.state ?? null, generator.generateError),
    }),
    failure: draftFailure(generator.generateError, draft.job),
    reference: failureReference(draft.job),
    stopDraft: stop.stop,
    isStopping: stop.isStopping,
    lines: progress.lines,
    outline: progress.outline,
    progress: outlineProgress(progress.outline),
    plan: generator.planData,
    approved: generator.planData?.version_status === "approved",
    approve: generator.approve,
    isApproving: generator.isApproving,
  };
}

/**
 * A lesson's chat about its plan: what she asked, the lesson it is about, the agent writing the plan
 * (followed on the server, so a reload keeps showing it), and the plan once written. Opened with a
 * request to start, it starts the draft once.
 */
export function usePlanChat(lessonPeriodId: string) {
  const { currentWorkspace } = useTeachingWorkspace();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  const plans = useSessionPlans(lessonPeriodId);
  const live = liveVersionOf(plans.data);
  const writer = usePlanWriter(lessonPeriodId, live?.plan_id, currentWorkspace?.teacher_id);
  const held = useHeldMessages(lessonPeriodId);
  const chatted = useChatsRefresh(currentWorkspace?.id ?? null, writer.writing);
  const asked = readAsk(lessonPeriodId);
  // Asked for on Home: start once the lesson's plans are known to hold none, and never twice.
  const startAsked = [writer.canStart, plans.isSuccess, asked?.start === true, live === null, !writer.writing].every(
    Boolean,
  );
  useStartOnce(startAsked, writer.startDraft);
  return {
    lesson: lessonOf(scheme.data, lessonPeriodId),
    askedText: asked?.text ?? null,
    chatted,
    isLoading: plans.isLoading || scheme.isLoading,
    ...writer,
    ...held,
  };
}
