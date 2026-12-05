import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Link } from "@/shared/router";

import type { Hypothesis } from "../lib/experiments";

import { ExperimentFilterBar } from "./ExperimentFilterBar";

type FilterBarProps = Parameters<typeof ExperimentFilterBar>[0];

export function NewExperimentLink() {
  return (
    <Link className={buttonVariants()} href="/research/experiments/new">
      New experiment
    </Link>
  );
}

/** The search box and the button that opens the filters. */
export function ExperimentsToolbar({
  searchText,
  onSearch,
  filtersLabel,
  onOpenFilters,
}: {
  filtersLabel: string;
  onOpenFilters: () => void;
  onSearch: (text: string) => void;
  searchText: string;
}) {
  return (
    <>
      <Input
        aria-label="Search experiments"
        className="h-8 max-w-sm"
        placeholder="Search lesson, school, teacher…"
        value={searchText}
        onChange={(event) => onSearch(event.target.value)}
      />
      <Button size="sm" variant="outline" onClick={onOpenFilters}>
        Filters{filtersLabel}
      </Button>
    </>
  );
}

/** The filters, in a dialog. */
export function ExperimentFiltersDialog({
  open,
  onOpenChange,
  lockedHypothesis,
  ...bar
}: Pick<FilterBarProps, "filters" | "onChange" | "onReset" | "workspaces"> & {
  lockedHypothesis: Hypothesis | undefined;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Filter experiments</DialogTitle>
        </DialogHeader>
        <ExperimentFilterBar {...bar} lockedHypothesis={lockedHypothesis} />
      </DialogContent>
    </Dialog>
  );
}
