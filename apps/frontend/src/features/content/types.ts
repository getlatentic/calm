import type { Level, Spec } from "@calm/react";

export type Engine = "builtin" | "mcp";

export type Audience = "learner" | "teacher";

export type GeneratorInfo = {
  /** What drives the model: a DSPy program (`dspy-pipeline`) or the content engine (`engine`). */
  harness: "dspy-pipeline" | "engine";
  level: Level;
  /** A pipeline name such as `2026-09-02`, or the plugin that holds the spec. */
  ref: string;
  /** Where the content's schema lives: written in the program, or read from a spec. */
  schema_source: "code" | "spec";
  spec_revision: null | number;
  status: "available" | "default" | "retired";
};

export type ContentTypeInfo = {
  audience: Audience;
  engine: Engine;
  generators: GeneratorInfo[];
  /** What a person calls it. */
  label: string;
  /** Whether a frozen plan version generates it; a lesson plan is made from its lesson. */
  made_from_a_plan_version: boolean;
  /** Its plugin was removed: the content made stays readable, and nothing new is generated. */
  retired: boolean;
  spec: Spec;
  type: string;
};

export type ReviewStatus = "approved" | "pending" | "rejected";

export type ContentSummary = {
  /** The version learners see; none until one is approved. `version` is the newest. */
  approved_version?: null | number;
  created_at: null | string;
  id: string;
  level: Level;
  plan_version_id: string;
  /** Where it came from, and the spec revision, pipeline and sources it was generated with. */
  provenance: {
    expert_sources?: ExpertSources;
    /** The generator that made it: its harness, schema source and ref. */
    generator?: {
      harness: string;
      ref: string;
      schema: string;
      spec_revision?: number;
    };
    lesson_note?: null | { id: string; origin: null | Origin; version: number; };
    origin?: Origin;
    pipeline?: string;
    specification?: { kind: string; revision: number };
  };
  /** Its lesson's study has concluded: it can be read, never changed. */
  read_only: boolean;
  /** Why the teacher rejected it or withdrew it. */
  review_reason: null | string;
  review_status: ReviewStatus;
  student_id: null | string;
  type: string;
  /** Echoed back on approval; an approval of an older version is refused. */
  version: number;
};

export type ReviewedCheck = {
  check: string;
  message: null | string;
  passed: boolean;
};

export type CitedPassage = {
  excerpt: string;
  source_ref: string;
  title: null | string;
};

export type ReviewRecord = {
  checks: ReviewedCheck[];
  passages: CitedPassage[];
  version: number;
};

export type ContentItem = ContentSummary & {
  content: Record<string, unknown>;
  /** Its type's plugin makes it into a file, which can be downloaded. */
  has_file: boolean;
  review: null | ReviewRecord;
};

export type Revision = {
  created_at: string;
  feedback: string;
  summary: null | string;
  turn_number: number;
};

export type Approval = {
  approved_at: string;
  approved_by: null | string;
  approved_version: number;
  id: string;
};

export type Origin = "generated" | "study_record" | "teacher";

export type ExpertSources = "both" | "lesson-note" | "textbook";
