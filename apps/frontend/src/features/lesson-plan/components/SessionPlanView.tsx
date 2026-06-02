"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkMath from "remark-math";
import rehypeMathjax from "rehype-mathjax/browser";
import { LessonStepStructured, ContentBlock } from "@/shared/types/lesson-schema";
import { ContentBlockRenderer } from "@/shared/components/renderer/ContentBlockRenderer";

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
  }, [mathJaxReady, sessionPlan]);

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

      {/* Plan-level NERDC fields */}
      <PlanFields sessionPlan={sessionPlan} />

      {/* Steps */}
      {sessionPlan.steps.map((step, index) => (
        <StepCard key={step.step_id} step={step} index={index} />
      ))}
    </div>
  );
}

/** Renders plan-level fields: objectives, entry behaviour, materials, references. */
function PlanFields({ sessionPlan }: { sessionPlan: SessionPlanData }) {
  const sections: { label: string; items: string[]; ids?: (string | undefined)[] }[] = [];

  if (sessionPlan.curriculum_objectives?.length) {
    sections.push({
      label: "Curriculum Objectives",
      items: sessionPlan.curriculum_objectives.map((objective) => objective.objective_text),
    });
  }
  if (sessionPlan.lesson_plan_objectives?.length) {
    sections.push({
      label: "Lesson Plan Objectives",
      items: sessionPlan.lesson_plan_objectives.map((objective) => objective.objective_text),
      ids: sessionPlan.lesson_plan_objectives.map((objective) => objective.lesson_objective_id),
    });
  }
  if (sessionPlan.entry_behaviour?.length) {
    sections.push({
      label: "Entry Behaviour",
      items: sessionPlan.entry_behaviour,
    });
  }
  if (sessionPlan.instructional_materials?.length) {
    sections.push({
      label: "Instructional Materials",
      items: sessionPlan.instructional_materials,
    });
  }
  if (sessionPlan.references?.length) {
    sections.push({ label: "References", items: sessionPlan.references });
  }

  if (sections.length === 0) return null;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {sections.map((section) => (
        <div
          key={section.label}
          className="rounded-xl border border-gray-100 bg-white p-4"
        >
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            {section.label}
          </h3>
          <ul className="space-y-1">
            {section.items.map((item, i) => (
              <li
                key={i}
                data-objective-id={section.ids?.[i]}
                className="text-sm text-gray-700 flex gap-2"
              >
                <span className="text-gray-300 shrink-0">&#8226;</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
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
