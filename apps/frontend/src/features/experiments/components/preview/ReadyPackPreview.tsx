import { Part1Review } from "@/features/study-review/Part1Review";
import { Card, CardContent } from "@/shared/components/ui/card";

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
  artefactId: string;
  manifest: ReadyPreview["manifest"];
  planVersionId: null | string | undefined;
};

/** The note itself: the reviewed plan's note when the plan is known, else the pack manifest. */
function PackBody({ planVersionId, artefactId, manifest }: PackBodyProps) {
  if (planVersionId) {
    return <Part1Review noteId={artefactId} planVersionId={planVersionId} />;
  }
  return (
    <Card>
      <CardContent>
        <JourneyPack manifest={manifest} />
      </CardContent>
    </Card>
  );
}

/** The chosen draw's revision note: a header with the draw picker and PDF export, then the pack. */
export function ReadyPackPreview({ code, preview }: ReadyPackPreviewProps) {
  const { artefactId, planVersionId, draws, exportPdf } = preview;
  const hasSeveralDraws = draws.length > 1;
  const picker = hasSeveralDraws && (
    <PackDrawPicker chosenAttempt={preview.drawAttempt} draws={draws} onChoose={preview.chooseDraw} />
  );
  return (
    <PackPreviewLayout>
      <PackPreviewHeader
        artefactId={artefactId}
        exporting={exportPdf.isPending}
        picker={picker}
        title={`${code} · class revision note`}
        onExport={exportPdf.run}
      />
      <PackBody artefactId={artefactId} manifest={preview.manifest} planVersionId={planVersionId} />
    </PackPreviewLayout>
  );
}
