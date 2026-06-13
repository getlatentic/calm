import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/shared/components/ui/Card";
import { Button } from "@/shared/components/ui/Button";
import { Select } from "@/shared/components/ui/Form";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { formSchema, FormValues } from "../schemas";
import { useEffect } from "react";

interface GeneratorFormProps {
  onGenerate: (values: FormValues) => void;
  isGenerating: boolean;
  selectedSession?: {
    term: string;
    week: number;
    session_id: string;
    topic: string;
    subtopic_title: string;
  } | null;
  /** Whether a plan already exists. When true the generate button is demoted so
   *  the downstream "Approve Plan" stays the sole primary action. */
  hasPlan?: boolean;
}

/**
 * Renders the compact lesson-plan input row used above the generated output.
 */
export const GeneratorForm = ({
  onGenerate,
  isGenerating,
  selectedSession,
  hasPlan = false,
}: GeneratorFormProps) => {
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      subject: "Mathematics (General)",
      grade: "SS1",
      term: "First Term",
      week: 1,
      session_id: "",
      teacher_id: "",
    },
  });

  const { currentWorkspace } = useTeachingWorkspace();

  // Auto-sync form with workspace
  useEffect(() => {
    if (currentWorkspace) {
      if (currentWorkspace.subject_name) {
        const subject =
          currentWorkspace.subject_name === "Mathematics"
            ? "Mathematics (General)"
            : currentWorkspace.subject_name;
        form.setValue("subject", subject as FormValues["subject"]);
      }
      if (currentWorkspace.grade_level)
        form.setValue("grade", currentWorkspace.grade_level);
      if (currentWorkspace.teacher_id)
        form.setValue("teacher_id", currentWorkspace.teacher_id);
    }
  }, [currentWorkspace, form]);

  // Sync selected session
  useEffect(() => {
    if (selectedSession) {
      form.setValue("term", selectedSession.term);
      form.setValue("week", selectedSession.week);
      form.setValue("session_id", selectedSession.session_id);
    }
  }, [selectedSession, form]);

  /* Removed unused subject/grade watches */

  return (
    <Card padding="none" className="animate-fade-up delay-1">
      <form
        onSubmit={form.handleSubmit(onGenerate)}
        className="flex flex-col gap-4 p-5 xl:flex-row xl:items-center xl:justify-between"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-4 xl:flex-row xl:items-center">
          <CardHeader className="mb-0 xl:w-56 xl:shrink-0">
            <CardTitle>Plan Inputs</CardTitle>
            <CardDescription>
              Uses curriculum + reference textbook metadata
            </CardDescription>
          </CardHeader>

          {!currentWorkspace ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:w-[20rem] xl:shrink-0">
              <Select
                label="Subject"
                {...form.register("subject")}
                error={form.formState.errors.subject?.message}
              >
                <option value="Mathematics (General)">
                  Mathematics (General)
                </option>
                <option value="Mathematics (Further)">
                  Mathematics (Further)
                </option>
              </Select>
              <Select
                label="Class"
                {...form.register("grade")}
                error={form.formState.errors.grade?.message}
              >
                <option value="SS1">SS1</option>
              </Select>
            </div>
          ) : (
            <>
              <input type="hidden" {...form.register("subject")} />
              <input type="hidden" {...form.register("grade")} />
            </>
          )}

          {selectedSession ? (
            <div className="min-w-0 flex-1 animate-in fade-in">
              <div className="rounded-xl border border-(--accent-soft) bg-(--accent-soft)/50 px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-[10px] mobile-label text-(--accent)">
                    SELECTED TOPIC
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-wide text-(--faint)">
                    Week {selectedSession.week}
                  </span>
                </div>
                <p className="mt-1 font-medium text-(--ink) leading-tight">
                  {selectedSession.subtopic_title}
                </p>
                <p className="mt-1 text-sm text-(--ink-2)">
                  {selectedSession.topic}
                </p>
              </div>

              <input type="hidden" {...form.register("term")} />
              <input type="hidden" {...form.register("week", { valueAsNumber: true })} />
              <input type="hidden" {...form.register("session_id")} />
            </div>
          ) : (
            <div className="flex min-h-24 flex-1 items-center rounded-xl border border-dashed border-border bg-muted/5 px-4 text-sm text-muted-foreground">
              <p>
                Select a lesson unit from the syllabus map to begin planning.
              </p>
            </div>
          )}
        </div>

        <Button
          type="submit"
          isLoading={isGenerating}
          disabled={!selectedSession}
          size="lg"
          variant={hasPlan ? "outline" : "primary"}
          className="w-full xl:min-w-[16rem] xl:w-auto xl:shrink-0"
        >
          {isGenerating
            ? "Generating..."
            : hasPlan
              ? "Regenerate Plan"
              : "Generate Lesson Plan"}
        </Button>
      </form>
    </Card>
  );
};
