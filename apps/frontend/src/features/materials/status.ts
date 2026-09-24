import { LessonNoteDraft } from "./types";

export type MaterialStatus = {
  label: string;
  variant: "default" | "accent" | "success" | "warning";
};

/** What the lesson page knows about each kind's current instance. */
export type LessonMaterialState = {
  experimentId: string;
  planVersionId: string;
  reviewPack: { ready: boolean; approved: boolean; artefactId: string | null };
  classTest: { ready: boolean; sent: boolean };
};

export const NOT_CREATED: MaterialStatus = {
  label: "Not created",
  variant: "default",
};
const AWAITING: MaterialStatus = {
  label: "Awaiting your review",
  variant: "warning",
};

/**
 * Where one kind of material stands for a lesson. The class test's teacher decision is
 * sending it to students; every other kind's is approval.
 */
export function materialStatus(
  kind: string,
  state: LessonMaterialState,
  draft: LessonNoteDraft | null | undefined,
): MaterialStatus {
  switch (kind) {
    case "post_class_review_pack":
      if (state.reviewPack.approved)
        return { label: "Approved", variant: "success" };
      return state.reviewPack.ready ? AWAITING : NOT_CREATED;
    case "diagnostic":
      if (state.classTest.sent)
        return { label: "Sent to students", variant: "success" };
      return state.classTest.ready
        ? { label: "Ready to send", variant: "warning" }
        : NOT_CREATED;
    case "lesson_note_draft":
      if (!draft) return NOT_CREATED;
      return draft.review_status === "approved"
        ? { label: "Approved", variant: "success" }
        : AWAITING;
    default:
      return NOT_CREATED;
  }
}
