import type { ReactNode } from "react";

import { Controller, type ControllerRenderProps } from "react-hook-form";

import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { Link } from "@/shared/router";

import type { NewExperimentForm, NewExperimentValues } from "../useNewExperimentForm";

import { lessonLabel, workspaceLabel } from "../newExperimentOptions";

type FormField = ControllerRenderProps<NewExperimentValues, keyof NewExperimentValues>;

const LABEL_CLASS = "text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground";

const WIDE_CHOICE_CLASS = "flex min-w-0 flex-col gap-2 md:col-span-2";
const NARROW_CHOICE_CLASS = "flex min-w-0 flex-col gap-2";

/** A labelled select: the step it belongs to above, the control below. */
function Choice({
  id,
  label,
  wide,
  children,
}: {
  children: ReactNode;
  id: string;
  label: string;
  wide?: boolean;
}) {
  const className = wide ? WIDE_CHOICE_CLASS : NARROW_CHOICE_CLASS;
  return (
    <div className={className}>
      <Label className={LABEL_CLASS} htmlFor={id}>
        {label}
      </Label>
      {children}
    </div>
  );
}

type ChoiceSpec = {
  disabled?: boolean;
  id: string;
  options: { label: string; value: string; }[];
  placeholder: string;
};

type ChoiceSelectProps = {
  field: FormField;
  /** Runs after the choice is stored, to clear the choices that depended on it. */
  onPicked?: () => void;
  spec: ChoiceSpec;
};

/** The select of one form field: shows nothing chosen for an empty value, stores what is picked. */
function ChoiceSelect({ spec, field, onPicked }: ChoiceSelectProps) {
  const selected = field.value || null;
  const pick = (value: string) => {
    field.onChange(value);
    onPicked?.();
  };
  return <OptionSelect {...spec} value={selected} onValueChange={pick} />;
}

/** Label of a step: later steps count down by one when the study is already chosen. */
const stepLabel = (step: number, name: string, studyIsPrefilled: boolean) =>
  `Step ${step - (studyIsPrefilled ? 1 : 0)} · ${name}`;

/** The study the experiment is filed under, chosen from the list of running studies. */
export function StudyChoice({ page }: { page: NewExperimentForm }) {
  const spec = {
    id: "new-experiment-study",
    placeholder: "Select study",
    options: page.studies.map((study) => ({
      value: study.investigation_id,
      label: `${study.title} (${study.investigation_code})`,
    })),
  };
  return (
    <Choice wide id="new-experiment-study" label="Step 1 · Study">
      <Controller
        control={page.form.control}
        name="investigation_id"
        render={({ field }) => (
          <ChoiceSelect field={field} spec={spec} />
        )}
      />
      <span className="text-xs text-muted-foreground">
        Every experiment belongs to a study.{" "}
        <Link className="font-semibold underline" href="/research/investigations/new">
          New study
        </Link>
      </span>
    </Choice>
  );
}

/** The study chosen beforehand, shown instead of the study select. */
export function ChosenStudy({ page }: { page: NewExperimentForm }) {
  const study = page.prefilledStudy;
  const title = study?.title ?? "(loading…)";
  const code = study?.investigation_code;
  return (
    <div className="md:col-span-2 flex flex-wrap items-baseline gap-2 border-l-2 border-primary bg-accent px-3 py-2 text-sm">
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Study</span>
      <span className="font-medium text-foreground">{title}</span>
      {code && <span className="font-mono text-xs text-muted-foreground">· {code}</span>}
      <input type="hidden" {...page.form.register("investigation_id")} />
    </div>
  );
}

/** The school, which narrows the workspaces on offer and clears the choices after it. */
export function SchoolChoice({ page }: { page: NewExperimentForm }) {
  const { form } = page;
  const spec = {
    id: "new-experiment-school",
    placeholder: "Select school",
    options: page.schools.map((school) => ({ value: school.id, label: school.label })),
  };
  const clearWorkspaceAndLesson = () => {
    form.setValue("teacher_workspace_id", "");
    form.setValue("lesson_period_id", "");
  };
  return (
    <Choice id="new-experiment-school" label={stepLabel(2, "School", page.studyIsPrefilled)}>
      <Controller
        control={form.control}
        name="school_id"
        render={({ field }) => (
          <ChoiceSelect field={field} spec={spec} onPicked={clearWorkspaceAndLesson} />
        )}
      />
    </Choice>
  );
}

/** The teacher's workspace within the school, which clears the lesson after it. */
export function WorkspaceChoice({ page }: { page: NewExperimentForm }) {
  const { form } = page;
  const spec = {
    id: "new-experiment-workspace",
    placeholder: "Select workspace",
    options: page.schoolWorkspaces.map((workspace) => ({
      value: workspace.teacher_workspace_id,
      label: workspaceLabel(workspace),
    })),
  };
  const clearLesson = () => form.setValue("lesson_period_id", "");
  return (
    <Choice id="new-experiment-workspace" label={stepLabel(3, "Workspace", page.studyIsPrefilled)}>
      <Controller
        control={form.control}
        name="teacher_workspace_id"
        render={({ field }) => (
          <ChoiceSelect field={field} spec={spec} onPicked={clearLesson} />
        )}
      />
    </Choice>
  );
}

/** The lesson to study, among those of the chosen workspace that carry a topic. */
export function LessonChoice({ page }: { page: NewExperimentForm }) {
  const spec = {
    id: "new-experiment-lesson",
    placeholder: page.workspaceHasNoLessons ? "No topic-bearing lessons" : "Select lesson",
    disabled: !page.workspaceId || page.workspaceHasNoLessons,
    options: page.lessons.map((lesson) => ({
      value: lesson.lesson_period_id,
      label: lessonLabel(lesson),
    })),
  };
  return (
    <Choice id="new-experiment-lesson" label={stepLabel(4, "Lesson", page.studyIsPrefilled)}>
      <Controller
        control={page.form.control}
        name="lesson_period_id"
        render={({ field }) => (
          <ChoiceSelect field={field} spec={spec} />
        )}
      />
    </Choice>
  );
}
