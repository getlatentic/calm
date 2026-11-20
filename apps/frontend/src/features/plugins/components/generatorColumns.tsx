import type { ColumnDef } from "@tanstack/react-table";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

import type { GeneratorRow } from "../types";

const LOCKED = "One DSPy pipeline from the study is never made the default in place of another.";

const STATUS_LABEL = { default: "Default", available: "Available", retired: "Retired" } as const;

/** The generators table's columns; ``onChoose`` makes a generator its type's default. */
export function generatorColumns({
  onChoose,
  busy,
}: {
  onChoose: (generator: GeneratorRow) => void;
  busy: boolean;
}): ColumnDef<GeneratorRow>[] {
  return [
    {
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
    },
    { id: "generator", header: "Generator", meta: { cellClassName: "font-mono text-xs text-muted-foreground" }, cell: ({ row }) => row.original.ref },
    {
      id: "made-with",
      header: "Made with",
      meta: { cellClassName: "text-muted-foreground" },
      cell: ({ row: { original: generator } }) =>
        [
          generator.harness === "dspy-pipeline" ? "DSPy pipeline" : "Content engine",
          generator.schema_source === "code" ? "schema in code" : "schema from a spec",
          generator.spec_revision !== null ? `spec ${generator.spec_revision}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row: { original: generator } }) => (
        <Badge variant={generator.status === "default" ? "success" : "outline"}>{STATUS_LABEL[generator.status]}</Badge>
      ),
    },
    {
      id: "default",
      meta: { className: "text-right" },
      cell: ({ row: { original: generator } }) =>
        generator.status === "default" ? null : (
          <Button
            size="sm"
            variant="outline"
            disabled={generator.locked || busy || generator.status === "retired"}
            title={generator.locked ? LOCKED : undefined}
            onClick={() => onChoose(generator)}
          >
            Make default
          </Button>
        ),
    },
  ];
}
