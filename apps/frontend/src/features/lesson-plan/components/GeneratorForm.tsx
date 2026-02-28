import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/shared/components/ui/Card";
import { Button } from "@/shared/components/ui/Button";
import { Select, Input } from "@/shared/components/ui/Form";
import { useTeacher } from "@/features/personalization/context/TeacherContext";
import { formSchema, FormValues, PREFERENCES } from "../schemas";
import { useEffect } from "react";

interface GeneratorFormProps {
  onGenerate: (values: FormValues) => void;
  isGenerating: boolean;
  selectedSession?: {
    term: string;
    week: number;
    session_id: string;
    topic: string;
    sub_topic: string;
  } | null;
}

export const GeneratorForm = ({
  onGenerate,
  isGenerating,
  selectedSession,
}: GeneratorFormProps) => {
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      subject: "Mathematics (General)",
      grade: "SS1",
      term: "First Term",
      week: 1,
      session_id: "",
      time_budget_minutes: 40,
      pedagogy_preferences: ["Worked examples", "Guided practice"],
      language_level: "simple",
      teacher_id: "",
    },
  });

  const { currentWorkspace } = useTeacher();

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

  const selectedPreferences = useWatch({
    control: form.control,
    name: "pedagogy_preferences",
  });

  // const { data: sessions, isLoading: isLoadingSessions } = useSessions(...) - Removed in favor of SequentialNavigator

  const togglePreference = (value: string) => {
    const current = form.getValues("pedagogy_preferences");
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    form.setValue("pedagogy_preferences", next, { shouldValidate: true });
  };

  return (
    <Card className="animate-fade-up delay-1">
      <CardHeader>
        <CardTitle>Plan Inputs</CardTitle>
        <CardDescription>
          Uses curriculum + reference textbook metadata
        </CardDescription>
      </CardHeader>

      <form onSubmit={form.handleSubmit(onGenerate)} className="space-y-6 p-6">
        {!currentWorkspace ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
              label="Grade"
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

        <div className="space-y-6">
          {selectedSession ? (
            <div className="animate-in fade-in space-y-4">
              <div className="p-3 bg-orange-50/50 border border-orange-100 rounded-lg">
                <span className="text-[10px] mobile-label text-orange-600 block mb-1">
                  SELECTED TOPIC
                </span>
                <p className="font-medium text-gray-900 leading-tight">
                  {selectedSession.sub_topic}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {selectedSession.topic}
                </p>
              </div>

              {/* Hidden Fields for Session Context */}
              <input type="hidden" {...form.register("term")} />
              <input type="hidden" {...form.register("week")} />
              <input type="hidden" {...form.register("session_id")} />

              <div className="grid grid-cols-1 gap-4">
                <Input
                  label="Time Budget (min)"
                  type="number"
                  {...form.register("time_budget_minutes", {
                    valueAsNumber: true,
                  })}
                  error={form.formState.errors.time_budget_minutes?.message}
                />
              </div>
            </div>
          ) : (
            <div className="text-center py-12 px-4 text-muted-foreground bg-muted/5 rounded-lg border border-dashed border-border">
              <p>
                Select a lesson unit from the syllabus map to begin planning.
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-(--ink)">
            Pedagogy Preferences
          </label>
          <div className="flex flex-wrap gap-2">
            {PREFERENCES.map((pref) => {
              const active = selectedPreferences?.includes(pref) ?? false;
              return (
                <button
                  key={pref}
                  type="button"
                  className={`px-3 py-1.5 rounded-full text-sm border transition-all ${
                    active
                      ? "bg-(--accent-soft) border-(--accent) text-(--accent-deep)"
                      : "bg-white border-(--line) text-(--muted) hover:border-(--ink)"
                  }`}
                  onClick={() => togglePreference(pref)}
                >
                  {pref}
                </button>
              );
            })}
          </div>
        </div>

        <Select
          label="Language Level"
          {...form.register("language_level")}
          error={form.formState.errors.language_level?.message}
        >
          <option value="simple">Simple</option>
          <option value="standard">Standard</option>
          <option value="advanced">Advanced</option>
        </Select>

        <Button
          type="submit"
          isLoading={isGenerating}
          disabled={!selectedSession}
          size="lg"
          className="w-full"
        >
          {isGenerating ? "Generating..." : "Generate Lesson Plan"}
        </Button>
      </form>
    </Card>
  );
};
