import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";

import type { LearnerFilter } from "../lib/classLearnersQuery";
import { ORDER_LABEL, type LearnerOrder } from "../lib/learnerOrder";
import type { Standing } from "../types";
import { LearnerFilters } from "./LearnerFilters";

const SORT_OPTIONS = (Object.keys(ORDER_LABEL) as LearnerOrder[]).map((key) => ({
  value: key,
  label: `Sort: ${ORDER_LABEL[key].toLowerCase()}`,
}));

const SEARCH_FIELD = {
  type: "search",
  "aria-label": "Search learners",
  placeholder: "Search learners",
  className: "h-8 w-full sm:ml-auto sm:w-56",
} as const;

const SORT_SELECT = {
  "aria-label": "Sort",
  size: "sm",
  className: "w-auto",
  options: SORT_OPTIONS,
} as const;

type ListToolbarProps = {
  filter: {
    value: LearnerFilter;
    onChange: (next: LearnerFilter) => void;
    classSize: number;
    counts: Record<Standing, number> | undefined;
    notesToReview: number;
  };
  search: { value: string; onChange: (next: string) => void };
  sort: { value: LearnerOrder; onChange: (next: LearnerOrder) => void };
};

/** The class list's filter, search box and sort choice. */
export function ListToolbar({ filter, search, sort }: ListToolbarProps) {
  return (
    <>
      <LearnerFilters {...filter} />
      <Input
        {...SEARCH_FIELD}
        value={search.value}
        onChange={(event) => search.onChange(event.target.value)}
      />
      <OptionSelect
        {...SORT_SELECT}
        value={sort.value}
        onValueChange={(value) => sort.onChange(value as LearnerOrder)}
      />
    </>
  );
}
