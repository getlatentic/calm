import { Link } from "@/shared/router";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

/**
 * One row of the rater's unified work queue. `type` is a plain-language task
 * label ("Revision note review", "Learner comparison", "Source check") — never a
 * hypothesis id or condition code, which would unblind the study design.
 */
export type RaterWorkItem = {
  id: string;
  /** Primary label shown to the rater (packet code or item description). */
  code: string;
  type: string;
  done: boolean;
  href: string;
};

const StatusChip = ({ done }: { done: boolean }) => (
  <span
    className={`rounded-none px-2.5 py-1 text-xs font-semibold ${
      done
        ? "bg-[color:var(--accent-soft)] text-[color:var(--accent-deep)]"
        : "bg-white text-[color:var(--muted)]"
    }`}
  >
    {done ? "Completed" : "To rate"}
  </span>
);

/**
 * Renders the rater's full queue as ONE flat table across every task type, items
 * still to rate first. Each row opens its item directly.
 */
export function RaterWorkQueueTable({ items }: { items: RaterWorkItem[] }) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-[color:var(--muted)]">
        Nothing is ready for review yet. Items appear here once a researcher assigns
        work to you.
      </p>
    );
  }

  const ordered = [...items.filter((item) => !item.done), ...items.filter((item) => item.done)];

  return (
    <div className="overflow-x-auto">
      <Table className="w-full border-separate border-spacing-y-2 text-left text-sm">
        <TableHeader>
          <TableRow className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
            <TableHead className="px-3 py-1">Item</TableHead>
            <TableHead className="px-3 py-1">Type</TableHead>
            <TableHead className="px-3 py-1">Status</TableHead>
            <TableHead className="px-3 py-1 text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ordered.map((item) => (
            <TableRow key={`${item.type}-${item.id}`} className="rounded-2xl bg-(--surface)">
              <TableCell className="max-w-[22rem] truncate px-3 py-3 font-semibold text-[color:var(--ink)]">
                {item.code}
              </TableCell>
              <TableCell className="px-3 py-3 text-[color:var(--muted)]">{item.type}</TableCell>
              <TableCell className="px-3 py-3">
                <StatusChip done={item.done} />
              </TableCell>
              <TableCell className="px-3 py-3 text-right">
                <Link
                  className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
                  href={item.href}
                >
                  {item.done ? "Review" : "Open"}
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
