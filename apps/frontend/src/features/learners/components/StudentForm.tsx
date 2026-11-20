import { Controller, UseFormReturn } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  OptionSelect,
  type Option,
} from "@/shared/components/ui/option-select";
import { cn } from "@/shared/lib/utils";

import { LearnerFormState } from "../types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
} from "@/shared/components/ui/field";

type SelectField =
  | "class_id"
  | "field_of_study"
  | "trade_subject"
  | "language_level"
  | "pace_preference";

// A Select item cannot carry an empty value, so the "nothing chosen" option uses this one.
const NONE = "none";

function FormSelect({
  form,
  name,
  id,
  emptyLabel,
  options,
  onChange,
}: {
  form: UseFormReturn<LearnerFormState>;
  name: SelectField;
  id: string;
  emptyLabel: string;
  options: readonly Option[];
  onChange?: (value: string) => void;
}) {
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <OptionSelect
          id={id}
          options={[{ value: NONE, label: emptyLabel }, ...options]}
          value={field.value || NONE}
          onValueChange={(next) => {
            const value = next === NONE ? "" : next;
            if (onChange) onChange(value);
            else field.onChange(value);
          }}
        />
      )}
    />
  );
}

const asOptions = (values: string[]): Option[] =>
  values.map((value) => ({ value, label: value }));

type StudentFormProps = {
  form: UseFormReturn<LearnerFormState>;
  onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
  isBusy: boolean;
  selectedLearnerId: string | null;
  formError: string | null;
  classOptions: { value: string; label: string }[];
  fieldOptions: string[];
  tradeSubjects: string[];
  fieldsOfStudy: string[]; // keys
  toggleCoreSubject: (subject: string) => void;
  selectedCoreSubjects: string[];
  subjectSummary: string[];
  // Handlers for dynamic field updates
  onFieldOfStudyChange: (field: string) => void;
};

const LANGUAGE_LEVELS: Option[] = [
  { value: "simple", label: "Simple" },
  { value: "standard", label: "Standard" },
  { value: "advanced", label: "Advanced" },
];

const PACES: Option[] = [
  { value: "slow", label: "Slow" },
  { value: "standard", label: "Standard" },
  { value: "fast", label: "Fast" },
];

export function StudentForm({
  form,
  onSubmit,
  isBusy,
  selectedLearnerId,
  formError,
  classOptions,
  fieldOptions,
  tradeSubjects,
  fieldsOfStudy,
  toggleCoreSubject,
  selectedCoreSubjects,
  subjectSummary,
  onFieldOfStudyChange,
}: StudentFormProps) {
  "use no memo"; // react-hook-form 7 fills a registered input only when register() runs again on render.
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="shrink-0">
        <CardTitle>
          {selectedLearnerId ? "Edit learner" : "Add learner"}
        </CardTitle>
        <CardDescription>
          Subjects and how the learner likes to learn.
        </CardDescription>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 overflow-y-auto">
      <form onSubmit={onSubmit}>
        <div className="space-y-6">
          {/* Section: Basic Identity */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">
              Identity
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <Label htmlFor="learner-code">Learner ID (Code)</Label>
                <div className="relative">
                  <Input
                    id="learner-code"
                    {...form.register("code")}
                    readOnly
                    className="bg-muted cursor-not-allowed text-muted-foreground"
                  />
                  {!selectedLearnerId && (
                    <p className="text-[10px] text-muted-foreground mt-1 absolute right-2 top-2">
                      Auto-generated
                    </p>
                  )}
                </div>
              </Field>
              <Field>
                <Label htmlFor="learner-full-name">Full name</Label>
                <Input id="learner-full-name" {...form.register("full_name")} />
              </Field>
            </div>
          </div>

          {/* Section: Academic Classification */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">
              Academic Classification
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field>
                <Label htmlFor="learner-grade">Grade</Label>
                <Input id="learner-grade" {...form.register("grade")} />
              </Field>
              <Field>
                <Label htmlFor="learner-track">Track</Label>
                <Input id="learner-track" {...form.register("track")} />
              </Field>
              <Field>
                <Label htmlFor="learner-class">Class</Label>
                <FormSelect
                  form={form}
                  name="class_id"
                  id="learner-class"
                  emptyLabel="Select class"
                  options={classOptions}
                />
              </Field>
            </div>
          </div>

          {/* Section: Subject Selection */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">
              Subject Selection
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <Field>
                <Label htmlFor="learner-field-of-study">Field of study</Label>
                <FormSelect
                  form={form}
                  name="field_of_study"
                  id="learner-field-of-study"
                  emptyLabel="Select field"
                  options={asOptions(fieldsOfStudy)}
                  onChange={onFieldOfStudyChange}
                />
              </Field>
              <Field>
                <Label htmlFor="learner-trade-subject">Trade subject</Label>
                <FormSelect
                  form={form}
                  name="trade_subject"
                  id="learner-trade-subject"
                  emptyLabel="Select trade"
                  options={asOptions(tradeSubjects)}
                />
              </Field>
            </div>

            <Field>
              <Label>Field core subjects (pick 3)</Label>
              <div className="flex flex-wrap gap-2">
                {fieldOptions.length === 0 && (
                  <FieldDescription>
                    Choose a field of study to see options.
                  </FieldDescription>
                )}
                {fieldOptions.map((subject) => (
                  <Button
                    key={subject}
                    variant="outline"
                    aria-pressed={selectedCoreSubjects.includes(subject)}
                    className={cn(
                      "h-auto rounded-none px-3.5 py-1.5 font-normal",
                      selectedCoreSubjects.includes(subject) &&
                        "border-primary bg-accent text-primary hover:bg-accent",
                    )}
                    onClick={() => toggleCoreSubject(subject)}
                  >
                    {subject}
                  </Button>
                ))}
              </div>
            </Field>

            {/* Subject Mix Summary */}
            <Card size="sm" className="mt-4"><CardContent>
              <span>Subject mix</span>
              <strong>
                {subjectSummary.length
                  ? subjectSummary.join(" · ")
                  : "No subjects selected"}
              </strong>
            </CardContent></Card>
          </div>

          {/* Section: Personalization */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">
              Learning Personalization
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field>
                <Label htmlFor="learner-language-level">Language level</Label>
                <FormSelect
                  form={form}
                  name="language_level"
                  id="learner-language-level"
                  emptyLabel="Default"
                  options={LANGUAGE_LEVELS}
                />
              </Field>
              <Field>
                <Label htmlFor="learner-pace">Pace</Label>
                <FormSelect
                  form={form}
                  name="pace_preference"
                  id="learner-pace"
                  emptyLabel="Default"
                  options={PACES}
                />
              </Field>
              <Field>
                <Label htmlFor="learner-time-budget">Time budget (mins)</Label>
                <Input
                  id="learner-time-budget"
                  type="number"
                  {...form.register("time_budget_minutes")}
                />
              </Field>
            </div>
          </div>

          {formError && <FieldError>{formError}</FieldError>}
        </div>

        <div className="sticky bottom-0 bg-card py-4 mt-6 border-t border-border">
          <div className="flex justify-end gap-2 pt-4">
            <Button
              className="w-full md:w-auto"
              type="submit"
              disabled={isBusy}
            >
              {isBusy
                ? "Saving..."
                : selectedLearnerId
                  ? "Save changes"
                  : "Add learner"}
            </Button>
          </div>
        </div>
      </form>
      </CardContent>
    </Card>
  );
}
