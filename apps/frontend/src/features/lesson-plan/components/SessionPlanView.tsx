"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkMath from "remark-math";
import rehypeMathjax from "rehype-mathjax/browser";
import { LessonStepStructured, ContentBlock } from "@/shared/types/lesson-schema";
import { ContentBlockRenderer } from "@/shared/components/renderer/ContentBlockRenderer";
import { SourceReferences } from "@/shared/components/references/SourceReferences";

declare global {
  interface Window {
    MathJax?: {
      typesetPromise?: (elements?: Element[]) => Promise<unknown>;
      startup?: { promise?: Promise<unknown> };
    };
  }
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
interface SessionPlanData {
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
      <script
        dangerouslySetInnerHTML={{
          __html: `
            window.MathJax = {
              tex: {
                inlineMath: [['\\\\(', '\\\\)'], ['$', '$']],
                displayMath: [['\\\\[', '\\\\]'], ['$$', '$$']]
              },
              svg: { fontCache: 'global' }
            };
          `,
        }}
      />
      <Script
        id="mathjax-script"
        src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js"
        strategy="afterInteractive"
        onLoad={() => setMathJaxReady(true)}
      />
      {/* Header: Subject, Grade, Term, Week */}
      {metadata && (
        <div className="rounded-xl bg-gray-50 border border-gray-100 p-4">
          <div className="flex flex-wrap gap-3 text-sm">
            {metadata.subject && (
              <span className="rounded-full bg-white border border-gray-200 px-3 py-1 font-medium">
                {metadata.subject}
              </span>
            )}
            {metadata.grade && (
              <span className="rounded-full bg-white border border-gray-200 px-3 py-1">
                {metadata.grade}
              </span>
            )}
            {metadata.term && (
              <span className="rounded-full bg-white border border-gray-200 px-3 py-1">
                {metadata.term}
              </span>
            )}
            {metadata.week != null && (
              <span className="rounded-full bg-white border border-gray-200 px-3 py-1">
                Week {metadata.week}
              </span>
            )}
          </div>
          {(metadata.topic || metadata.subtopic) && (
            <div className="mt-3 space-y-0.5">
              {metadata.topic && (
                <p className="text-sm font-semibold text-gray-800">
                  {metadata.topic}
                </p>
              )}
              {metadata.subtopic && (
                <p className="text-sm text-gray-500">{metadata.subtopic}</p>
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
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  {slideLabel}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {Array.from({ length: slideCount }).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveStep(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === activeStep
                        ? "w-6 bg-orange-500"
                        : "w-1.5 bg-gray-200 hover:bg-gray-300"
                    }`}
                    aria-label={i === 0 ? "Overview" : `Step ${i}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setActiveStep((s) => Math.max(0, s - 1))}
                  disabled={activeStep === 0}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  ← Prev
                </button>
                <button
                  onClick={() => setActiveStep((s) => Math.min(slideCount - 1, s + 1))}
                  disabled={activeStep === slideCount - 1}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Next →
                </button>
              </div>
            </div>

            {/* Slide content */}
            {isOverview ? (
              <PlanFields sessionPlan={sessionPlan} />
            ) : (
              <StepCard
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
        <div key={section.label} className="rounded-xl border border-gray-100 bg-white p-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            {section.label}
          </h3>
          {section.subSections ? (
            <div className="space-y-3">
              {section.subSections.map((sub) => (
                <div key={sub.label}>
                  <p className="text-[0.625rem] font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    {sub.label}
                  </p>
                  <ul className="space-y-1">
                    {sub.items.map((item, i) => (
                      <li key={i} className="text-sm text-gray-700 flex gap-2">
                        <span className="text-gray-300 shrink-0">&#8226;</span>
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
                  className="text-sm text-gray-700 flex gap-2"
                >
                  <span className="text-gray-300 shrink-0">&#8226;</span>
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
        <div className="rounded-xl border border-gray-100 bg-white p-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            References
          </h3>
          <SourceReferences references={sessionPlan.references!} />
        </div>
      ) : null}
    </div>
  );
}

/** Renders a single instructional step with its metadata and content blocks. */
function StepCard({
  step,
  index,
}: {
  step: LessonStepStructured;
  index: number;
}) {
  // Fallback: old plans stored content blocks under `items`
  const blocks =
    step.blocks ?? (step as unknown as { items?: ContentBlock[] }).items ?? [];
  const minutes =
    step.duration_minutes ??
    (step as unknown as { estimated_minutes?: number }).estimated_minutes;
  const badgeLabel =
    step.instructional_type ??
    step.step_kind ??
    step.type;
  const hasActivities = Boolean(
    (step.teacher_activities?.length ?? 0) || (step.student_activities?.length ?? 0)
  );
  const hasBlocks = blocks.length > 0;
  const hasContent = Boolean((step as unknown as { content?: string }).content?.trim());

  return (
    <div
      data-step-id={step.step_id}
      className="rounded-xl border border-gray-200 bg-white overflow-hidden"
    >
      {/* Step header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 bg-gray-50/50">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-400">
            Step {index + 1}
          </span>
          <span className="rounded-full bg-orange-100 text-orange-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            {badgeLabel}
          </span>
          <h3 className="text-sm font-semibold text-gray-900">{step.title}</h3>
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-400">
          {step.mode && <span>{step.mode}</span>}
          {minutes != null && <span>{minutes} min</span>}
        </div>
      </div>

      {/* Teacher/Student activities */}
      {hasActivities ? (
        <div className="grid sm:grid-cols-2 gap-0 border-b border-gray-100">
          {step.teacher_activities?.length ? (
            <div className="p-3 border-r border-gray-100">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Teacher Activities
              </p>
              <ul className="space-y-0.5">
                {step.teacher_activities.map((a, i) => (
                  <li key={i} className="text-xs text-gray-600">
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {step.student_activities?.length ? (
            <div className="p-3">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Student Activities
              </p>
              <ul className="space-y-0.5">
                {step.student_activities.map((a, i) => (
                  <li key={i} className="text-xs text-gray-600">
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {hasContent ? (
        <div className="p-4 border-b border-gray-100">
          <div className="prose prose-slate max-w-none text-[color:var(--ink)]">
            <Markdown
              remarkPlugins={[remarkBreaks, remarkMath]}
              rehypePlugins={[rehypeMathjax]}
            >
              {(step as unknown as { content?: string }).content || ""}
            </Markdown>
          </div>
        </div>
      ) : null}

      {/* Content blocks (fallback to `items` for plans saved before the rename) */}
      {hasBlocks ? (
        <div className="p-4 space-y-3">
          {blocks.map((block: ContentBlock, i: number) => (
            <div key={block.id || `block-${i}`} data-block-id={block.id}>
              <ContentBlockRenderer block={block} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
