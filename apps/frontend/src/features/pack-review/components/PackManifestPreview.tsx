import type { ReactNode } from "react";

import { ReviewNotePager } from "@calm/react";

import { firstText } from "@/shared/lib/firstText";

import { PackManifest } from "../types";

function PreviewLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-3">{children}</div>;
}

function PreviewHeading({ heading, meta }: { heading: string; meta: string }) {
  return (
    <header className="flex shrink-0 flex-wrap items-baseline gap-x-3">
      <h2 className="text-xl font-semibold text-foreground">{heading}</h2>
      <p className="text-xs text-muted-foreground">{meta}</p>
    </header>
  );
}

/** Read-only render of a pack manifest: header + each section's learner-facing blocks. */
export function PackManifestPreview({
  manifest,
  section,
  onSectionChange,
}: {
  manifest: PackManifest;
  onSectionChange?: (index: number) => void;
  section?: number;
}) {
  const heading = firstText(manifest.subtopic, manifest.topic) ?? "Revision note";
  const sectionCount = manifest.steps.length;
  const meta = [
    manifest.subject,
    manifest.grade,
    `${sectionCount} section${sectionCount === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <PreviewLayout>
      <PreviewHeading heading={heading} meta={meta} />
      <ReviewNotePager
        capped
        section={section}
        sections={manifest.steps}
        onSectionChange={onSectionChange}
      />
    </PreviewLayout>
  );
}
