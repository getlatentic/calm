import { cn } from "@/shared/lib/utils";

/** A right-pointing arrow head; callers rotate it to show open and closed. */
export function Chevron({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      aria-hidden="true"
      className={cn("shrink-0 text-muted-foreground", className)}
    >
      <path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
