import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { CreateResearchLearnerRequest } from "../types";

const learnerSchema = z.object({
  code: z.string().min(1, "Learner code is required."),
  full_name: z.string().min(1, "Learner name is required."),
  track: z.string().min(1, "Track is required."),
});

type LearnerFormValues = z.infer<typeof learnerSchema>;

/** The learner creation form for one class; after a save it clears all but the track. */
export function useSchoolLearnerForm({
  classId,
  grade,
  onSubmit,
}: {
  classId: string;
  grade: string;
  onSubmit: (values: CreateResearchLearnerRequest) => Promise<void>;
}) {
  const form = useForm<LearnerFormValues>({
    resolver: zodResolver(learnerSchema),
    defaultValues: {
      code: "",
      full_name: "",
      track: "General",
    },
  });

  const submit = form.handleSubmit(async (values) => {
    await onSubmit({
      ...values,
      class_id: classId,
      grade,
    });
    form.reset({
      code: "",
      full_name: "",
      track: values.track,
    });
  });

  return { form, submit };
}
