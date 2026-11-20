import { useMemo, useState } from "react";

import { Link } from "@/shared/router";

import { Card, CardContent } from "@/shared/components/ui/card";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";

import type { OnBehalfRequest } from "../api/onBehalf";
import type { WorkedQuestion } from "../lib/markedWork";
import { ResponseEntryForm } from "../components/ResponseEntryForm";
import {
  useClassRoster,
  useEnterOnBehalfResponses,
  useExperimentClass,
  useOnBehalfContext,
} from "../hooks/useOnBehalf";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

const labelClass = "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
// A Select item cannot carry an empty value, so "no student yet" uses this one.
const NO_STUDENT = "none";

/**
 * Record students' classwork results on their behalf (FD-04): a researcher/teacher
 * picks a student, enters what they answered (per question or as scores), optionally
 * attaches their marked sheet, and saves — the system grades + derives learner state.
 */
export default function OnBehalfEntryPage({
  experimentId,
  planVersionId,
}: {
  experimentId: string;
  planVersionId: string;
}) {
  const context = useOnBehalfContext(planVersionId);
  const experimentClass = useExperimentClass(experimentId);
  const roster = useClassRoster(experimentClass.data?.class_id);
  const enter = useEnterOnBehalfResponses();

  const [submittedLocal, setSubmittedLocal] = useState<Set<string>>(new Set());
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [savedFor, setSavedFor] = useState<string | null>(null);
  const [questions, setQuestions] = useState<WorkedQuestion[]>([]);

  const submitted = useMemo(
    () => new Set([...(context.data?.submitted_student_ids ?? []), ...submittedLocal]),
    [context.data, submittedLocal]
  );
  const learners = roster.data?.items ?? [];
  const available = learners.filter((learner) => !submitted.has(learner.student_id));
  const selected = learners.find((learner) => learner.student_id === selectedStudentId);

  const submit = (payload: Omit<OnBehalfRequest, "student_id">) => {
    if (!selectedStudentId) return;
    const studentName = selected?.full_name ?? selectedStudentId;
    enter.mutate(
      { planVersionId, request: { ...payload, student_id: selectedStudentId } },
      {
        onSuccess: () => {
          setSubmittedLocal((current) => new Set(current).add(selectedStudentId));
          setSavedFor(studentName);
          setSelectedStudentId("");
        },
      }
    );
  };

  const loading = context.isLoading || experimentClass.isLoading || roster.isLoading;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-8">
      <header className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Classwork results
        </p>
        <h1 className="text-2xl font-semibold text-foreground">Record results on behalf of students</h1>
        <p className="text-sm text-muted-foreground">
          Enter what each student answered on the classwork. Their scores drive each
          student&apos;s personalised revision note — no student login needed.
        </p>
      </header>

      {loading ? (
        <Card><CardContent>
          <ContentSkeleton label="Loading the class" />
        </CardContent></Card>
      ) : context.isError || !context.data ? (
        <Card><CardContent>
          <p className="text-sm text-destructive">Could not load this lesson&apos;s classwork.</p>
        </CardContent></Card>
      ) : (
        <>
          {savedFor ? (
            <Card className="border border-primary/40 bg-accent/40"><CardContent>
              <p className="text-sm text-primary">Saved {savedFor}&apos;s responses.</p>
            </CardContent></Card>
          ) : null}

          <Card><CardContent className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="on-behalf-student" className={labelClass}>
                Student
              </Label>
              <OptionSelect
                id="on-behalf-student"
                options={[
                  { value: NO_STUDENT, label: "— pick a student to record —" },
                  ...available.map((learner) => ({
                    value: learner.student_id,
                    label: learner.full_name,
                  })),
                ]}
                value={selectedStudentId || NO_STUDENT}
                onValueChange={(value) =>
                  setSelectedStudentId(value === NO_STUDENT ? "" : value)
                }
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {available.length} of {learners.length} student{learners.length === 1 ? "" : "s"} left
              to record.
              {context.data.items.length === 0
                ? " No classwork items entered yet — you can still record per-objective scores."
                : ""}
            </p>
          </CardContent></Card>

          {selected ? (
            <Card><CardContent>
              <ResponseEntryForm
                key={selected.student_id}
                studentName={selected.full_name}
                items={context.data.items}
                objectives={context.data.objectives}
                questions={questions}
                onQuestionsChange={setQuestions}
                busy={enter.isPending}
                onSubmit={submit}
              />
              {enter.isError ? (
                <p className="mt-3 text-sm text-destructive">
                  {(enter.error as Error).message || "Could not save — please try again."}
                </p>
              ) : null}
            </CardContent></Card>
          ) : available.length === 0 && learners.length > 0 ? (
            <Card><CardContent>
              <p className="text-sm text-foreground">All students recorded. </p>
              <Link
                href={`/app/experiment-plans/${experimentId}`}
                className="text-sm font-semibold text-primary hover:underline"
              >
                ← Back to lesson preparation
              </Link>
            </CardContent></Card>
          ) : null}
        </>
      )}
    </main>
  );
}
