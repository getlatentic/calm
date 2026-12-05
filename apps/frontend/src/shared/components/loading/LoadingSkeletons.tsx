import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";

const LINE_WIDTHS = ["w-full", "w-11/12", "w-4/6", "w-5/6"];

const lineWidth = (line: number) => LINE_WIDTHS[line % LINE_WIDTHS.length];

/** Grey lines where a block of content will be. Screen readers hear the label, not the lines. */
export function ContentSkeleton({
  label,
  lines = 3,
  className,
}: {
  className?: string;
  label: string;
  lines?: number;
}) {
  return (
    <div aria-label={label} className={cn("flex w-full flex-col gap-2.5 py-1", className)} role="status">
      {Array.from({ length: lines }, (_, line) => (
        <Skeleton key={line} aria-hidden="true" className={cn("h-4", lineWidth(line))} />
      ))}
    </div>
  );
}

/** A page's shape while it loads: its title, a line under it, and a block for its body. */
export function PageSkeleton({ label, className }: { className?: string; label: string; }) {
  return (
    <div aria-label={label} className={cn("flex w-full flex-col gap-6", className)} role="status">
      <div aria-hidden="true" className="flex flex-col gap-2">
        <Skeleton className="h-7 w-56 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton aria-hidden="true" className="h-56 w-full rounded-lg" />
    </div>
  );
}
