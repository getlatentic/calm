/** How content of a type is built: its own generator, or the content engine over MCP. */

/** What one part of drafted content covers. */

export type Unit =
  "curriculum_objective" | "lesson" | "lesson_objective" | "plan_step";

/** One shape an item of a mixed list may take, named by the item's `kind`. */

export type PartKind = {
  description: string;
  fields: PartField[];
  name: string;
};

/**
 * One field of a part. A `group` holds one object with `fields`; an `items` field lists
 * objects with `fields`, or with the fields of one of its `kinds` each.
 */

export type PartField = {
  description: string;
  fields?: PartField[];
  kinds?: PartKind[];
  min_items?: number;
  name: string;
  options?: string[];
  required: boolean;
  type:
    | "group"
    | "items"
    | "list"
    | "markdown"
    | "maths"
    | "text"
    | "tikz"
    | "whole_number"
    | "yes_no";
};

export type Level = "class" | "learner";

/** One revision of a type's spec: what content of the type is and must do. */

export type Spec = {
  adaptable: string[];
  audience: string;
  /** The fields of the part written once for the whole lesson, when there is one. */
  lesson_parts: null | PartField[];
  levels: Level[];
  material: string;
  parts: null | PartField[];
  requirements: string[];
  revision: number;
  /** The skills its content is written with, each pinned at a revision. */
  skills: { revision: number; skill: string; }[];
  structure: string[];
  /** Set for a type drafted part by part: what one part covers, and the fields of a part. */
  unit: null | Unit;
};

/** Teaching content is for the teacher; learning material is for learners. */

/** One way of making a type's content; the default is what new content is made with. */

/** The checks a version passed and the passages it was given, as recorded when it was written. */

/** One thing the chat showed while content was made: a message, the agent's text, or a tool call. */

/** Where a piece of content came from. */

/** The expert content a revision note is grounded in. */

/** The note for one plan step, as markdown. */

export type NoteSection = { body: string; step_id: string; };

export type LessonNoteManifest = {
  artefact_type: "lesson_note";
  plan_version_id: string;
  sections: NoteSection[];
};

/** Engine-built content: one checked part per unit, in the lesson's order. */

export type EngineManifest = {
  /** The content type, as the API names it: a built-in type, or any type registered since. */
  content_type: string;
  /** A slide deck's cover, set by the app when it saved the deck; older decks have none. */
  cover?: { objectives: string[]; subtitle: string; title: string; };
  plan_version_id: string;
  sections: EngineSection[];
  unit: Unit;
};

export type EngineSection = {
  label: string;
  part: Record<string, unknown>;
  /** Which kind of unit the section is for; content stored before it was recorded has none. */
  unit?: Unit;
  unit_id: string;
};
