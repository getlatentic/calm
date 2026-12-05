import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

import { pdfExportLabel } from "../../lib/exportLabel";

/** The page around a read-only lesson plan. */
export function PlanPreviewLayout({ children }: { children: ReactNode }) {
  return <main className="flex w-full flex-col gap-6 py-6">{children}</main>;
}

/** The plan's title, with the button that exports it as a PDF. */
export function PlanPreviewHeader({
  versionId,
  exporting,
  onExport,
}: {
  versionId: string;
  exporting: boolean;
  onExport: () => void;
}) {
  const exportLabel = pdfExportLabel(exporting);
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="text-lg font-semibold text-foreground" title={versionId}>
        Lesson plan
      </h2>
      <Button
        variant="link"
        disabled={exporting}
        onClick={onExport}
        className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground hover:no-underline"
      >
        {exportLabel}
      </Button>
    </header>
  );
}
