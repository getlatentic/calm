import { Stack } from "@/shared/components/ui/Layout";
import { Panel } from "@/shared/components/ui/Panel";

import type { ImportedPlan } from "../api/importPlan";

import { useImportFromDocument } from "../hooks/useImportFromDocument";
import { FileField, ImportActions, PasteField } from "./ImportParts";

/**
 * Write the plan from the teacher's own document instead of entering it by hand. The app
 * turns it into a draft plan that passes every check; the teacher then reads it.
 */
export function ImportFromDocument({
  sessionId,
  experimentId,
  onImported,
  cancelHref,
}: {
  cancelHref?: string;
  experimentId?: string;
  onImported: (plan: ImportedPlan) => void;
  sessionId: string;
}) {
  const draft = useImportFromDocument({ sessionId, experimentId, onImported });
  const importState = {
    label: draft.label,
    isPending: draft.isPending,
    disabled: draft.notReady,
    errorMessage: draft.errorMessage,
  };
  return (
    <Stack as="section" gap={4}>
      <Panel as="div" gap={4}>
        <PasteField disabled={draft.isPending} value={draft.text} onChange={draft.setText} />
        <FileField disabled={draft.isPending} onPick={draft.pickFile} />
      </Panel>
      <ImportActions cancelHref={cancelHref} state={importState} onImport={draft.importPlan} />
    </Stack>
  );
}
