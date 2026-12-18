import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";

import type { LearnerFilter } from "../lib/classLearnersQuery";
import type { Standing } from "../types";

import { type LearnerOrder, ORDER_LABEL } from "../lib/learnerOrder";
import { LearnerFilters } from "./LearnerFilters";

const SORT_OPTIONS = (Object.keys(ORDER_LABEL) as LearnerOrder[]).map((key) => ({
  value: key,
  label: `Sort: ${ORDER_LABEL[key].toLowerCase()}`,
}));

const SEARCH_FIELD = {
  type: "search",
  "aria-label": "Search learners",
  placeholder: "Search",
  className: "h-8 min-w-0 flex-1 sm:ml-auto sm:w-56 sm:flex-none",
} as const;

const SORT_SELECT = {
  "aria-label": "Sort",
  size: "sm",
  className: "w-auto shrink-0",
  options: SORT_OPTIONS,
} as const;

type ListToolbarProps = {
  filter: {
    classSize: number;
    counts: Record<Standing, number> | undefined;
    notesToReview: number;
    onChange: (next: LearnerFilter) => void;
    value: LearnerFilter;
  };
  search: { onChange: (next: string) => void; value: string };
  sort: { onChange: (next: LearnerOrder) => void; value: LearnerOrder };
};

/** The class list's filter, search box and sort choice. */
export function ListToolbar({ filter, search, sort }: ListToolbarProps) {
  return (
    <>
      <LearnerFilters {...filter} />
      <div className="flex w-full items-center gap-2 sm:contents">
        <Input {...SEARCH_FIELD} value={search.value} onChange={(event) => search.onChange(event.target.value)} />
        <OptionSelect
          {...SORT_SELECT}
          value={sort.value}
          onValueChange={(value) => sort.onChange(value as LearnerOrder)}
        />
      </div>
    </>
  );
}
