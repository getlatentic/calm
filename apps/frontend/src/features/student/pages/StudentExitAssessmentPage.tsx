"use client";

import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";

import { ExitAssessmentLessonPicker } from "@/features/student/components/ExitAssessmentLessonPicker";
import { ExitAssessmentObjectiveCard } from "@/features/student/components/ExitAssessmentObjectiveCard";
import {
  ExitAssessmentGeneratedPanel,
  ExitAssessmentSubmittedPanel,
} from "@/features/student/components/ExitAssessmentResult";
import { useStudentAuth } from "@/features/student/context/StudentContext";
import { useExitAssessment } from "@/features/student/hooks/useExitAssessment";

/**
 * Student-facing MCQ exit assessment: pick the finished lesson, answer the
 * objective-tagged multiple-choice items + a confidence/difficulty survey, submit
 * (graded server-side into the objective-indexed diagnostic), then generate the
 * personalised study pack.
 */
export default function StudentExitAssessmentPage() {
  const { student } = useStudentAuth();
  const assessment = useExitAssessment(student?.student_id ?? null, student?.grade);

  if (!student) {
    return (
      <main className="mx-auto flex min-h-screen max-w-[40rem] flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-2xl font-semibold text-(--ink)">Exit assessment</h1>
        <p className="text-(--muted)">Please sign in to continue.</p>
        <Link href="/student">
          <Button variant="primary">Go to sign in</Button>
        </Link>
      </main>
    );
  }

  const {
    step,
    objectives,
    hasItems,
    itemOffsets,
    form,
    lessonsQuery,
    questionsQuery,
    answeredByObjective,
    diagnosticId,
    artefactId,
    selectLesson,
    prepareDiagnostic,
    isPreparing,
    submit,
    isSubmitting,
    generatePack,
    isGeneratingPack,
    hasError,
  } = assessment;

  return (
    <main className="mx-auto max-w-[52rem] p-6 md:p-8">
      <header className="mb-6">
        <p className="text-sm uppercase tracking-wide text-(--accent-deep)">Post-class check</p>
        <h1 className="text-2xl font-semibold text-(--ink)">Exit assessment &amp; survey</h1>
        <p className="text-(--muted)">
          {student.full_name} · {student.grade}
        </p>
      </header>

      {step === "select" && (
        <ExitAssessmentLessonPicker
          lessons={lessonsQuery.data ?? []}
          isLoading={lessonsQuery.isLoading}
          onSelect={selectLesson}
        />
      )}

      {step === "assess" && (
        <section className="flex flex-col gap-6">
          {questionsQuery.isLoading && <p className="text-(--muted)">Loading questions…</p>}

          {questionsQuery.isSuccess && !hasItems && (
            <div className="rounded-2xl border border-(--line) bg-(--surface) p-5">
              <p className="text-(--ink)">This lesson doesn&apos;t have an assessment yet.</p>
              <Button
                variant="primary"
                onClick={() => prepareDiagnostic()}
                disabled={isPreparing}
              >
                {isPreparing ? "Preparing…" : "Prepare my assessment"}
              </Button>
            </div>
          )}

          {hasItems &&
            objectives.map((objective, index) => (
              <ExitAssessmentObjectiveCard
                key={objective.lesson_objective_id}
                objective={objective}
                itemStartIndex={itemOffsets[index] ?? 0}
                surveyIndex={index}
                form={form}
              />
            ))}

          {hasItems && !diagnosticId && (
            <Button variant="primary" onClick={() => submit()} disabled={isSubmitting}>
              {isSubmitting ? "Submitting…" : "Submit my answers"}
            </Button>
          )}
          {diagnosticId && (
            <ExitAssessmentSubmittedPanel
              answeredByObjective={answeredByObjective}
              onGenerate={() => generatePack()}
              isGenerating={isGeneratingPack}
            />
          )}
          {hasError && (
            <p className="text-(--accent-deep)">Something went wrong. Please try again.</p>
          )}
        </section>
      )}

      {step === "generated" && <ExitAssessmentGeneratedPanel artefactId={artefactId} />}
    </main>
  );
}
