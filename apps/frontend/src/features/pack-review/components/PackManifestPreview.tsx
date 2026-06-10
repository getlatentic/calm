"use client";

import { ReviewNoteSections } from "@/shared/components/renderer/ReviewNoteSections";

import { PackManifest } from "../types";

/** Read-only render of a pack manifest: header + each section's learner-facing blocks. */
export function PackManifestPreview({ manifest }: { manifest: PackManifest }) {
  const heading = manifest.subtopic || manifest.topic || "Review note";
  const sectionCount = manifest.steps.length;
  const meta = [
    manifest.subject,
    manifest.grade,
    `${sectionCount} section${sectionCount === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold text-(--ink)">{heading}</h2>
        <p className="text-sm text-(--muted)">{meta}</p>
      </div>

      <ReviewNoteSections sections={manifest.steps} />
    </div>
  );
}
