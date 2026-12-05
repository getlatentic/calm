import { Controller } from "react-hook-form";

import { CompactScoreField } from "./CompactScoreField";
import { H1_SCORE_OPTIONS, toggled } from "./h1Rating";
import { MajorIssueFlagField } from "./MajorIssueFlagField";
import { RatingComments } from "./RatingComments";
import { RatingSaveControls } from "./RatingSaveControls";
import { H1RatingModel } from "./useH1Rating";

type H1OpenModel = Extract<H1RatingModel, { kind: "open" }>;

function RatingGuidance({ notes }: { notes: string[] }) {
  return (
    <div className="space-y-2 border-l-2 border-border bg-muted px-3 py-2">
      {notes.map((note) => (
        <p key={note} className="text-sm leading-6 text-muted-foreground">
          {note}
        </p>
      ))}
    </div>
  );
}

function CriterionScores({ model }: { model: H1OpenModel }) {
  return (
    <div className="space-y-3">
      {model.criteria.map((criterion) => (
        <Controller
          key={criterion.criterionId}
          control={model.form.control}
          name={`rubric_scores.${criterion.criterionId}` as const}
          render={({ field }) => (
            <CompactScoreField
              label={criterion.label}
              options={H1_SCORE_OPTIONS}
              value={field.value}
              onChange={(nextValue) => field.onChange(nextValue)}
            />
          )}
        />
      ))}
    </div>
  );
}

type MajorIssueControlProps = {
  model: H1OpenModel;
  onChange: (next: string[]) => void;
  value: string[] | undefined;
};

function MajorIssueControl({ model, value, onChange }: MajorIssueControlProps) {
  const selected = value ?? [];
  const showOther = selected.includes("other");
  return (
    <MajorIssueFlagField
      flags={model.flags}
      otherProps={model.form.register("notes.major_issue_other")}
      selected={selected}
      showOther={showOther}
      onToggle={(key) => onChange(toggled(selected, key))}
    />
  );
}

function MajorIssues({ model }: { model: H1OpenModel }) {
  return (
    <Controller
      control={model.form.control}
      name="notes.major_issues"
      render={({ field }) => <MajorIssueControl model={model} value={field.value} onChange={field.onChange} />}
    />
  );
}

/**
 * The H1 rating form as a fill-height column: the fields scroll while the save
 * footer stays pinned below them, so the footer never covers a score button.
 */
export function H1OpenRating({ model, isSaving }: { isSaving: boolean; model: H1OpenModel }) {
  const { form } = model;
  const hasGuidance = model.guidance.length > 0;
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        void model.submit(event);
      }}
    >
      <div className="min-h-0 flex-1 space-y-4 p-4 min-[1200px]:overflow-y-auto">
        {hasGuidance && <RatingGuidance notes={model.guidance} />}
        <CriterionScores model={model} />
        <MajorIssues model={model} />
        <RatingComments
          concerns={form.register("notes.concerns")}
          recommendation={form.register("notes.recommendation")}
          strengths={form.register("notes.strengths")}
          summary={model.commentsSummary}
        />
      </div>
      <footer className="shrink-0 border-t border-border bg-card px-4 pt-3 pb-3">
        <div className="space-y-3">
          <RatingSaveControls
            canSave={model.canSave}
            footer={model.footer}
            isSaving={isSaving}
            onSaveAndOpenNext={() => {
              void model.submit();
            }}
          />
        </div>
      </footer>
    </form>
  );
}
