import type { ContentItem, Origin } from "./types";

/** What the review page shows: loading, no such material, or the material. */
export type ReviewPageView = { item: ContentItem; kind: "ready" } | { kind: "loading" } | { kind: "notFound" };

export function reviewPageView(query: {
  data: ContentItem | undefined;
  isError: boolean;
  isLoading: boolean;
}): ReviewPageView {
  if (query.isLoading) {
    return { kind: "loading" };
  }
  if (query.isError || !query.data) {
    return { kind: "notFound" };
  }
  return { kind: "ready", item: query.data };
}

/** What sits beside a note on the review page: the lesson plan it is built from, once it is read. */
export type PlanBesideView<Plan> = { kind: "failed" } | { kind: "loading" } | { kind: "plan"; plan: Plan };

export function planBesideView<Plan>(query: {
  data: null | Plan | undefined;
  isLoading: boolean;
}): PlanBesideView<Plan> {
  if (query.isLoading) {
    return { kind: "loading" };
  }
  if (query.data) {
    return { kind: "plan", plan: query.data };
  }
  return { kind: "failed" };
}

/** The agent's panel: the chat, unless the material can no longer change, and then why. */
export type AgentNoteView = { kind: "chat" } | { kind: "concluded" } | { kind: "sent" };

export function agentNoteView(item: ContentItem): AgentNoteView {
  if (item.read_only) {
    return { kind: "concluded" };
  }
  if (item.type === "class-test" && item.review_status === "approved") {
    return { kind: "sent" };
  }
  return { kind: "chat" };
}

const ORIGINS: Record<Origin, string> = {
  teacher: "Written by the teacher",
  study_record: "From the study's record",
  generated: "Drafted by the app",
};

/** Where this version came from, in a line: origin, version, spec revision, pipeline, generator and grounding. */
export function provenanceLine(item: ContentItem, grounding: null | string): string {
  const { origin, pipeline, generator, specification } = item.provenance;
  return [
    origin ? `${ORIGINS[origin]} · ` : "",
    `Version ${item.version}`,
    specification ? ` · spec revision ${specification.revision}` : "",
    pipeline ? ` · pipeline ${pipeline}` : "",
    generator && generator.ref !== "builtin" ? ` · generator ${generator.ref}` : "",
    grounding ? ` · ${grounding}` : "",
  ].join("");
}

/** The page's title: the type, and for one learner's note, whose it is. */
export function reviewTitle(item: ContentItem, label: string, learnerName: null | string | undefined): string {
  return item.level === "learner" ? `${label} · for ${learnerName ?? "one learner"}` : label;
}

/** Which parts of the review page a material gets. */
export type ReviewFlags = {
  approved: boolean;
  canCompare: boolean;
  canWithdraw: boolean;
  showMissingPack: boolean;
  showVersion: boolean;
};

export function reviewFlags(item: ContentItem): ReviewFlags {
  const approved = item.review_status === "approved";
  const isRevisionNote = item.type === "revision-note";
  return {
    approved,
    canWithdraw: approved && !item.read_only && item.type !== "class-test",
    showVersion: item.version > 1,
    canCompare: isRevisionNote,
    showMissingPack: isRevisionNote && item.level === "class" && approved,
  };
}
