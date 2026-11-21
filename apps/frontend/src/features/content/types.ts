import type { ContentTypeSlug, Level, Spec } from "@calm/react";

export type Engine = "builtin" | "mcp";

export type Audience = "teacher" | "learner";

export type GeneratorInfo = {
  level: Level;
  /** What drives the model: a DSPy program (`dspy-pipeline`) or the content engine (`engine`). */
  harness: "dspy-pipeline" | "engine";
  /** Where the content's schema lives: written in the program, or read from a spec. */
  schema_source: "code" | "spec";
  /** A pipeline name such as `2026-09-02`, or the plugin that holds the spec. */
  ref: string;
  status: "default" | "available" | "retired";
  spec_revision: number | null;
};

export type ContentTypeInfo = {
  type: ContentTypeSlug;
  /** What a person calls it. */
  label: string;
  audience: Audience;
  engine: Engine;
  /** Whether a frozen plan version generates it; a lesson plan is made from its lesson. */
  made_from_a_plan_version: boolean;
  spec: Spec;
  /** Its plugin was removed: the content made stays readable, and nothing new is generated. */
  retired: boolean;
  generators: GeneratorInfo[];
};

export type ReviewStatus = "pending" | "approved" | "rejected";

export type ContentSummary = {
  id: string;
  type: ContentTypeSlug;
  level: Level;
  plan_version_id: string;
  student_id: string | null;
  /** Echoed back on approval; an approval of an older version is refused. */
  version: number;
  /** The version learners see; none until one is approved. `version` is the newest. */
  approved_version?: number | null;
  review_status: ReviewStatus;
  /** Why the teacher rejected it or withdrew it. */
  review_reason: string | null;
  created_at: string | null;
  /** Its lesson's study has concluded: it can be read, never changed. */
  read_only: boolean;
  /** Where it came from, and the spec revision, pipeline and sources it was generated with. */
  provenance: {
    origin?: Origin;
    specification?: { kind: string; revision: number };
    pipeline?: string;
    /** The generator that made it: its harness, schema source and ref. */
    generator?: {
      harness: string;
      schema: string;
      ref: string;
      spec_revision?: number;
    };
    expert_sources?: ExpertSources;
    lesson_note?: { id: string; version: number; origin: Origin | null } | null;
  };
};

export type ReviewedCheck = {
  check: string;
  passed: boolean;
  message: string | null;
};

export type CitedPassage = {
  source_ref: string;
  title: string | null;
  excerpt: string;
};

export type ReviewRecord = {
  version: number;
  checks: ReviewedCheck[];
  passages: CitedPassage[];
};

export type ContentItem = ContentSummary & {
  content: Record<string, unknown>;
  review: ReviewRecord | null;
  /** Its type's plugin makes it into a file, which can be downloaded. */
  has_file: boolean;
};

export type Revision = {
  turn_number: number;
  feedback: string;
  summary: string | null;
  created_at: string;
};

export type Approval = {
  id: string;
  approved_version: number;
  approved_by: string | null;
  approved_at: string;
};

export type Origin = "teacher" | "study_record" | "generated";

export type ExpertSources = "lesson-note" | "textbook" | "both";
