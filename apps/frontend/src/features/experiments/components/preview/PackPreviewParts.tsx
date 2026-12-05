import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

import { pdfExportLabel } from "../../lib/exportLabel";

/** The page around a pack preview. */
export function PackPreviewLayout({ children }: { children: ReactNode }) {
  return <main className="flex w-full flex-col gap-8 py-6">{children}</main>;
}

/** The title of the pack, the draw picker beside it, and the PDF export button. */
export function PackPreviewHeader({
  title,
  artefactId,
  picker,
  exporting,
  onExport,
}: {
  artefactId: string;
  exporting: boolean;
  onExport: () => void;
  picker: ReactNode;
  title: string;
}) {
  const exportLabel = pdfExportLabel(exporting);
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-lg font-semibold text-foreground" title={artefactId}>
          {title}
        </h2>
        {picker}
      </div>
      <Button
        className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground hover:no-underline"
        disabled={exporting}
        variant="link"
        onClick={onExport}
      >
        {exportLabel}
      </Button>
    </header>
  );
}
