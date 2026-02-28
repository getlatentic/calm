export type ContentBlockType =
  | "explanation"
  | "visual"
  | "worked_example"
  | "practice";

export interface BaseContentBlock {
  type: ContentBlockType;
  id: string; // generated UUID for keying
}

export interface ExplanationBlock extends BaseContentBlock {
  type: "explanation";
  content: string; // Markdown supported
}

export interface VisualBlock extends BaseContentBlock {
  type: "visual";
  variant: "image" | "diagram_clock" | "diagram_number_line";
  caption?: string;
  data?: Record<string, unknown>; // For dynamic diagrams (e.g., { hour: 13, divisor: 12 })
  url?: string; // For static images
}

export interface WorkedExampleBlock extends BaseContentBlock {
  type: "worked_example";
  problem: string;
  steps: {
    label: string;
    content: string; // Markdown
  }[];
  final_answer: string;
}

export interface PracticeBlock extends BaseContentBlock {
  type: "practice";
  question: string;
  answer: string;
  hints?: string[];
}

export type ContentBlock =
  | ExplanationBlock
  | VisualBlock
  | WorkedExampleBlock
  | PracticeBlock;

export interface LessonStepStructured {
  step_id: string;
  type: string;
  title: string;
  duration_minutes: number;
  blocks: ContentBlock[];
}
