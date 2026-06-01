"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useMutation, useQuery } from "@tanstack/react-query";

import { Button } from "@/shared/components/ui/Button";

import {
  createBuildJob,
  createLearnerPlan,
  getExitAssessmentQuestions,
  listLessons,
  submitExitAssessment,
} from "@/features/student/exitAssessment/api";
import type {
  ExitAssessmentItemResponse,
  ExitAssessmentObjectiveSurvey,
  SignalLevel,
} from "@/features/student/exitAssessment/types";
import { useStudentAuth } from "@/features/student/context/StudentContext";

type Step = "select" | "assess" | "generated";
type ItemKey = string; // `${objectiveId}#${index}`

const SIGNALS: SignalLevel[] = ["low", "medium", "high"];

function field(objectiveId: string, index: number): ItemKey {
  return `${objectiveId}#${index}`;
}

export default function StudentExitAssessmentPage() {
  const { student } = useStudentAuth();
  const [step, setStep] = useState<Step>("select");
  const [planVersionId, setPlanVersionId] = useState<string | null>(null);
  const [correctByItem, setCorrectByItem] = useState<Record<ItemKey, boolean>>({});
  const [confidence, setConfidence] = useState<Record<string, SignalLevel>>({});
  const [difficulty, setDifficulty] = useState<Record<string, SignalLevel>>({});
  const [diagnosticId, setDiagnosticId] = useState<string | null>(null);
  const [artefactId, setArtefactId] = useState<string | null>(null);

  const lessonsQuery = useQuery({
    queryKey: ["exitAssessmentLessons", student?.grade],
    queryFn: () => listLessons(student?.grade, "Mathematics"),
    enabled: Boolean(student) && step === "select",
  });

  const questionsQuery = useQuery({
    queryKey: ["exitAssessmentQuestions", planVersionId],
    queryFn: () => getExitAssessmentQuestions(planVersionId as string),
    enabled: Boolean(planVersionId) && step === "assess",
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const questions = questionsQuery.data;
      if (!student || !planVersionId || !questions) throw new Error("missing inputs");
      const itemResponses: ExitAssessmentItemResponse[] = [];
      const survey: ExitAssessmentObjectiveSurvey[] = [];
      for (const objective of questions.objectives) {
        objective.items.forEach((item, index) => {
          itemResponses.push({
            lesson_objective_id: objective.lesson_objective_id,
            item_id: item.item_id,
            is_correct: Boolean(correctByItem[field(objective.lesson_objective_id, index)]),
          });
        });
        survey.push({
          lesson_objective_id: objective.lesson_objective_id,
          confidence: confidence[objective.lesson_objective_id] ?? "medium",
          perceived_difficulty: difficulty[objective.lesson_objective_id] ?? "medium",
        });
      }
      return submitExitAssessment({
        student_id: student.student_id,
        plan_version_id: planVersionId,
        item_responses: itemResponses,
        survey,
      });
    },
    onSuccess: (data) => setDiagnosticId(data.diagnostic_id),
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      if (!student || !planVersionId || !diagnosticId) throw new Error("missing inputs");
      const plan = await createLearnerPlan(student.student_id, planVersionId, diagnosticId);
      const job = await createBuildJob(planVersionId, plan.artefact_plan_id);
      return job;
    },
    onSuccess: (job) => {
      setArtefactId(job.artefact_id ?? null);
      setStep("generated");
    },
  });

  const perObjectiveScore = useMemo(() => {
    const out: Record<string, { score: number; max: number }> = {};
    for (const objective of questionsQuery.data?.objectives ?? []) {
      const tally = { score: 0, max: objective.items.length };
      objective.items.forEach((_item, index) => {
        if (correctByItem[field(objective.lesson_objective_id, index)]) tally.score += 1;
      });
      out[objective.lesson_objective_id] = tally;
    }
    return out;
  }, [questionsQuery.data, correctByItem]);

  if (!student) {
    return (
      <main className="mx-auto flex min-h-screen max-w-[40rem] flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-2xl font-semibold text-(--ink)">Exit assessment</h1>
        <p className="text-(--muted)">Please sign in to continue.</p>
        <Link href="/student"><Button variant="primary">Go to sign in</Button></Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[52rem] p-6 md:p-8">
      <header className="mb-6">
        <p className="text-sm uppercase tracking-wide text-(--accent-deep)">Post-class check</p>
        <h1 className="text-2xl font-semibold text-(--ink)">Exit assessment & survey</h1>
        <p className="text-(--muted)">{student.full_name} · {student.grade}</p>
      </header>

      {step === "select" && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-(--ink)">Pick the lesson you just finished</h2>
          {lessonsQuery.isLoading && <p className="text-(--muted)">Loading lessons…</p>}
          {lessonsQuery.data?.length === 0 && (
            <p className="text-(--muted)">No lessons available yet.</p>
          )}
          <ul className="flex flex-col gap-2">
            {(lessonsQuery.data ?? []).map((lesson) => (
              <li key={lesson.version_id}>
                <button
                  type="button"
                  onClick={() => {
                    setPlanVersionId(lesson.version_id);
                    setStep("assess");
                  }}
                  className="w-full rounded-2xl border border-(--line) bg-(--surface) p-4 text-left transition hover:border-(--accent)"
                >
                  <span className="font-medium text-(--ink)">
                    {lesson.subject}{lesson.week ? ` · Week ${lesson.week}` : ""}
                  </span>
                  <span className="block text-sm text-(--muted)">{lesson.version_id}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === "assess" && (
        <section className="flex flex-col gap-6">
          {questionsQuery.isLoading && <p className="text-(--muted)">Loading questions…</p>}
          {questionsQuery.data?.objectives.map((objective) => (
            <article
              key={objective.lesson_objective_id}
              className="rounded-2xl border border-(--line) bg-(--surface) p-5"
            >
              <h3 className="mb-3 font-semibold text-(--ink)">
                {objective.objective_text ?? objective.lesson_objective_id}
              </h3>
              <ul className="flex flex-col gap-3">
                {objective.items.map((item, index) => {
                  const key = field(objective.lesson_objective_id, index);
                  const correct = Boolean(correctByItem[key]);
                  return (
                    <li key={key} className="rounded-xl bg-(--accent-soft)/40 p-3">
                      <p className="text-sm text-(--ink)">{item.question ?? "(question)"}</p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setCorrectByItem((s) => ({ ...s, [key]: true }))}
                          className={`rounded-full border px-3 py-1 text-sm ${correct ? "border-(--accent) bg-(--accent) text-white" : "border-(--line) text-(--muted)"}`}
                        >
                          I got it right
                        </button>
                        <button
                          type="button"
                          onClick={() => setCorrectByItem((s) => ({ ...s, [key]: false }))}
                          className={`rounded-full border px-3 py-1 text-sm ${!correct ? "border-(--accent-deep) bg-(--accent-deep) text-white" : "border-(--line) text-(--muted)"}`}
                        >
                          I got it wrong
                        </button>
                      </div>
                    </li>
                  );
                })}
                {objective.items.length === 0 && (
                  <li className="text-sm text-(--muted)">No practice items for this objective.</li>
                )}
              </ul>
              <div className="mt-4 flex flex-wrap gap-4">
                <label className="flex flex-col text-sm text-(--muted)">
                  How confident did you feel?
                  <select
                    value={confidence[objective.lesson_objective_id] ?? "medium"}
                    onChange={(e) =>
                      setConfidence((s) => ({
                        ...s,
                        [objective.lesson_objective_id]: e.target.value as SignalLevel,
                      }))
                    }
                    className="mt-1 rounded-xl border border-(--line) bg-(--surface) px-3 py-2 text-(--ink)"
                  >
                    {SIGNALS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="flex flex-col text-sm text-(--muted)">
                  How hard was it?
                  <select
                    value={difficulty[objective.lesson_objective_id] ?? "medium"}
                    onChange={(e) =>
                      setDifficulty((s) => ({
                        ...s,
                        [objective.lesson_objective_id]: e.target.value as SignalLevel,
                      }))
                    }
                    className="mt-1 rounded-xl border border-(--line) bg-(--surface) px-3 py-2 text-(--ink)"
                  >
                    {SIGNALS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
              </div>
            </article>
          ))}

          {!diagnosticId ? (
            <Button
              variant="primary"
              onClick={() => submitMutation.mutate()}
              disabled={submitMutation.isPending || !questionsQuery.data?.objectives.length}
            >
              {submitMutation.isPending ? "Submitting…" : "Submit my answers"}
            </Button>
          ) : (
            <div className="rounded-2xl border border-(--line) bg-(--surface) p-5">
              <p className="font-medium text-(--ink)">Recorded ✓</p>
              <ul className="my-2 text-sm text-(--muted)">
                {Object.entries(perObjectiveScore).map(([oid, s]) => (
                  <li key={oid}>{oid}: {s.score}/{s.max} correct</li>
                ))}
              </ul>
              <Button
                variant="primary"
                onClick={() => generateMutation.mutate()}
                disabled={generateMutation.isPending}
              >
                {generateMutation.isPending ? "Building your pack…" : "Generate my personalised study pack"}
              </Button>
            </div>
          )}
          {(submitMutation.isError || generateMutation.isError) && (
            <p className="text-(--accent-deep)">Something went wrong. Please try again.</p>
          )}
        </section>
      )}

      {step === "generated" && (
        <section className="flex flex-col items-start gap-4 rounded-2xl border border-(--line) bg-(--surface) p-6">
          <h2 className="text-lg font-semibold text-(--ink)">Your personalised study pack is ready 🎉</h2>
          <p className="text-(--muted)">
            It was tailored to how you did on each objective in this lesson.
          </p>
          <div className="flex gap-3">
            {artefactId && (
              <Link href={`/student/pack-runner?artefactId=${artefactId}`}>
                <Button variant="primary">Open my study pack</Button>
              </Link>
            )}
            <Link href="/student"><Button variant="ghost">Back to my lessons</Button></Link>
          </div>
        </section>
      )}
    </main>
  );
}
