import { useMemo, useState } from "react";

import { Link } from "@/shared/router";

import { Card } from "@/shared/components/ui/card";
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

const labelClass = "text-[11px] font-semibold uppercase tracking-[0.14em] text-(--muted)";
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
  const learners = roster.data?.data ?? [];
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
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          Classwork results
        </p>
        <h1 className="text-2xl font-semibold text-(--ink)">Record results on behalf of students</h1>
        <p className="text-sm text-(--muted)">
          Enter what each student answered on the classwork. Their scores drive each
          student&apos;s personalised revision note — no student login needed.
        </p>
      </header>

      {loading ? (
        <Card size="lg">
          <p className="text-sm text-(--muted)">Loading the class…</p>
        </Card>
      ) : context.isError || !context.data ? (
        <Card size="lg">
          <p className="text-sm text-(--danger-ink)">Could not load this lesson&apos;s classwork.</p>
        </Card>
      ) : (
        <>
          {savedFor ? (
            <Card className="border border-(--accent)/40 bg-(--accent-soft)/40">
              <p className="text-sm text-(--accent-deep)">Saved {savedFor}&apos;s responses.</p>
            </Card>
          ) : null}

          <Card size="lg" className="space-y-3">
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
            <p className="text-xs text-(--muted)">
              {available.length} of {learners.length} student{learners.length === 1 ? "" : "s"} left
              to record.
              {context.data.items.length === 0
                ? " No classwork items entered yet — you can still record per-objective scores."
                : ""}
            </p>
          </Card>

          {selected ? (
            <Card size="lg">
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
                <p className="mt-3 text-sm text-(--danger-ink)">
                  {(enter.error as Error).message || "Could not save — please try again."}
                </p>
              ) : null}
            </Card>
          ) : available.length === 0 && learners.length > 0 ? (
            <Card size="lg">
              <p className="text-sm text-(--ink)">All students recorded. </p>
              <Link
                href={`/research/teacher/experiment-plans/${experimentId}`}
                className="text-sm font-semibold text-(--accent-deep) hover:underline"
              >
                ← Back to lesson preparation
              </Link>
            </Card>
          ) : null}
        </>
      )}
    </main>
  );
}
