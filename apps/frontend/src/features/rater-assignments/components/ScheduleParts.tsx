import type { ReactNode } from "react";

import { TableCell, TableHead } from "@/shared/components/ui/table";

export function ScheduleLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}

export function TableScroll({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>;
}

export function RowHeading({ children }: { children: ReactNode }) {
  return (
    <TableHead className="align-top font-medium whitespace-normal text-foreground" scope="row">
      {children}
    </TableHead>
  );
}

export function NameCell({ children }: { children: ReactNode }) {
  return <TableCell className="align-top font-medium whitespace-normal text-foreground">{children}</TableCell>;
}

export function NoWrapCell({ children }: { children: ReactNode }) {
  return <TableCell className="whitespace-nowrap">{children}</TableCell>;
}

export function MutedCell({ children }: { children: ReactNode }) {
  return <TableCell className="text-muted-foreground">{children}</TableCell>;
}

export function Warning({ children }: { children: ReactNode }) {
  return <span className="text-warning">{children}</span>;
}

export function Dim({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

export function ScheduleNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
