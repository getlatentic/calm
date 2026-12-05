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
  sessionId: string;
  experimentId?: string;
  onImported: (plan: ImportedPlan) => void;
  cancelHref?: string;
}) {
  const draft = useImportFromDocument({ sessionId, experimentId, onImported });
  const importState = {
    label: draft.label,
    isPending: draft.isPending,
    disabled: draft.notReady,
    errorMessage: draft.errorMessage,
  };
  return (
    <Stack gap={4} as="section">
      <Panel gap={4} as="div">
        <PasteField value={draft.text} onChange={draft.setText} disabled={draft.isPending} />
        <FileField onPick={draft.pickFile} disabled={draft.isPending} />
      </Panel>
      <ImportActions state={importState} onImport={draft.importPlan} cancelHref={cancelHref} />
    </Stack>
  );
}
