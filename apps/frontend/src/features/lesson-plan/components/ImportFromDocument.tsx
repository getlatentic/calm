import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { errorDetail } from "@/shared/api/errors";
import { runJob } from "@/shared/api/jobs";
import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import {
  ImportedPlan,
  READABLE_DOCUMENTS,
  importPlanFromDocument,
} from "../api/importPlan";

const fieldClass =
  "w-full rounded-lg border border-(--line) bg-(--surface) px-3 py-2 text-sm text-(--ink)";

/**
 * Write the plan from the teacher's own document instead of entering it by hand. The app
 * turns it into a draft plan that passes every check; the teacher then reviews it.
 */
export function ImportFromDocument({
  sessionId,
  experimentId,
  onImported,
}: {
  sessionId: string;
  experimentId?: string;
  onImported: (plan: ImportedPlan) => void;
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const importing = useMutation({
    mutationFn: () =>
      runJob<ImportedPlan>(() =>
        importPlanFromDocument(
          sessionId,
          { text: text.trim() || undefined, file: file ?? undefined },
          experimentId,
        ),
      ),
    onSuccess: onImported,
  });
  const ready = Boolean(text.trim() || file);

  return (
    <Card variant="glass" padding="lg" className="space-y-3">
      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          Import from a document
        </p>
        <p className="text-sm text-(--ink-2)">
          Paste the teacher&apos;s plan or send the file (
          {READABLE_DOCUMENTS.replaceAll(",", ", ")}
          ). The app writes it into this lesson&apos;s plan in the
          teacher&apos;s words, as a draft for review.
        </p>
      </div>
      <textarea
        className={`${fieldClass} min-h-32`}
        placeholder="Paste the plan here"
        value={text}
        onChange={(event) => setText(event.target.value)}
        disabled={importing.isPending}
      />
      <input
        type="file"
        accept={READABLE_DOCUMENTS}
        aria-label="The plan's file"
        className="text-sm text-(--ink-2)"
        disabled={importing.isPending}
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          isLoading={importing.isPending}
          disabled={!ready}
          onClick={() => importing.mutate()}
        >
          {importing.isPending ? "Writing the plan…" : "Import the plan"}
        </Button>
        {importing.isPending ? (
          <span className="text-xs text-(--muted)">
            This takes a minute or two.
          </span>
        ) : null}
        {importing.isError ? (
          <span className="text-xs text-(--danger-ink)">
            {errorDetail(importing.error, "Could not import the plan.")}
          </span>
        ) : null}
      </div>
    </Card>
  );
}
