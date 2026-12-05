import type { ReactNode } from "react";

import { Eyebrow } from "./ExperimentText";

export function StatTile({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <div className="rounded-2xl border border-border bg-white p-4">
      <Eyebrow tracking="wide">{label}</Eyebrow>
      {children}
    </div>
  );
}

export function StatValue({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-2xl font-semibold text-foreground">{children}</p>;
}

export function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <StatTile label={label}>
      <StatValue>{value}</StatValue>
    </StatTile>
  );
}

const COLUMNS = { 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" } as const;

export function TileGrid({
  columns = 3,
  children,
}: {
  children: ReactNode;
  columns?: keyof typeof COLUMNS;
}) {
  return <div className={`grid gap-3 ${COLUMNS[columns]}`}>{children}</div>;
}
