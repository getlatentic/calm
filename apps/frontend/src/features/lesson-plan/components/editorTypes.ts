export type Activity = {
  who: "teacher" | "student";
  what: string;
  [key: string]: unknown;
};

export type Step = {
  step_id: string;
  title: string;
  content: string;
  estimated_minutes?: number | null;
  activities?: Activity[];
  [key: string]: unknown;
};

export type Objective = {
  lesson_objective_id: string;
  objective_text: string;
  [key: string]: unknown;
};
