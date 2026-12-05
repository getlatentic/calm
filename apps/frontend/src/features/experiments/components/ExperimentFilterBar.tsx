import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { experimentFilterFields, fromOption } from "../lib/experimentFilterOptions";
import { ExperimentFilters, ExperimentWorkspaceOption, Hypothesis } from "../lib/experiments";
import { Stack } from "./ExperimentLayout";

type ExperimentFilterBarProps = {
  filters: ExperimentFilters;
  lockedHypothesis?: Hypothesis;
  onChange: (next: ExperimentFilters) => void;
  onReset: () => void;
  workspaces: ExperimentWorkspaceOption[];
};

function ResetRow({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex items-center justify-end">
      <Button size="sm" variant="ghost" onClick={onReset}>
        Reset
      </Button>
    </div>
  );
}

function FilterGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}

type FilterFields = ReturnType<typeof experimentFilterFields>;

type FilterSelectProps = {
  fields: FilterFields;
  filters: ExperimentFilters;
  onChange: (next: ExperimentFilters) => void;
};

function TextFilter({
  placeholder,
  value,
  onValue,
}: {
  onValue: (text: string) => void;
  placeholder: string;
  value: string;
}) {
  return <Input placeholder={placeholder} value={value} onChange={(event) => onValue(event.target.value)} />;
}

function SchoolSelect({ filters, fields, onChange }: FilterSelectProps) {
  return (
    <OptionSelect
      aria-label="School"
      options={fields.schoolOptions}
      value={fields.schoolValue}
      onValueChange={(value) => onChange({ ...filters, schoolId: fromOption(value), teacherWorkspaceId: "" })}
    />
  );
}

function WorkspaceSelect({ filters, fields, onChange }: FilterSelectProps) {
  return (
    <OptionSelect
      aria-label="Workspace"
      options={fields.workspaceOptions}
      value={fields.workspaceValue}
      onValueChange={(value) => onChange({ ...filters, teacherWorkspaceId: fromOption(value) })}
    />
  );
}

function HypothesisSelect({ filters, fields, onChange }: FilterSelectProps) {
  return (
    <OptionSelect
      aria-label="Hypothesis"
      options={fields.hypothesisOptions}
      value={fields.hypothesisValue}
      onValueChange={(value) =>
        onChange({ ...filters, hypothesis: fromOption(value) as ExperimentFilters["hypothesis"] })
      }
    />
  );
}

/** Renders the researcher-facing experiment filters with label-driven fields. */
export function ExperimentFilterBar({
  filters,
  onChange,
  onReset,
  workspaces,
  lockedHypothesis,
}: ExperimentFilterBarProps) {
  const fields = experimentFilterFields(filters, workspaces);
  const showHypothesis = !lockedHypothesis;
  const selectProps = { filters, fields, onChange };

  return (
    <Stack gap={3}>
      <ResetRow onReset={onReset} />
      <FilterGrid>
        <TextFilter
          placeholder="Experiment code"
          value={fields.experimentCode}
          onValue={(experimentCode) => onChange({ ...filters, experimentCode })}
        />
        <TextFilter
          placeholder="Search lesson, school, teacher"
          value={fields.query}
          onValue={(query) => onChange({ ...filters, query })}
        />
        <SchoolSelect {...selectProps} />
        <WorkspaceSelect {...selectProps} />
        {showHypothesis && <HypothesisSelect {...selectProps} />}
        <TextFilter
          placeholder="Status"
          value={fields.status}
          onValue={(status) => onChange({ ...filters, status })}
        />
      </FilterGrid>
    </Stack>
  );
}
