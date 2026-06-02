"use client";

import { ContentBlockRenderer } from "@/features/lesson-plan/components/renderer/ContentBlockRenderer";
import { Badge } from "@/shared/components/ui/Badge";

import { PackManifest } from "../types";

/** Read-only render of a pack manifest: each section + its learner-facing blocks. */
export function PackManifestPreview({ manifest }: { manifest: PackManifest }) {
  const heading = manifest.subtopic || manifest.topic || "Study pack";
  const meta = [manifest.subject, manifest.grade, `${manifest.steps.length} sections`]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold text-(--ink)">{heading}</h2>
        <p className="text-sm text-(--muted)">{meta}</p>
      </div>

      {manifest.steps.map((step) => (
        <article
          key={step.step_id}
          className="rounded-2xl border border-(--line) bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-(--ink)">
              {step.title ?? "Untitled section"}
            </h3>
            {step.personalisation_band ? (
              <Badge variant="accent">{step.personalisation_band}</Badge>
            ) : null}
          </div>

          {step.blocks.length > 0 ? (
            <div className="mt-4 space-y-4">
              {step.blocks.map((block, index) => (
                <ContentBlockRenderer key={block.id ?? `${step.step_id}-${index}`} block={block} />
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-(--muted)">No content blocks in this section.</p>
          )}
        </article>
      ))}
    </div>
  );
}
