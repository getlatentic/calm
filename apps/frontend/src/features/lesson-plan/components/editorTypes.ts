export type Activity = {
  [key: string]: unknown;
  what: string;
  who: "student" | "teacher";
};

export type Step = {
  [key: string]: unknown;
  activities?: Activity[];
  content: string;
  estimated_minutes?: null | number;
  step_id: string;
  title: string;
};

export type Objective = {
  [key: string]: unknown;
  lesson_objective_id: string;
  objective_text: string;
};
