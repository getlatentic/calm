import type { EvaluationReferenceSheet, H1PacketDetail } from "../types";

export type H1IntroView = {
  laneLabel: string;
  lessonMeta: string;
  lessonTitle: string;
};

export function h1IntroView(detail: H1PacketDetail): H1IntroView {
  const sheet = detail.reference_sheet;
  const meta = [sheet.term, sheet.week ? `Week ${sheet.week}` : null, sheet.theme ? `Theme: ${sheet.theme}` : null];
  return {
    laneLabel: detail.candidate_label ?? "Student revision note",
    lessonTitle: detail.lesson_title ?? "Lesson focus unavailable",
    lessonMeta: meta.filter(Boolean).join(" · "),
  };
}

const lessonSummary = (referenceSheet: EvaluationReferenceSheet) =>
  [referenceSheet.grade, referenceSheet.subject, referenceSheet.subtopic].filter(Boolean).join(" · ");

function workspaceLabel(detail: H1PacketDetail): string {
  if (!detail.candidate_label) {
    return "Revision-note review";
  }
  const count = detail.candidate_count ? ` · ${detail.candidate_count} candidates in this lesson` : "";
  return `${detail.candidate_label}${count}`;
}

function workspaceTitle(detail: H1PacketDetail): string {
  const summary = lessonSummary(detail.reference_sheet);
  if (summary) {
    return summary;
  }
  if (detail.lesson_title) {
    return detail.lesson_title;
  }
  return "Lesson reference";
}

export type H1WorkspaceHeading = { label: string; title: string };

export function h1WorkspaceHeading(detail: H1PacketDetail): H1WorkspaceHeading {
  return {
    label: workspaceLabel(detail),
    title: workspaceTitle(detail),
  };
}
