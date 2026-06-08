"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { EndStudyControl } from "../components/EndStudyControl";
import { GenerateTermPlansPanel } from "../components/GenerateTermPlansPanel";
import { InvestigationLessonsTable } from "../components/InvestigationLessonsTable";
import { InvestigationResultsRollup } from "../components/InvestigationResultsRollup";
import { useCreateExperiment } from "../hooks/useExperiments";
import {
  useEndInvestigation,
  useInvestigation,
  useInvestigationResults,
} from "../hooks/useInvestigations";
import { generatePlanForLesson } from "../lib/api";
import { InvestigationLesson } from "../lib/experiments";

/**
 * Investigation detail: the lessons in scope, each resolved to its plan/experiment
 * state, with per-lesson "create experiment" + the research-manager end-study action.
 * The corpus-management surface for a multi-lesson research run.
 */
export default function InvestigationDetailPage({
  investigationId,
}: {
  investigationId: string;
}) {
  const queryClient = useQueryClient();
  const investigationQuery = useInvestigation(investigationId);
  const resultsQuery = useInvestigationResults(investigationId);
  const endStudy = useEndInvestigation(investigationId);
  const createExperiment = useCreateExperiment();
  const [creatingLessonId, setCreatingLessonId] = useState<string | null>(null);
  const [generatingLessonId, setGeneratingLessonId] = useState<string | null>(null);

  const investigation = investigationQuery.data;
  const isEnded = investigation?.status === "ended";

  const handleGeneratePlan = async (lesson: InvestigationLesson) => {
    if (!investigation) return;
    setGeneratingLessonId(lesson.lesson_period_id);
    try {
      await generatePlanForLesson(investigation.teacher_workspace_id, lesson.lesson_period_id);
      // The plan generates in the background; poll the investigation until this
      // lesson leaves "needs_plan" (then it offers "Create experiment"), capped.
      const deadline = Date.now() + 180_000;
      while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        const { data } = await investigationQuery.refetch();
        const updated = data?.lessons.find(
          (item) => item.lesson_period_id === lesson.lesson_period_id
        );
        if (updated && updated.status !== "needs_plan") break;
      }
    } finally {
      setGeneratingLessonId(null);
    }
  };

  const handleCreateExperiment = async (lesson: InvestigationLesson) => {
    if (!investigation || !lesson.latest_approved_version_id) return;
    setCreatingLessonId(lesson.lesson_period_id);
    try {
      await createExperiment.mutateAsync({
        teacher_workspace_id: investigation.teacher_workspace_id,
        plan_version_id: lesson.latest_approved_version_id,
      });
      await queryClient.invalidateQueries({ queryKey: ["investigation", investigationId] });
    } finally {
      setCreatingLessonId(null);
    }
  };

  if (investigationQuery.isLoading) {
    return <p className="p-8 text-sm text-(--muted)">Loading investigation…</p>;
  }
  if (investigationQuery.isError || !investigation) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-center">
        <h1 className="text-xl font-semibold text-(--ink)">Investigation not found</h1>
        <Link href="/research/investigations" className="mt-4 inline-block">
          <Button variant="ghost">Back to investigations</Button>
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Investigation
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">{investigation.title}</h1>
          <p className="text-sm text-(--muted)">
            {investigation.investigation_code} · {investigation.lesson_count} lessons ·{" "}
            {investigation.experiment_count} experiment(s)
          </p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <Link href="/research/investigations">
            <Button variant="ghost">Back to list</Button>
          </Link>
          <EndStudyControl
            isEnded={isEnded}
            endedBy={investigation.ended_by}
            onEnd={() => endStudy.mutate()}
            isEnding={endStudy.isPending}
          />
        </div>
      </header>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-(--ink)">Lessons in scope</h2>
          <Badge variant="outline">{investigation.lesson_count} lessons</Badge>
        </div>
        <InvestigationLessonsTable
          lessons={investigation.lessons}
          disabled={isEnded || createExperiment.isPending}
          creatingLessonId={creatingLessonId}
          generatingLessonId={generatingLessonId}
          onCreateExperiment={handleCreateExperiment}
          onGeneratePlan={handleGeneratePlan}
        />
        {!isEnded ? (
          <GenerateTermPlansPanel
            workspaceId={investigation.teacher_workspace_id}
            investigationId={investigation.investigation_id}
          />
        ) : null}
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-lg font-semibold text-(--ink)">Results rollup</h2>
        <InvestigationResultsRollup
          rollup={resultsQuery.data}
          isLoading={resultsQuery.isLoading}
        />
      </section>
    </main>
  );
}
