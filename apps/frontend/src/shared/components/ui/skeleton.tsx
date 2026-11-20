import { cn } from "@/shared/lib/utils";

/** shadcn's Skeleton: a quiet block standing in for content still loading. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" className={cn("animate-pulse rounded-md bg-(--sunken)", className)} {...props} />;
}

export { Skeleton };
