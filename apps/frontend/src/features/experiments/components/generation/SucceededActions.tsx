import { Button } from "@/shared/components/ui/button";

import type { Hypothesis } from "../../lib/experiments";

import { RegenerateControl } from "./RegenerateControl";

/** The packet export of a generated run: whether it is running, what it produced, and the action. */
export type PacketExport = {
  exportedPackets: null | number;
  exportFailed: boolean;
  isExporting: boolean;
  onExport: () => void;
};

type SucceededActionsProps = {
  hypothesis: Hypothesis;
  onGenerate: () => void;
  packets: PacketExport;
};

/** What a generated run offers: export for raters, and for H2 a guarded regenerate. */
export function SucceededActions({ hypothesis, packets, onGenerate }: SucceededActionsProps) {
  const { isExporting, exportedPackets, exportFailed, onExport } = packets;
  const hasExportedPackets = exportedPackets != null;
  const packetsLabel = `${exportedPackets} ${exportedPackets === 1 ? "packet" : "packets"} ready for raters`;
  const canRegenerate = hypothesis === "H2";
  const isFrozen = hypothesis === "H1";
  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        <Button isLoading={isExporting} size="sm" variant="secondary" onClick={onExport}>
          Export packets
        </Button>
        {hasExportedPackets && <span className="text-xs text-muted-foreground">{packetsLabel}</span>}
        {exportFailed && (
          <span className="text-xs text-destructive">Couldn&apos;t export — try again.</span>
        )}
        {canRegenerate && <RegenerateControl onGenerate={onGenerate} />}
      </div>
      {isFrozen && (
        <p className="text-[11px] text-muted-foreground">
          C0–C3 are frozen for reproducibility — only C4 re-iterates, via the teacher gate.
        </p>
      )}
    </div>
  );
}
