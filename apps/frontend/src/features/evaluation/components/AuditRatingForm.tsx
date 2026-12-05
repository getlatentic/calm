import { type Control, Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";

import {
  AUDIT_SCORE_OPTIONS,
  type AuditFormValues,
  auditSaveCopy,
  chosenScore,
  isAuditComplete,
  toAuditSaveRequest,
} from "../services/auditRating";
import { SourceAuditItemDetail, SourceAuditRatingSaveRequest } from "../types";
import { CompactScoreField } from "./CompactScoreField";

type AuditRatingFormProps = {
  detail: SourceAuditItemDetail;
  isSaving: boolean;
  onSubmit: (payload: SourceAuditRatingSaveRequest) => Promise<void>;
};

function CriterionFields({ criteria, control }: { control: Control<AuditFormValues>; criteria: SourceAuditItemDetail["criteria"]; }) {
  return criteria.map((criterion) => (
    <Controller
      key={criterion.criterion_id}
      control={control}
      name={criterion.criterion_id as keyof AuditFormValues}
      render={({ field }) => (
        <CompactScoreField
          description={criterion.description}
          label={criterion.label}
          options={AUDIT_SCORE_OPTIONS}
          value={chosenScore(field.value)}
          onChange={(nextValue) => field.onChange(Number(nextValue))}
        />
      )}
    />
  ));
}

function SaveRow({ copy, isSaving }: { copy: ReturnType<typeof auditSaveCopy>; isSaving: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground">
        {copy.hint}
      </p>
      <Button disabled={copy.saveDisabled} isLoading={isSaving} size="sm" type="submit">
        {copy.saveLabel}
      </Button>
    </div>
  );
}

/** Renders the four 0/1/2 source-grounding criteria + an optional recommendation for one audit item. */
export function AuditRatingForm({ detail, isSaving, onSubmit }: AuditRatingFormProps) {
  const existing = detail.existing_rating;
  const form = useForm<AuditFormValues>({
    mode: "onChange",
    defaultValues: {
      source_relevance: existing?.source_relevance,
      support_sufficiency: existing?.support_sufficiency,
      faithfulness: existing?.faithfulness,
      scope_correctness: existing?.scope_correctness,
      recommendation: "",
    },
  });
  const values = useWatch({ control: form.control });
  const complete = isAuditComplete(values);
  const copy = auditSaveCopy(complete, Boolean(existing));
  const submit = form.handleSubmit(async (entered) => {
    if (!complete) {
      return;
    }
    await onSubmit(toAuditSaveRequest(entered));
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        void submit(event);
      }}
    >
      <CriterionFields control={form.control} criteria={detail.criteria} />

      <Textarea
        className="min-h-20"
        placeholder="Optional recommendation (e.g. how to improve the excerpt)"
        {...form.register("recommendation")}
      />

      <SaveRow copy={copy} isSaving={isSaving} />
    </form>
  );
}
