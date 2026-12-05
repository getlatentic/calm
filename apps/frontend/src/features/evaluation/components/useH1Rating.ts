import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { assertNever } from "@/shared/lib/assertNever";
import { useRouter } from "@/shared/router";

import {
  canSaveH1,
  H1_BLOCKED_MESSAGE,
  H1FormValues,
  h1CriterionLabels,
  h1DefaultValues,
  h1NotesPayload,
  h1Schema,
  h1ScoresPayload,
  h1View,
  H1LockedRow,
} from "./h1Rating";
import { commentSummary, saveFooter } from "./ratingSave";
import { useSavedRating } from "./useSavedRating";
import { EvaluationNoteFields, H1PacketDetail } from "../types";

type UseH1RatingArgs = {
  detail: H1PacketDetail;
  nextPacketHref?: string;
  onSubmit: (payload: {
    rubric_scores: Record<string, number>;
    notes?: EvaluationNoteFields | null;
  }) => Promise<void>;
};

type H1OpenModel = ReturnType<typeof useH1OpenRating>;

export type H1RatingModel =
  | { kind: "locked"; rows: H1LockedRow[]; openNext: (() => void) | null }
  | ({ kind: "open" } & H1OpenModel);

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
  // formState is a subscription proxy: read isDirty here, in render, so the compiler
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
