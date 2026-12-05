import type { ReactNode } from "react";

type Children = { children: ReactNode };

const EYEBROW = {
  wide: "text-xs font-semibold uppercase tracking-wide text-muted-foreground",
  wider: "text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground",
} as const;

export function Eyebrow({
  tracking = "wider",
  children,
}: Children & { tracking?: keyof typeof EYEBROW }) {
  return <p className={EYEBROW[tracking]}>{children}</p>;
}

const NOTE = {
  plain: "text-sm text-muted-foreground",
  italic: "text-sm italic text-muted-foreground",
} as const;

const SMALL_NOTE = {
  plain: "text-xs text-muted-foreground",
  italic: "text-xs italic text-muted-foreground",
} as const;

const noteStyle = (italic: boolean | undefined) => (italic ? "italic" : "plain");

export function Note({ italic, children }: Children & { italic?: boolean }) {
  return <p className={NOTE[noteStyle(italic)]}>{children}</p>;
}

export function SmallNote({ italic, children }: Children & { italic?: boolean }) {
  return <p className={SMALL_NOTE[noteStyle(italic)]}>{children}</p>;
}

export function ErrorNote({ children }: Children) {
  return <p className="text-sm text-destructive">{children}</p>;
}

export function CardHeading({ children }: Children) {
  return <h3 className="text-lg font-semibold text-foreground">{children}</h3>;
}

export function Emphasis({ children }: Children) {
  return <span className="font-semibold text-foreground">{children}</span>;
}

export function Bold({ children }: Children) {
  return <span className="font-semibold">{children}</span>;
}

export function EmptyNotice({ children }: Children) {
  return (
    <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
