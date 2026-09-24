/** A content type, as the API names it. */
export type ContentTypeSlug = "revision-note" | "class-test" | "lesson-note" | "lesson-plan";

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
};

/** Teaching content is for the teacher; learning material is for learners. */
export type Audience = "teacher" | "learner";

export type ContentTypeInfo = {
  type: ContentTypeSlug;
  /** What a person calls it. */
  label: string;
  audience: Audience;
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
