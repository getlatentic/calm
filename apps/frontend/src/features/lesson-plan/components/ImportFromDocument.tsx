import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { errorDetail } from "@/shared/api/errors";
import { runJob } from "@/shared/api/jobs";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { Link } from "@/shared/router";

import {
  ImportedPlan,
  READABLE_DOCUMENTS,
  importPlanFromDocument,
} from "../api/importPlan";

const LABEL =
  "text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70";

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
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 border border-border bg-card p-4">
        <label className="flex flex-col gap-2">
          <span className={LABEL}>Paste the plan</span>
          <Textarea
            className="min-h-36 p-3"
            placeholder="Paste the teacher's plan here"
            value={text}
            onChange={(event) => setText(event.target.value)}
            disabled={importing.isPending}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className={LABEL}>Or upload a file</span>
          <input
            type="file"
            accept={READABLE_DOCUMENTS}
            aria-label="The plan's file"
            className="text-sm text-muted-foreground"
            disabled={importing.isPending}
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <span className="text-xs text-muted-foreground/70">
            {READABLE_DOCUMENTS.replaceAll(",", "  ")}
          </span>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          isLoading={importing.isPending}
          disabled={!ready}
          onClick={() => importing.mutate()}
        >
          {importing.isPending ? "Writing the plan…" : "Import the plan"}
        </Button>
        {cancelHref ? (
          <Link href={cancelHref} className={buttonVariants({ variant: "ghost" })}>
            Cancel
          </Link>
        ) : null}
        {importing.isError ? (
          <span role="alert" className="text-xs text-destructive">
            {errorDetail(importing.error, "Could not import the plan.")}
          </span>
        ) : null}
      </div>
    </section>
  );
}
