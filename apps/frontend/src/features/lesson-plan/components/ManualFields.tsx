import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

const LABEL =
  "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

/** The small uppercase name of a block of a manual form. */
export function FieldLabel({ children }: { children: ReactNode }) {
  return <p className={LABEL}>{children}</p>;
}

/** The name of a field that sits inside a `LabelledField`. */
export function FieldName({ children }: { children: ReactNode }) {
  return <span className={LABEL}>{children}</span>;
}

/** The name of a field that is a control of its own, joined to it by id. */
export function FieldLabelFor({ htmlFor, children }: { children: ReactNode; htmlFor: string; }) {
  return (
    <label className={LABEL} htmlFor={htmlFor}>
      {children}
    </label>
  );
}

/** A name and its control, one under the other. */
export function Field({ children }: { children: ReactNode }) {
  return <div className="space-y-1">{children}</div>;
}

/** A field whose whole box is its label, so a click on the name focuses the control. */
export function LabelledField({ children }: { children: ReactNode }) {
  return <label className="block space-y-1">{children}</label>;
}

/** Fields side by side on a wide screen, one under the other on a narrow one. */
export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>;
}

const SPACING = {
  1: "space-y-1",
  2: "space-y-2",
  3: "space-y-3",
  4: "space-y-4",
  5: "space-y-5",
} as const;

/** One card of the manual form, its fields a fixed space apart. */
export function ManualCard({
  spacing,
  children,
}: {
  children: ReactNode;
  spacing: keyof typeof SPACING;
}) {
  return (
    <Card>
      <CardContent className={SPACING[spacing]}>{children}</CardContent>
    </Card>
  );
}
