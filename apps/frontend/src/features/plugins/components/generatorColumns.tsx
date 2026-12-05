import type { ColumnDef } from "@tanstack/react-table";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

import type { GeneratorRow } from "../types";

import { generatorCells, madeWithLine } from "../lib/rowView";

type Column = ColumnDef<GeneratorRow>;

const typeColumn: Column = {
  id: "type",
  header: "Content type",
  cell: ({ row: { original: generator } }) => (
    <>
      <div className="text-foreground">{generator.type_label}</div>
      <div className="font-mono text-xs text-muted-foreground">
        {generator.type} · {generator.level}
      </div>
    </>
  ),
};

const generatorColumn: Column = {
  id: "generator",
  header: "Generator",
  meta: { cellClassName: "font-mono text-xs text-muted-foreground" },
  cell: ({ row }) => row.original.ref,
};

const madeWithColumn: Column = {
  id: "made-with",
  header: "Made with",
  meta: { cellClassName: "text-muted-foreground" },
  cell: ({ row: { original: generator } }) => madeWithLine(generator),
};

const statusColumn = (busy: boolean): Column => ({
  id: "status",
  header: "Status",
  cell: ({ row: { original: generator } }) => {
    const cells = generatorCells(generator, busy);
    return <Badge variant={cells.statusVariant}>{cells.statusLabel}</Badge>;
  },
});

const defaultColumn = (onChoose: (generator: GeneratorRow) => void, busy: boolean): Column => ({
  id: "default",
  meta: { className: "text-right" },
  cell: ({ row: { original: generator } }) => {
    const cells = generatorCells(generator, busy);
    if (cells.isDefault) {
      return null;
    }
    return (
      <Button
        disabled={cells.chooseDisabled}
        size="sm"
        title={cells.chooseTitle}
        variant="outline"
        onClick={() => onChoose(generator)}
      >
        Make default
      </Button>
    );
  },
});

/** The generators table's columns; ``onChoose`` makes a generator its type's default. */
export function generatorColumns({
  onChoose,
  busy,
}: {
  busy: boolean;
  onChoose: (generator: GeneratorRow) => void;
}): Column[] {
  return [typeColumn, generatorColumn, madeWithColumn, statusColumn(busy), defaultColumn(onChoose, busy)];
}
