import { Button } from "@/shared/components/ui/button";

/** Under a data table: which rows show out of how many, and the way to the other pages. */
export function DataTablePager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <nav aria-label="Pages" className="mt-auto flex shrink-0 items-center justify-between gap-3 pt-3 text-sm text-muted-foreground">
      <span className="whitespace-nowrap">
        {first}–{last} of {total}
      </span>
      <span className="flex items-center gap-3">
        <span className="hidden whitespace-nowrap sm:inline">
          Page {page} of {pages}
        </span>
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </span>
    </nav>
  );
}
