import type { ReactNode } from "react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Card, CardContent } from "@/shared/components/ui/card";
import { assertNever } from "@/shared/lib/assertNever";

import type { useManualPlanForm } from "../hooks/useManualPlanForm";
import type { ManualEntryLoad } from "../lib/manualEntryView";

import { CreateBar, IssuesCard } from "./ManualPlanFooter";
import { ExperimentLessonSection } from "./ManualPlanLessonCard";
import {
  EvaluationSummaryCard,
  IntroCard,
  ListFieldsCard,
  ObjectivesCard,
} from "./ManualPlanSections";

type ManualPlanForm = ReturnType<typeof useManualPlanForm>;

/** The page's single column. */
export function ManualPlanLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-8">{children}</div>;
}

/** The page's title, and the note that the lesson is fixed. */
export function ManualPlanHeading({ title }: { title: string }) {
  return (
    <header className="space-y-1">
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      <p className="text-xs text-muted-foreground">
        The lesson and its curriculum objective are fixed.
      </p>
    </header>
  );
}

function ErrorLine({ children }: { children: ReactNode }) {
  return <p className="text-sm text-destructive">{children}</p>;
}

/** What stands where the form will be while the lesson loads, or when it could not. */
function LessonNotice({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const createLabelFor = (experimentId: string | undefined) =>
  experimentId ? "Create plan & continue to freeze" : "Create draft plan";

function ManualPlanFields({
  form,
  experimentId,
  lesson,
}: {
  experimentId?: string;
  form: ManualPlanForm;
  lesson: Extract<ManualEntryLoad, { kind: "ready" }>["lesson"];
}) {
  const { draft, patch, issues } = form;
  const showIssues = Boolean(experimentId) && issues.length > 0;
  const createLabel = createLabelFor(experimentId);
  return (
    <>
      {experimentId && (
        <ExperimentLessonSection
          experimentId={experimentId}
          lesson={lesson}
          originalDocId={form.originalDocId}
          onImported={form.openExperimentPlan}
          onOriginalDoc={form.setOriginalDocId}
        />
      )}
      <IntroCard draft={draft} patch={patch} />
      <ObjectivesCard curriculumOptions={form.curriculumOptions} draft={draft} patch={patch} />
      <EvaluationSummaryCard draft={draft} patch={patch} />
      <ListFieldsCard draft={draft} patch={patch} />
      {showIssues && <IssuesCard issues={issues} />}
      {form.createError && <ErrorLine>{form.createError}</ErrorLine>}
      <CreateBar
        creating={form.creating}
        issues={issues}
        label={createLabel}
        onCreate={form.submit}
      />
    </>
  );
}

/** The lesson loading, the lesson failing to load, or the form for it. */
export function ManualPlanBody({
  load,
  form,
  experimentId,
}: {
  experimentId?: string;
  form: ManualPlanForm;
  load: ManualEntryLoad;
}) {
  switch (load.kind) {
    case "failed":
      return (
        <LessonNotice>
          <ErrorLine>Could not load that lesson.</ErrorLine>
        </LessonNotice>
      );
    case "loading":
      return (
        <LessonNotice>
          <ContentSkeleton label="Loading lesson" />
        </LessonNotice>
      );
    case "ready":
      return <ManualPlanFields experimentId={experimentId} form={form} lesson={load.lesson} />;
    default:
      return assertNever(load);
  }
}
