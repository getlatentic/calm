import { assertNever } from "@/shared/lib/assertNever";

import { H1OpenRating } from "./H1OpenRating";
import { H1LockedRating } from "./H1LockedRating";
import { useH1Rating } from "./useH1Rating";
import { EvaluationNoteFields, H1PacketDetail } from "../types";

type H1RubricFormProps = {
  detail: H1PacketDetail;
  isSaving: boolean;
  nextPacketHref?: string;
  onSubmit: (payload: {
    rubric_scores: Record<string, number>;
    notes?: EvaluationNoteFields | null;
  }) => Promise<void>;
};

/**
 * Saves H1 packet scores against the rubric. Once submitted, a score is locked
 * (the server rejects re-saves) so each anonymous candidate in a lesson block is
 * rated on its own rather than revised against its siblings.
 */
export function H1RubricForm({ detail, isSaving, nextPacketHref, onSubmit }: H1RubricFormProps) {
  const model = useH1Rating({ detail, nextPacketHref, onSubmit });

  switch (model.kind) {
    case "locked":
      return <H1LockedRating openNext={model.openNext} rows={model.rows} />;
    case "open":
      return <H1OpenRating isSaving={isSaving} model={model} />;
    default:
      return assertNever(model);
  }
}
