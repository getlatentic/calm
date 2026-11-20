import { Link } from "@/shared/router";
import { useQuery } from "@tanstack/react-query";

import { ClassTestText } from "@calm/react";
import { Card, CardContent } from "@/shared/components/ui/card";

import { useExperiment } from "../hooks/useExperiments";
import { getDiagnosticQuestions } from "../lib/api";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

/**
 * Researcher-facing READ-ONLY preview of the exit-ticket diagnostic the
 * students take. Renders the MCQ items grouped by lesson objective — same
 * data the student takes in `/learn/exit-assessment`, but without the
 * answer-capture controls and with all options visible (no answer key —
 * the diagnostic items don't carry answers in this payload).
 */
export function AssessmentPreviewPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id;

  const diagnosticQuery = useQuery({
    queryKey: ["diagnostic-questions", planVersionId],
    queryFn: () => getDiagnosticQuestions(planVersionId!),
    enabled: Boolean(planVersionId),
  });

  if (experimentQuery.isLoading || diagnosticQuery.isLoading) {
    return (
      <main className="w-full py-4">
        <Card><CardContent>
          <ContentSkeleton label="Loading exit assessment" />
        </CardContent></Card>
      </main>
    );
  }

  if (!experiment || !planVersionId) {
    return (
      <main className="w-full py-4">
        <Card><CardContent>
          <p className="text-sm text-muted-foreground">No experiment or lesson plan to preview.</p>
        </CardContent></Card>
      </main>
    );
  }

  if (diagnosticQuery.isError || !diagnosticQuery.data) {
    return (
      <main className="w-full py-4">
        <Card><CardContent className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">
            No exit assessment for this plan yet
          </h1>
          <p className="text-sm text-muted-foreground">
            The diagnostic items are derived once the lesson plan is approved.
          </p>
          <Link
            className="text-sm font-semibold text-primary hover:underline"
            href={`/research/experiments/${experimentId}`}
          >
            Back to Overview
          </Link>
        </CardContent></Card>
      </main>
    );
  }

  const diagnostic = diagnosticQuery.data;
  return (
    <main className="flex w-full flex-col gap-3 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Exit assessment · read only
          </p>
          <p className="text-sm text-muted-foreground">
            The MCQ items students take after the lesson. View only — answers are intentionally
            not shown (no answer key in this payload); the per-student responses live in the
            workflow row above.
          </p>
        </div>
        {diagnostic.subject || diagnostic.topic ? (
          <p className="text-xs text-muted-foreground">
            {[diagnostic.subject, diagnostic.topic, diagnostic.subtopic].filter(Boolean).join(" · ")}
          </p>
        ) : null}
      </div>

      {diagnostic.objectives.length === 0 ? (
        <Card><CardContent>
          <p className="text-sm text-muted-foreground">No items yet.</p>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {diagnostic.objectives.map((objective, objectiveIndex) => (
            <Card key={objective.lesson_objective_id}><CardContent className="space-y-3">
              <header className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Objective {objectiveIndex + 1}
                </p>
                <p className="text-sm font-semibold text-foreground">
                  {objective.objective_text ?? objective.lesson_objective_id}
                </p>
              </header>
              <ol className="space-y-3">
                {objective.items.map((item, itemIndex) => (
                  <li key={item.item_id} className="border-l-2 border-border pl-3">
                    <div className="flex items-baseline gap-2 text-sm text-foreground">
                      <span className="font-mono text-xs text-muted-foreground">
                        Q{itemIndex + 1}
                      </span>
                      <ClassTestText text={item.stem} />
                    </div>
                    <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                      {Object.entries(item.options).map(([key, value]) => (
                        <li key={key} className="flex gap-2">
                          <span className="font-semibold text-foreground">{key}.</span>
                          <ClassTestText text={value} />
                        </li>
                      ))}
                    </ul>
                    {item.difficulty ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Difficulty: {item.difficulty}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            </CardContent></Card>
          ))}
        </div>
      )}
    </main>
  );
}
