import { z } from "zod";

export const formSchema = z.object({
  subject: z.string().min(1),
  grade: z.string().min(1),
  term: z.string().min(1),
  week: z.coerce.number().min(1).max(13),
  session_id: z.string().min(1, "Please select a session"),
  teacher_id: z.string().min(1),
});

export type FormValues = z.infer<typeof formSchema>;
