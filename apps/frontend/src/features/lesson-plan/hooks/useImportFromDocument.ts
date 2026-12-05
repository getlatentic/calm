import { useMutation } from "@tanstack/react-query";
import { useState, type ChangeEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { runJob } from "@/shared/api/jobs";

import { importPlanFromDocument, type ImportedPlan } from "../api/importPlan";
import { canImport, documentOf, importLabel } from "../lib/importDraft";

type Source = {
  sessionId: string;
  experimentId?: string;
  onImported: (plan: ImportedPlan) => void;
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
