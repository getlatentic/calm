import type { ConditionGridRow } from "./conditionGridRows";

type RowActionInput = {
  row: ConditionGridRow;
  onRetry?: (conditionCode: string) => void;
  onExportPack?: (artefactId: string) => void;
};

export type ConditionRowActions = {
  retry: ((conditionCode: string) => void) | null;
  previewHref: string | null;
  showReviewNote: boolean;
  exportPack: (() => void) | null;
};

/** The actions a condition row offers: only a failed run can retry, only a healthy one can preview, review or export. */
export function conditionRowActions({ row, onRetry, onExportPack }: RowActionInput): ConditionRowActions {
  const { failed, isC4, previewHref, artefactId } = row;
  const exportable = !failed && artefactId && onExportPack;
  return {
    retry: failed && onRetry ? onRetry : null,
    previewHref: failed ? null : (previewHref ?? null),
    showReviewNote: isC4 && !failed,
    exportPack: exportable ? () => onExportPack(artefactId) : null,
  };
}
