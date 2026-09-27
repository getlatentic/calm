import { useEffect, useRef, useState } from "react";
import { LessonStepStructured } from "@/shared/types/lesson-schema";
import { SourceReferences } from "@/shared/components/references/SourceReferences";

import { PlanStepCard } from "./PlanStepCard";

declare global {
  interface Window {
    MathJax?: {
      typesetPromise?: (elements?: Element[]) => Promise<unknown>;
      startup?: { promise?: Promise<unknown> };
    };
  }
}

const MATHJAX_SRC = "https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js";
const MATHJAX_SCRIPT_ID = "mathjax-script";

/**
 * Load MathJax once per document (was `next/script` under Next). The config
 * object must exist on `window` BEFORE the library script executes, and a
 * second mount must not inject a second script tag — it just waits on the
 * existing one.
 */
function loadMathJax(onReady: () => void): () => void {
  if (window.MathJax?.typesetPromise) {
    onReady();
    return () => {};
  }
  if (!document.getElementById(MATHJAX_SCRIPT_ID)) {
    window.MathJax = {
      // MathJax reads this plain config object at startup, then replaces it
      // with the live API. Cast through the global type for the handoff.
      tex: {
        inlineMath: [
          ["\\(", "\\)"],
          ["$", "$"],
        ],
        displayMath: [
          ["\\[", "\\]"],
          ["$$", "$$"],
        ],
      },
      svg: { fontCache: "global" },
    } as unknown as Window["MathJax"];
    const script = document.createElement("script");
    script.id = MATHJAX_SCRIPT_ID;
    script.src = MATHJAX_SRC;
    script.async = true;
    document.head.appendChild(script);
  }
  const existing = document.getElementById(MATHJAX_SCRIPT_ID);
  existing?.addEventListener("load", onReady);
  return () => existing?.removeEventListener("load", onReady);
}

/** Metadata fields displayed in the session plan header. */
interface SessionPlanMetadata {
  subject?: string;
  grade?: string;
  term?: string;
  week?: number;
  topic?: string;
  subtopic?: string;
  track?: string;
}

/** The structured session plan content from the API. */
export interface SessionPlanData {
  steps: LessonStepStructured[];
  curriculum_objectives?: {
    curriculum_objective_id: string;
    objective_text: string;
    objective_order: number;
  }[] | null;
  lesson_plan_objectives?: {
    lesson_objective_id: string;
    objective_text: string;
    objective_order: number;
    curriculum_objective_id: string;
    curriculum_objective_text: string;
    kc_type: "concept" | "procedure" | "representation";
    kc_focus: string;
    source_form?: string | null;
    target_form?: string | null;
  }[] | null;
  theme?: string | null;
  entry_behaviour?: string[] | null;
  instructional_materials?: string[] | null;
  references?: string[] | null;
}

/** Renders a session plan from structured sections in NERDC format. */
export function SessionPlanView({
  sessionPlan,
  metadata,
}: {
  sessionPlan: SessionPlanData;
  metadata?: SessionPlanMetadata;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mathJaxReady, setMathJaxReady] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const steps = sessionPlan.steps;
  const total = steps.length;

  useEffect(() => {
    setActiveStep(0);
  }, [sessionPlan]);

  useEffect(() => loadMathJax(() => setMathJaxReady(true)), []);

  useEffect(() => {
    if (!mathJaxReady || !containerRef.current || !window.MathJax?.typesetPromise) {
      return;
    }
    const container = containerRef.current;
    const run = async () => {
      try {
        await window.MathJax?.startup?.promise;
        await window.MathJax?.typesetPromise?.([container]);
      } catch (error) {
        console.error("MathJax typesetting failed", error);
      }
    };
    void run();
  }, [mathJaxReady, sessionPlan, activeStep]);

  return (
    <div ref={containerRef} id="lesson-plan-content" className="space-y-6">
      {/* Header: Subject, Grade, Term, Week */}
      {metadata && (
        <div className="rounded-xl bg-(--sunken) border border-(--line) p-4">
          <div className="flex flex-wrap gap-3 text-sm">
            {metadata.subject && (
              <span className="rounded-none bg-white border border-(--line) px-3 py-1 font-medium">
                {metadata.subject}
              </span>
            )}
            {metadata.grade && (
              <span className="rounded-none bg-white border border-(--line) px-3 py-1">
                {metadata.grade}
              </span>
            )}
            {metadata.term && (
              <span className="rounded-none bg-white border border-(--line) px-3 py-1">
                {metadata.term}
              </span>
            )}
            {metadata.week != null && (
              <span className="rounded-none bg-white border border-(--line) px-3 py-1">
                Week {metadata.week}
              </span>
            )}
          </div>
          {(metadata.topic || metadata.subtopic) && (
            <div className="mt-3 space-y-0.5">
              {metadata.topic && (
                <p className="text-sm font-semibold text-(--ink)">
                  {metadata.topic}
                </p>
              )}
              {metadata.subtopic && (
                <p className="text-sm text-(--ink-2)">{metadata.subtopic}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Unified carousel: slide 0 = plan overview, slides 1…N = steps */}
      {(() => {
        const slideCount = 1 + total;
        const isOverview = activeStep === 0;
        const slideLabel = isOverview ? "Overview" : `Step ${activeStep} / ${total}`;
        return (
          <div className="space-y-3">
            {/* Nav bar */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-(--ink-2) uppercase tracking-wider">
                  {slideLabel}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {Array.from({ length: slideCount }).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveStep(i)}
                    className={`h-1.5 rounded-none transition-all ${
                      i === activeStep
                        ? "w-6 bg-(--accent-soft)0"
                        : "w-1.5 bg-(--line) hover:bg-(--line-2)"
                    }`}
                    aria-label={i === 0 ? "Overview" : `Step ${i}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setActiveStep((s) => Math.max(0, s - 1))}
                  disabled={activeStep === 0}
                  className="rounded-lg border border-(--line) bg-white px-3 py-1.5 text-xs font-medium text-(--ink-2) hover:bg-(--sunken) disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  ← Prev
                </button>
                <button
                  onClick={() => setActiveStep((s) => Math.min(slideCount - 1, s + 1))}
                  disabled={activeStep === slideCount - 1}
                  className="rounded-lg border border-(--line) bg-white px-3 py-1.5 text-xs font-medium text-(--ink-2) hover:bg-(--sunken) disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Next →
                </button>
              </div>
            </div>

            {/* Slide content */}
            {isOverview ? (
              <PlanFields sessionPlan={sessionPlan} />
            ) : (
              <PlanStepCard
                key={steps[activeStep - 1].step_id}
                step={steps[activeStep - 1]}
                index={activeStep - 1}
              />
            )}
          </div>
        );
      })()}
    </div>
  );
}

interface Section {
  label: string;
  items?: string[];
  ids?: (string | undefined)[];
  subSections?: { label: string; items: string[] }[];
}

/** Renders plan-level fields: objectives, entry behaviour, materials, references. */
function PlanFields({ sessionPlan }: { sessionPlan: SessionPlanData }) {
  const sections: Section[] = [];

  if (sessionPlan.curriculum_objectives?.length) {
    sections.push({
      label: "Curriculum Objectives",
      items: sessionPlan.curriculum_objectives.map((o) => o.objective_text),
    });
  }
  if (sessionPlan.lesson_plan_objectives?.length) {
    sections.push({
      label: "Lesson Plan Objectives",
      items: sessionPlan.lesson_plan_objectives.map((o) => o.objective_text),
      ids: sessionPlan.lesson_plan_objectives.map((o) => o.lesson_objective_id),
    });
  }
  if (sessionPlan.entry_behaviour?.length) {
    sections.push({ label: "Entry Behaviour", items: sessionPlan.entry_behaviour });
  }

  if (sessionPlan.instructional_materials?.length) {
    sections.push({
      label: "Instructional Materials",
      items: sessionPlan.instructional_materials,
    });
  }
  const hasRefs = !!sessionPlan.references?.length;

  if (sections.length === 0 && !hasRefs) return null;

  return (
    <div className="space-y-4">
      {sections.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {sections.map((section) => (
        <div key={section.label} className="rounded-xl border border-(--line) bg-white p-4">
          <h3 className="text-xs font-semibold text-(--faint) uppercase tracking-wider mb-2">
            {section.label}
          </h3>
          {section.subSections ? (
            <div className="space-y-3">
              {section.subSections.map((sub) => (
                <div key={sub.label}>
                  <p className="text-[0.625rem] font-semibold text-(--faint) uppercase tracking-wider mb-1">
                    {sub.label}
                  </p>
                  <ul className="space-y-1">
                    {sub.items.map((item, i) => (
                      <li key={i} className="text-sm text-(--ink-2) flex gap-2">
                        <span className="text-(--faint) shrink-0">&#8226;</span>
                        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <ul className="space-y-1">
              {section.items?.map((item, i) => (
                <li
                  key={i}
                  data-objective-id={section.ids?.[i]}
                  className="text-sm text-(--ink-2) flex gap-2"
                >
                  <span className="text-(--faint) shrink-0">&#8226;</span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
          ))}
        </div>
      ) : null}
      {hasRefs ? (
        <div className="rounded-xl border border-(--line) bg-white p-4">
          <h3 className="text-xs font-semibold text-(--faint) uppercase tracking-wider mb-2">
            References
          </h3>
          <SourceReferences references={sessionPlan.references!} />
        </div>
      ) : null}
    </div>
  );
}
