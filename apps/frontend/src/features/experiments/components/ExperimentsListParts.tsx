import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Link } from "@/shared/router";

import type { Hypothesis } from "../lib/experiments";
import { ExperimentFilterBar } from "./ExperimentFilterBar";

type FilterBarProps = Parameters<typeof ExperimentFilterBar>[0];

export function NewExperimentLink() {
  return (
    <Link href="/research/experiments/new" className={buttonVariants()}>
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
  searchText: string;
  onSearch: (text: string) => void;
  filtersLabel: string;
  onOpenFilters: () => void;
}) {
  return (
    <>
      <Input
        aria-label="Search experiments"
        value={searchText}
        onChange={(event) => onSearch(event.target.value)}
        placeholder="Search lesson, school, teacher…"
        className="h-8 max-w-sm"
      />
      <Button variant="outline" size="sm" onClick={onOpenFilters}>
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
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lockedHypothesis: Hypothesis | undefined;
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
