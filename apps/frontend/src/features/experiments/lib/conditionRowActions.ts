import type { ConditionGridRow } from "./conditionGridRows";

type RowActionInput = {
  onExportPack?: (artefactId: string) => void;
  onRetry?: (conditionCode: string) => void;
  row: ConditionGridRow;
};

export type ConditionRowActions = {
  exportPack: (() => void) | null;
  previewHref: null | string;
  retry: ((conditionCode: string) => void) | null;
  showReviewNote: boolean;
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
