import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";

import {
  EXPERIMENT_HYPOTHESES,
  ExperimentFilters,
  ExperimentWorkspaceOption,
  Hypothesis,
} from "../lib/experiments";

type ExperimentFilterBarProps = {
  filters: ExperimentFilters;
  onChange: (next: ExperimentFilters) => void;
  onReset: () => void;
  workspaces: ExperimentWorkspaceOption[];
  lockedHypothesis?: Hypothesis;
};

/** A Select cannot hold an empty value, so "no filter" is this option and maps back to "". */
const ALL = "all";
const fromOption = (value: string) => (value === ALL ? "" : value);

/** Renders the researcher-facing experiment filters with label-driven fields. */
export function ExperimentFilterBar({
  filters,
  onChange,
  onReset,
  workspaces,
  lockedHypothesis,
}: ExperimentFilterBarProps) {
  const schools = Array.from(
    new Map(
      workspaces.map((workspace) => [
        workspace.school_id,
        {
          id: workspace.school_id,
          label: `${workspace.school_name} (${workspace.school_code})`,
        },
      ])
    ).values()
  );
  const filteredWorkspaces = filters.schoolId
    ? workspaces.filter((workspace) => workspace.school_id === filters.schoolId)
    : workspaces;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end">
        <Button variant="ghost" size="sm" onClick={onReset}>
          Reset
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          placeholder="Experiment code"
          value={filters.experimentCode ?? ""}
          onChange={(event) =>
            onChange({ ...filters, experimentCode: event.target.value })
          }
        />
        <Input
          placeholder="Search lesson, school, teacher"
          value={filters.query ?? ""}
          onChange={(event) => onChange({ ...filters, query: event.target.value })}
        />
        <OptionSelect
          aria-label="School"
          options={[
            { value: ALL, label: "All schools" },
            ...schools.map((school) => ({ value: school.id, label: school.label })),
          ]}
          value={filters.schoolId || ALL}
          onValueChange={(value) =>
            onChange({
              ...filters,
              schoolId: fromOption(value),
              teacherWorkspaceId: "",
            })
          }
        />
        <OptionSelect
          aria-label="Workspace"
          options={[
            { value: ALL, label: "All workspaces" },
            ...filteredWorkspaces.map((workspace) => ({
              value: workspace.teacher_workspace_id,
              label: workspace.workspace_name,
            })),
          ]}
          value={filters.teacherWorkspaceId || ALL}
          onValueChange={(value) =>
            onChange({ ...filters, teacherWorkspaceId: fromOption(value) })
          }
        />
        {!lockedHypothesis && (
          <OptionSelect
            aria-label="Hypothesis"
            options={[
              { value: ALL, label: "All hypotheses" },
              ...EXPERIMENT_HYPOTHESES.map((value) => ({ value, label: value })),
            ]}
            value={filters.hypothesis || ALL}
            onValueChange={(value) =>
              onChange({
                ...filters,
                hypothesis: fromOption(value) as ExperimentFilters["hypothesis"],
              })
            }
          />
        )}
        <Input
          placeholder="Status"
          value={filters.status ?? ""}
          onChange={(event) => onChange({ ...filters, status: event.target.value })}
        />
      </div>
    </div>
  );
}
