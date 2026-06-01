"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/shared/components/ui/Button";
import { Card, CardContent } from "@/shared/components/ui/Card";
import { useStudentAuth } from "@/features/student/context/StudentContext";
import { useDiagnosticCapture } from "@/features/student/hooks/useDiagnosticCapture";
import { AssessmentQuestions } from "@/features/student/components/AssessmentQuestions";
import { SurveySection } from "@/features/student/components/SurveySection";

/**
 * Student flow for one lesson: take the graded check (real questions), answer a
 * short survey, then continue to the study pack. Grading the answers feeds the
 * objective-indexed learner state that personalises the pack (assessment first,
 * pack after). `planVersionId` identifies the lesson; `artefactId` the pack to open.
 */
export function DiagnosticCapturePage({
  planVersionId,
  artefactId,
}: {
  planVersionId: string;
  artefactId: string;
}) {
  const router = useRouter();
  const { studentId } = useStudentAuth();
  const {
    assessmentQuery,
    assessment,
    notGenerated,
    generate,
    generating,
    form,
    submit,
    grade,
    canSubmit,
  } = useDiagnosticCapture({
    planVersionId,
    studentId: studentId ?? "",
    onSubmitted: () =>
      router.push(`/student/pack-runner?artefact_id=${artefactId}&captured=1`),
  });

  if (assessmentQuery.isLoading || generating) {
    return (
      <CenteredNote text={generating ? "Preparing your questions…" : "Loading your check…"} />
    );
  }
  if (notGenerated) {
    return (
      <div className="mx-auto w-[92%] max-w-xl space-y-4 py-16 text-center">
        <p className="text-sm text-(--muted)">
          Your check-in questions haven&apos;t been prepared yet.
        </p>
        <Button onClick={() => generate.mutate()} isLoading={generate.isPending}>
          Prepare my questions
        </Button>
      </div>
    );
  }
  if (!assessment || assessment.items.length === 0) {
    return <CenteredNote text="No questions are available for this lesson yet." />;
  }

  return (
    <div className="mx-auto w-[92%] max-w-3xl space-y-6 py-8 animate-fade-up">
      <header className="space-y-1">
        <p className="text-sm font-medium text-(--accent)">Before your study pack</p>
        <h1 className="text-2xl font-semibold text-(--ink)">
          {assessment.subtopic ?? "Lesson check"}
        </h1>
        <p className="text-sm text-(--muted)">
          Answer these questions so we can tailor your take-home review to what you need.
        </p>
      </header>

      <AssessmentQuestions items={assessment.items} form={form} />
      <SurveySection form={form} />

      {grade.isError && (
        <p className="text-sm font-medium text-rose-500">
          {grade.error instanceof Error
            ? grade.error.message
            : "Something went wrong submitting your answers."}
        </p>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-(--muted)">
            {canSubmit
              ? "Your answers personalise your study pack."
              : "Answer every question to continue."}
          </p>
          <Button
            onClick={submit}
            isLoading={grade.isPending}
            disabled={!studentId || !canSubmit}
          >
            Submit &amp; open my study pack
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function CenteredNote({ text }: { text: string }) {
  return (
    <div className="mx-auto w-[92%] max-w-xl py-16 text-center">
      <p className="text-sm text-(--muted)">{text}</p>
    </div>
  );
}
