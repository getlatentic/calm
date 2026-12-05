import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useRouter } from "@/shared/router";

import { useCreateInvestigation } from "../hooks/useInvestigations";

const formSchema = z.object({
  title: z.string().min(1, "Name the study."),
  description: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

/** The new-study form: its fields, validation, and the create that follows a valid submit. */
export function useNewInvestigationForm() {
  const router = useRouter();
  const createMutation = useCreateInvestigation();

  const { register, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: "", description: "" },
  });

  const submit = handleSubmit(async (values) => {
    const description = values.description?.trim();
    const investigation = await createMutation.mutateAsync({
      title: values.title,
      description: description?.length ? description : null,
    });
    router.push(`/research/investigations/${investigation.investigation_id}`);
  });

  return {
    register,
    submit,
    titleError: formState.errors.title?.message,
    creating: createMutation.isPending,
    createFailed: createMutation.isError,
  };
}

export type NewInvestigationForm = ReturnType<typeof useNewInvestigationForm>;
