import { z } from "zod";

export const PREFERENCES = [
  "Worked examples",
  "Socratic prompts",
  "Guided practice",
  "Quick checks",
  "Exit tickets",
];

export const formSchema = z.object({
  subject: z.string().min(1),
  grade: z.string().min(1),
  term: z.string().min(1),
  week: z.coerce.number().min(1).max(13),
  session_id: z.string().min(1, "Please select a session"),
  time_budget_minutes: z.coerce.number().min(10).max(120),
  pedagogy_preferences: z.array(z.string()).default([]),
  language_level: z.string().min(1),
  teacher_id: z.string().min(1),
});

export type FormValues = z.infer<typeof formSchema>;
