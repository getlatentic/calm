/** A content type, as the API names it: a built-in type, or any type registered since. */
export type ContentTypeSlug = string;

/** How content of a type is built: its own generator, or the content engine over MCP. */
export type Engine = "builtin" | "mcp";

/** What one part of engine-built content covers. */
export type Unit = "lesson" | "lesson_objective" | "plan_step";

/** One field of an engine type's part. An `items` field lists objects with fields of its own. */
export type PartField = {
  name: string;
  description: string;
  type: "text" | "markdown" | "list" | "items";
  required: boolean;
  fields?: PartField[];
};

export type Level = "class" | "learner";

/** One revision of a type's spec: what content of the type is and must do. */
export type Spec = {
  revision: number;
  material: string;
  audience: string;
  levels: Level[];
  structure: string[];
  requirements: string[];
  adaptable: string[];
  /** Set for an engine type: what one part covers, and the fields of a part. */
  unit: Unit | null;
  parts: PartField[] | null;
};

/** Teaching content is for the teacher; learning material is for learners. */
export type Audience = "teacher" | "learner";

export type ContentTypeInfo = {
  type: ContentTypeSlug;
  /** What a person calls it. */
  label: string;
  audience: Audience;
  engine: Engine;
  /** Whether a frozen plan version generates it; a lesson plan is made from its lesson. */
  made_from_a_plan_version: boolean;
  spec: Spec;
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
  review_status: ReviewStatus;
  created_at: string | null;
  /** Its lesson's study has concluded: it can be read, never changed. */
  read_only: boolean;
  /** Where it came from, and the spec revision, pipeline and sources it was generated with. */
  provenance: {
    origin?: Origin;
    specification?: { kind: string; revision: number };
    pipeline?: string;
    expert_sources?: ExpertSources;
    lesson_note?: { id: string; version: number; origin: Origin | null } | null;
  };
};

export type ContentItem = ContentSummary & { content: Record<string, unknown> };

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

/** Where a piece of content came from. */
export type Origin = "teacher" | "study_record" | "generated";

/** The expert content a revision note is grounded in. */
export type ExpertSources = "lesson-note" | "textbook" | "both";

/** The note for one plan step, as markdown. */
export type NoteSection = { step_id: string; body: string };

export type LessonNoteManifest = {
  artefact_type: "lesson_note";
  plan_version_id: string;
  sections: NoteSection[];
};

/** Engine-built content: one checked part per unit, in the lesson's order. */
export type EngineManifest = {
  content_type: ContentTypeSlug;
  plan_version_id: string;
  unit: Unit;
  sections: { unit_id: string; label: string; part: Record<string, unknown> }[];
};
