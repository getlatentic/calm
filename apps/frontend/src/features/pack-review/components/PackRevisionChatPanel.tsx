import { useForm } from "react-hook-form";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { usePackRevisionChat } from "../hooks/usePackRevisionChat";
import { PackManifest } from "../types";
import { PackRevisionTurnList } from "./PackRevisionTurnList";

type RevisionFormValues = { instruction: string };

type PackRevisionChatPanelProps<M> = {
  artefactId: string;
  onRevised: (manifest: M) => void;
  /** The revision executor to address; the review pack's unless set. */
  artefactType?: string;
  description?: string;
  placeholder?: string;
};

/**
 * Chat-style human-in-the-loop revision for a personalised pack: type an
 * instruction and the model returns a focused revision that replaces the pack in
 * place (and keeps it pending until the teacher approves).
 */
export function PackRevisionChatPanel<M = PackManifest>({
  artefactId,
  onRevised,
  artefactType = "post_class_review_pack",
  description = "Tell the model what to change; it rewrites the pack while preserving every objective.",
  placeholder = "e.g. Simplify the language in the second section and add one worked example",
}: PackRevisionChatPanelProps<M>) {
  const { turns, submit, isSubmitting, hasError, canSubmit } = usePackRevisionChat<M>(
    artefactId,
    onRevised,
    artefactType
  );
  const { register, handleSubmit, reset } = useForm<RevisionFormValues>({
    defaultValues: { instruction: "" },
  });

  const onSubmit = handleSubmit((values) => {
    if (!values.instruction.trim() || !canSubmit) return;
    submit({ instruction: values.instruction.trim() });
    reset({ instruction: "" });
  });

  return (
    <section className="space-y-4 rounded-2xl border border-(--line) bg-(--surface) p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-(--ink)">Revise with feedback</h3>
        <Badge variant="accent">
          {turns.length} turn{turns.length === 1 ? "" : "s"}
        </Badge>
      </div>
      <p className="text-xs text-(--ink-2)">{description}</p>

      <PackRevisionTurnList turns={turns} />

      <textarea
        {...register("instruction")}
        rows={2}
        placeholder={placeholder}
        className="w-full rounded-lg border border-(--line) p-2 text-sm outline-none focus:border-accent-deep"
      />
      <div className="flex items-center justify-between">
        {hasError ? (
          <p className="text-xs text-(--danger)">Revision failed — please try again.</p>
        ) : (
          <span />
        )}
        <Button size="sm" onClick={onSubmit} isLoading={isSubmitting} disabled={!canSubmit}>
          Send revision
        </Button>
      </div>
    </section>
  );
}
