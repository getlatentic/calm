import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { assertNever } from "@/shared/lib/assertNever";
import { useRouter } from "@/shared/router";

import { EvaluationNoteFields, H1PacketDetail } from "../types";
import {
  canSaveH1,
  H1_BLOCKED_MESSAGE,
  h1CriterionLabels,
  h1DefaultValues,
  H1FormValues,
  H1LockedRow,
  h1NotesPayload,
  h1Schema,
  h1ScoresPayload,
  h1View,
} from "./h1Rating";
import { commentSummary, saveFooter } from "./ratingSave";
import { useSavedRating } from "./useSavedRating";

type UseH1RatingArgs = {
  detail: H1PacketDetail;
  nextPacketHref?: string;
  onSubmit: (payload: {
    notes?: EvaluationNoteFields | null;
    rubric_scores: Record<string, number>;
  }) => Promise<void>;
};

type H1OpenModel = ReturnType<typeof useH1OpenRating>;

export type H1RatingModel =
  | (H1OpenModel & { kind: "open" })
  | { kind: "locked"; openNext: (() => void) | null; rows: H1LockedRow[]; };

function useH1OpenRating({ detail, nextPacketHref, onSubmit }: UseH1RatingArgs) {
  const router = useRouter();
  const saved = useSavedRating(detail.existing_rating);
  const form = useForm<H1FormValues>({
    resolver: zodResolver(h1Schema),
    mode: "onChange",
    defaultValues: h1DefaultValues(detail),
  });
  const notes = useWatch({ control: form.control, name: "notes" });
  const scores = useWatch({ control: form.control, name: "rubric_scores" });
  // FormState is a subscription proxy: read isDirty here, in render, so the compiler
  // keeps the read and the footer re-renders on the first edit.
  const { isDirty } = form.formState;
  const canSave = canSaveH1(detail, scores);

  const save = async (values: H1FormValues) => {
    await onSubmit({
      rubric_scores: h1ScoresPayload(detail, values),
      notes: h1NotesPayload(values.notes),
    });
    saved.markSaved();
    form.reset(values);
    if (nextPacketHref) {
      router.push(nextPacketHref);
    }
  };

  return {
    form,
    criteria: h1CriterionLabels(detail),
    guidance: detail.rating_guidance ?? [],
    flags: detail.major_issue_flags,
    commentsSummary: commentSummary(notes, "Optional rater comments"),
    canSave,
    footer: saveFooter({
      canSave,
      blockedMessage: H1_BLOCKED_MESSAGE,
      hasSavedRating: saved.hasSavedRating,
      hasUnsavedChanges: isDirty,
      hasNextPacket: Boolean(nextPacketHref),
      lastSavedAt: saved.lastSavedAt,
    }),
    submit: form.handleSubmit(save),
  };
}

/** Models one H1 rating as either the locked record or the open form. */
export function useH1Rating(args: UseH1RatingArgs): H1RatingModel {
  const router = useRouter();
  const open = useH1OpenRating(args);
  const view = h1View(args.detail);
  const next = args.nextPacketHref;

  switch (view.kind) {
    case "locked":
      return {
        kind: "locked",
        rows: view.rows,
        openNext: next ? () => router.push(next) : null,
      };
    case "open":
      return { kind: "open", ...open };
    default:
      return assertNever(view);
  }
}
