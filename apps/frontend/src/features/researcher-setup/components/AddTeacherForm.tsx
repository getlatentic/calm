import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

import { useCreateTeacher } from "../hooks/useSchoolSetup";

const schema = z.object({
  full_name: z.string().min(1, "Name is required."),
  email: z.email("A valid email is required."),
});

type Values = z.infer<typeof schema>;

/**
 * Onboards a new teacher (name + email) so they appear in the "Assign teacher" list below.
 * They sign in with the Google account of that email.
 */
export function AddTeacherForm() {
  const create = useCreateTeacher();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: "", email: "" },
  });

  const submit = form.handleSubmit(async (values) => {
    await create.mutateAsync(values);
    form.reset();
  });

  return (
    <form
      className="grid gap-3 md:grid-cols-[1fr_1fr_auto]"
      onSubmit={(event) => {
        void submit(event);
      }}
    >
      <Input placeholder="Teacher full name" {...form.register("full_name")} />
      <Input placeholder="Google account email" {...form.register("email")} />
      <Button isLoading={create.isPending} type="submit">
        Add teacher
      </Button>
      {create.isError && (
        <p className="text-xs text-destructive md:col-span-3">
          Couldn&apos;t add the teacher. An account may already use that email.
        </p>
      )}
    </form>
  );
}
