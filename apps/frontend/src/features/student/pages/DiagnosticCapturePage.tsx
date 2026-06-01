"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/shared/components/ui/Button";
import { Card, CardContent } from "@/shared/components/ui/Card";
import { useStudentAuth } from "@/features/student/context/StudentContext";
import { useDiagnosticCapture } from "@/features/student/hooks/useDiagnosticCapture";
import { DiagnosticObjectives } from "@/features/student/components/DiagnosticObjectives";
import { SurveySection } from "@/features/student/components/SurveySection";

/**
 * Student capture flow for one lesson: do the post-class diagnostic (per-objective
 * self-assessment) + a short survey, then continue to the study pack. The submitted
 * exit-ticket feeds objective-indexed learner state used for P1 personalisation.
 */
export function DiagnosticCapturePage({ artefactId }: { artefactId: string }) {
  const router = useRouter();
  const { studentId } = useStudentAuth();
  const { lessonQuery, lesson, form, submit, mutation } = useDiagnosticCapture({
    artefactId,
    studentId: studentId ?? "",
    onSubmitted: () =>
      router.push(`/student/pack-runner?artefact_id=${artefactId}&captured=1`),
  });

  if (lessonQuery.isLoading) {
    return <CenteredNote text="Loading your lesson…" />;
  }
  if (lessonQuery.isError || !lesson) {
    return <CenteredNote text="We couldn't load this lesson. Please go back and try again." />;
  }
  if (lesson.objectives.length === 0) {
    return (
      <CenteredNote text="This lesson has no objectives to review yet. You can open the study pack directly." />
    );
  }

  return (
    <div className="mx-auto w-[92%] max-w-3xl space-y-6 py-8 animate-fade-up">
      <header className="space-y-1">
        <p className="text-sm font-medium text-(--accent)">Before your study pack</p>
        <h1 className="text-2xl font-semibold text-(--ink)">
          {lesson.subtopic ?? "Review check-in"}
        </h1>
        <p className="text-sm text-(--muted)">
          Tell us how the lesson went so we can tailor your take-home review.
        </p>
      </header>

      <DiagnosticObjectives objectives={lesson.objectives} form={form} />
      <SurveySection form={form} />

      {mutation.isError && (
        <p className="text-sm font-medium text-rose-500">
          {mutation.error instanceof Error
            ? mutation.error.message
            : "Something went wrong submitting your answers."}
        </p>
      )}

      <Card>
        <CardContent className="flex items-center justify-between gap-4">
          <p className="text-sm text-(--muted)">
            Your answers personalise your study pack. You can change them next time.
          </p>
          <Button onClick={submit} isLoading={mutation.isPending} disabled={!studentId}>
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
