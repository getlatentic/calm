const CLASS_NAME = {
  open: "shrink-0 text-muted-foreground transition-transform rotate-90",
  closed: "shrink-0 text-muted-foreground transition-transform ",
};

/** A small arrow that points right, and down once `open`. */
export function Chevron({ open }: { open: boolean }) {
  const className = CLASS_NAME[open ? "open" : "closed"];
  return (
    <svg aria-hidden="true" className={className} height="16" viewBox="0 0 16 16" width="16">
      <path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
