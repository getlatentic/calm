/** A content type, as the API names it. */
export type ContentTypeSlug = "revision-pack" | "class-test" | "lesson-note" | "lesson-plan";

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

export type ContentTypeInfo = { type: ContentTypeSlug; spec: Spec };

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
  /** Where it came from, and the spec revision and pipeline version it was generated with. */
  provenance: {
    origin?: Origin;
    specification?: { kind: string; revision: number };
    pipeline?: string;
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

/** The note for one plan step, as markdown. */
export type NoteSection = { step_id: string; body: string };

export type LessonNoteManifest = {
  artefact_type: "lesson_note";
  plan_version_id: string;
  sections: NoteSection[];
};
