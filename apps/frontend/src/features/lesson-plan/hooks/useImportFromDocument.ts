import { useMutation } from "@tanstack/react-query";
import { type ChangeEvent, useState } from "react";

import { errorDetail } from "@/shared/api/errors";
import { runJob } from "@/shared/api/jobs";

import { type ImportedPlan, importPlanFromDocument } from "../api/importPlan";
import { canImport, documentOf, importLabel } from "../lib/importDraft";

type Source = {
  experimentId?: string;
  onImported: (plan: ImportedPlan) => void;
  sessionId: string;
};

/** The text pasted and the file picked, and importing them as a draft plan. */
export function useImportFromDocument({ sessionId, experimentId, onImported }: Source) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const importing = useMutation({
    mutationFn: () =>
      runJob<ImportedPlan>(() => importPlanFromDocument(sessionId, documentOf({ text, file }), experimentId)),
    onSuccess: onImported,
  });
  return {
    text,
    setText,
    pickFile: (event: ChangeEvent<HTMLInputElement>) => setFile(event.target.files?.[0] ?? null),
    isPending: importing.isPending,
    notReady: !canImport({ text, file }),
    label: importLabel(importing.isPending),
    errorMessage: importing.isError ? errorDetail(importing.error, "Could not import the plan.") : null,
    importPlan: () => importing.mutate(),
  };
}
