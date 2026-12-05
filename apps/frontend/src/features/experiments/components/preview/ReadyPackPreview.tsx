import { Card, CardContent } from "@/shared/components/ui/card";
import { Part1Review } from "@/features/study-review/Part1Review";

import type { PackPreview } from "../../hooks/usePackPreview";
import { JourneyPack } from "../JourneyPack";
import { PackDrawPicker } from "./PackDrawPicker";
import { PackPreviewHeader, PackPreviewLayout } from "./PackPreviewParts";

type ReadyPreview = Extract<PackPreview, { kind: "ready" }>;

type ReadyPackPreviewProps = {
  code: string;
  preview: ReadyPreview;
};

type PackBodyProps = {
  planVersionId: string | null | undefined;
  artefactId: string;
  manifest: ReadyPreview["manifest"];
};

/** The note itself: the reviewed plan's note when the plan is known, else the pack manifest. */
function PackBody({ planVersionId, artefactId, manifest }: PackBodyProps) {
  if (planVersionId) return <Part1Review planVersionId={planVersionId} noteId={artefactId} />;
  return (
    <Card><CardContent>
      <JourneyPack manifest={manifest} />
    </CardContent></Card>
  );
}

/** The chosen draw's revision note: a header with the draw picker and PDF export, then the pack. */
export function ReadyPackPreview({ code, preview }: ReadyPackPreviewProps) {
  const { artefactId, planVersionId, draws, exportPdf } = preview;
  const hasSeveralDraws = draws.length > 1;
  const picker = hasSeveralDraws && (
    <PackDrawPicker draws={draws} chosenAttempt={preview.drawAttempt} onChoose={preview.chooseDraw} />
  );
  return (
    <PackPreviewLayout>
      <PackPreviewHeader
        title={`${code} · class revision note`}
        artefactId={artefactId}
        picker={picker}
        exporting={exportPdf.isPending}
        onExport={exportPdf.run}
      />
      <PackBody planVersionId={planVersionId} artefactId={artefactId} manifest={preview.manifest} />
    </PackPreviewLayout>
  );
}
