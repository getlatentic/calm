/** A content type, as the API names it: a built-in type, or any type registered since. */

export type ContentTypeSlug = string;

/** How content of a type is built: its own generator, or the content engine over MCP. */

/** What one part of drafted content covers. */

export type Unit =
  "lesson" | "curriculum_objective" | "lesson_objective" | "plan_step";

/** One shape an item of a mixed list may take, named by the item's `kind`. */

export type PartKind = {
  name: string;
  description: string;
  fields: PartField[];
};

/**
 * One field of a part. A `group` holds one object with `fields`; an `items` field lists
 * objects with `fields`, or with the fields of one of its `kinds` each.
 */

export type PartField = {
  name: string;
  description: string;
  type:
    | "text"
    | "markdown"
    | "tikz"
    | "maths"
    | "whole_number"
    | "yes_no"
    | "list"
    | "group"
    | "items";
  required: boolean;
  fields?: PartField[];
  kinds?: PartKind[];
  options?: string[];
  min_items?: number;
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
  /** Set for a type drafted part by part: what one part covers, and the fields of a part. */
  unit: Unit | null;
  parts: PartField[] | null;
  /** The fields of the part written once for the whole lesson, when there is one. */
  lesson_parts: PartField[] | null;
  /** The skills its content is written with, each pinned at a revision. */
  skills: { skill: string; revision: number }[];
};

/** Teaching content is for the teacher; learning material is for learners. */

/** One way of making a type's content; the default is what new content is made with. */

/** The checks a version passed and the passages it was given, as recorded when it was written. */

/** One thing the chat showed while content was made: a message, the agent's text, or a tool call. */

/** Where a piece of content came from. */

/** The expert content a revision note is grounded in. */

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
  sections: EngineSection[];
  /** A slide deck's cover, set by the app when it saved the deck; older decks have none. */
  cover?: { title: string; subtitle: string; objectives: string[] };
};

export type EngineSection = {
  unit_id: string;
  /** Which kind of unit the section is for; content stored before it was recorded has none. */
  unit?: Unit;
  label: string;
  part: Record<string, unknown>;
};
