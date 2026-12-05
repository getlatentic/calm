import type { ReactNode } from "react";

import { Table, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

export function ScrollTable({
  children,
  fixed = false,
}: {
  children: ReactNode;
  fixed?: boolean;
}) {
  const tableClass = fixed ? "table-fixed" : undefined;
  return (
    <div className="overflow-x-auto">
      <Table className={tableClass}>{children}</Table>
    </div>
  );
}

export function ColumnHeads({
  label,
  columns,
  labelWidth = "w-2/5",
}: {
  label: string;
  columns: string[];
  labelWidth?: string;
}) {
  return (
    <TableHeader>
      <TableRow>
        <TableHead className={labelWidth}>{label}</TableHead>
        {columns.map((column, index) => (
          <TableHead key={`${column}-${index}`}>{column}</TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
}

export function RowName({ children, bold = false }: { children: ReactNode; bold?: boolean }) {
  const className = `align-top font-medium whitespace-normal text-foreground${bold ? " font-semibold" : ""}`;
  return (
    <TableHead
      scope="row"
      className={className}
    >
      {children}
    </TableHead>
  );
}


