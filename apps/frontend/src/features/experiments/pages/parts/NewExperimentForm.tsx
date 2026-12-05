import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { numbered } from "@/shared/lib/numbered";
import { Link } from "@/shared/router";

import type { NewExperimentForm as PageState } from "../useNewExperimentForm";

import {
  STEPS_PREFILLED_STUDY,
  STEPS_WITH_STUDY,
} from "../newExperimentOptions";
import {
  ChosenStudy,
  LessonChoice,
  SchoolChoice,
  StudyChoice,
  WorkspaceChoice,
} from "./NewExperimentFields";
import { Panel } from "./Panel";
import { ErrorText, Eyebrow, TextLink } from "./Text";

/** The page around the new-experiment form. */
export function NewExperimentLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10">{children}</main>;
}

/** The chosen study when one was passed in; otherwise the select that picks it. */
function StudyField({ page }: { page: PageState }) {
  if (page.studyIsPrefilled) return <ChosenStudy page={page} />;
  return <StudyChoice page={page} />;
}

function StepCards({ steps }: { steps: string[] }) {
  const columns = steps.length === STEPS_PREFILLED_STUDY.length ? "md:grid-cols-4" : "md:grid-cols-5";
  return (
    <ol className={`grid gap-3 ${columns}`}>
      {numbered(steps).map(({ item: step, number }) => (
        <li key={step}>
          <Panel size="sm">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Step {number}
            </p>
            <p className="mt-2 text-sm font-semibold text-foreground">{step}</p>
          </Panel>
        </li>
      ))}
    </ol>
  );
}

function LessonNote({ noLessons }: { noLessons: boolean }) {
  if (noLessons) {
    return (
      <ErrorText className="md:col-span-2">
        This workspace&apos;s scheme of work has no lessons with a topic yet — nothing to
        study. Pick a workspace with a mapped curriculum (e.g. a JSS1 Mathematics research
        class), or map subtopics to its scheme of work in{" "}
        <Link className="font-semibold underline" href="/admin/schools">
          Setup
        </Link>
        .
      </ErrorText>
    );
  }
  return (
    <p className="text-xs text-muted-foreground md:col-span-2">
      The experiment is created against this lesson. The assigned teacher then authors and
      freezes the experiment&apos;s own plan — that freeze triggers C0–C3.
    </p>
  );
}

/** The numbered steps of creating an experiment, and the form that carries them out. */
export function NewExperimentForm({ page }: { page: PageState }) {
  const steps = page.studyIsPrefilled ? STEPS_PREFILLED_STUDY : STEPS_WITH_STUDY;
  const cannotCreate = !page.canCreate;
  return (
    <Panel className="space-y-5">
      <StepCards steps={steps} />
      <form className="grid gap-4 md:grid-cols-2" onSubmit={(event) => {
          void page.submit(event);
        }}>
        <StudyField page={page} />
        <SchoolChoice page={page} />
        <WorkspaceChoice page={page} />
        <LessonChoice page={page} />
        <LessonNote noLessons={page.workspaceHasNoLessons} />
        {page.createError && <ErrorText className="md:col-span-2">{page.createError}</ErrorText>}
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button disabled={cannotCreate} isLoading={page.creating} type="submit">
            Create experiment
          </Button>
          <TextLink href="/research">Back to research</TextLink>
        </div>
      </form>
    </Panel>
  );
}

/** The title of the new-experiment page and what it asks of the researcher. */
export function NewExperimentHeader() {
  return (
    <header className="space-y-3">
      <Eyebrow>New experiment</Eyebrow>
      <h1 className="text-4xl font-semibold tracking-tight text-foreground">
        Create a lesson-scoped experiment container.
      </h1>
      <p className="text-base leading-relaxed text-muted-foreground">
        Pick the lesson to study — no plan needed up front. The assigned teacher authors + freezes
        the experiment&apos;s own plan next; hypothesis choice (H1 / H2) happens later in the lab.
      </p>
    </header>
  );
}
