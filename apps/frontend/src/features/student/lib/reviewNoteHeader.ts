import type { ReviewNoteManifest } from "@/features/student/api/reviewNote";

import { firstText } from "@/shared/lib/firstText";

/** Header line for a revision note: subject · class · week · sections. */
export function noteMeta(manifest: ReviewNoteManifest): string {
  return [
    manifest.subject,
    manifest.grade,
    manifest.week ? `Week ${manifest.week}` : null,
    `${manifest.steps.length} section${manifest.steps.length === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function noteTitle(manifest: ReviewNoteManifest): string {
  return firstText(manifest.subtopic, manifest.topic) ?? "Revision note";
}

export function pdfButtonLabel(downloading: boolean): string {
  return downloading ? "Preparing PDF…" : "Export to PDF";
}
