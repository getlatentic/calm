import { Button } from "@/shared/components/ui/button";

/** Under a data table: which rows show out of how many, and the way to the other pages. */
export function DataTablePager({
  page,
  pageSize,
  total,
  onPage,
}: {
  onPage: (page: number) => void;
  page: number;
  pageSize: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const isFirstPage = page <= 1;
  const isLastPage = page >= pages;
  const previousPage = page - 1;
  const nextPage = page + 1;
  return (
    <nav
      aria-label="Pages"
      className="mt-auto flex shrink-0 items-center justify-between gap-3 pt-3 text-sm text-muted-foreground"
    >
      <span className="whitespace-nowrap">
        {first}–{last} of {total}
      </span>
      <span className="flex items-center gap-3">
        <span className="hidden whitespace-nowrap sm:inline">
          Page {page} of {pages}
        </span>
        <Button disabled={isFirstPage} size="sm" variant="outline" onClick={() => onPage(previousPage)}>
          Previous
        </Button>
        <Button disabled={isLastPage} size="sm" variant="outline" onClick={() => onPage(nextPage)}>
          Next
        </Button>
      </span>
    </nav>
  );
}
