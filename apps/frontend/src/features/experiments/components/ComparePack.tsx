"use client";

import { ContentBlockRenderer } from "@/features/lesson-plan/components/renderer/ContentBlockRenderer";
import { Badge } from "@/shared/components/ui/Badge";

import { ComparePackManifest } from "../lib/experiments";

type ComparePackProps = {
  label: string;
  sublabel?: string;
  tone?: "base" | "candidate";
  manifest: ComparePackManifest | null;
};

/**
 * Renders one study pack as real learner-facing content (sections + blocks) for the
 * side-by-side comparison — the rendered artefact, not the raw generation log.
 */
export function ComparePack({ label, sublabel, tone = "candidate", manifest }: ComparePackProps) {
  return (
    <div
      className={`flex min-w-[19rem] flex-1 flex-col rounded-2xl border p-4 ${
        tone === "base" ? "border-(--line) bg-stone-50" : "border-(--line) bg-white"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-(--ink)">{label}</span>
        {sublabel ? <Badge variant="outline">{sublabel}</Badge> : null}
      </div>

      {!manifest ? (
        <p className="text-xs italic text-(--muted)">No pack generated.</p>
      ) : (
        <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">
          {manifest.steps.map((step) => (
            <article key={step.step_id} className="rounded-xl border border-(--line) bg-white/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-(--ink)">{step.title ?? "Section"}</h4>
                {step.personalisation_band ? (
                  <Badge variant="accent">{step.personalisation_band}</Badge>
                ) : null}
              </div>
              <div className="mt-2 space-y-2 text-sm">
                {step.blocks.map((block, index) => (
                  <ContentBlockRenderer key={block.id ?? `${step.step_id}-${index}`} block={block} />
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
