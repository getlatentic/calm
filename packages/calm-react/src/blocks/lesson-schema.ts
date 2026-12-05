type ContentBlockType =
  | "explanation"
  | "practice"
  | "visual"
  | "worked_example";

/** One action in a lesson-plan sequence, mirroring the backend `StepActivity`. */
export type StepActivity = {
  /** A student activity only: whether it gives the students work of their own to do. */
  sets_work?: boolean;
  what: string;
  who: "student" | "teacher";
}

type BaseContentBlock = {
  // Generated UUID for keying; blocks saved before ids existed lack it
  id?: string;
  type: ContentBlockType;
}

export type ExplanationBlock = BaseContentBlock & {
  // Markdown supported
  content: string;
  type: "explanation";
}

export type VisualBlock = BaseContentBlock & {
  caption?: string;
  // For dynamic diagrams (e.g., { hour: 13, divisor: 12 })
  data?: Record<string, unknown>;
  source_anchor_id?: string;
  source_html_path?: string;
  source_record_id?: string;
  /** A drawing the teacher made herself, as its TikZ source. */
  source_tikz?: string;
  type: "visual";
  // For static images
  url?: string;
  variant: "diagram_clock" | "diagram_number_line" | "diagram_tikz" | "image";
}

export type WorkedExampleBlock = BaseContentBlock & {
  final_answer: string;
  problem: string;
  steps: {
    // Markdown
    content: string;
    label: string;
  }[];
  type: "worked_example";
}

export type PracticeBlock = BaseContentBlock & {
  answer: string;
  hints?: string[];
  lesson_objective_id?: null | string;
  question: string;
  type: "practice";
}

export type ContentBlock =
  | ExplanationBlock
  | PracticeBlock
  | VisualBlock
  | WorkedExampleBlock;

export type LessonStepStructured = {
  /** What happens in this step, in the order it runs. */
  activities?: StepActivity[];
  blocks?: ContentBlock[];
  /**
   * Teacher-facing narrative/summary for the step (Markdown + LaTeX). Steps without
   * content blocks (e.g. intro/conclusion) carry their material here.
   */
  content?: string;
  duration_minutes?: number;
  estimated_minutes?: number;
  instructional_type?:
    | "check"
    | "example"
    | "explain"
    | "explain_example_practice"
    | "explain_only"
    | "explain_practice"
    | "practice"
    | null;
  kc_type?: "concept" | "procedure" | "representation" | null;
  lesson_objective_id?: null | string;
  step_id: string;
  step_kind?: "core" | "evaluation" | "intro";
  /** The step's kind as the lesson-plan endpoint sends it. */
  step_role?: "core" | "evaluation" | "intro";
  title: string;
  type: string;
}
