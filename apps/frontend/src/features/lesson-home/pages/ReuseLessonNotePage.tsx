import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { reuseLessonNote } from "@/features/content/api/reuseNote";
import { useLessonContent } from "@/features/content/hooks/useContent";
import type { ContentSummary } from "@/features/content/types";
import { useStudySources } from "@/features/class-evidence/hooks/useStudyResults";
import { PlanSourcePicker } from "@/features/lesson-plan/components/PlanSourcePicker";
import { ThisLesson } from "@/features/lesson-plan/components/ThisLesson";
import type { PlanSource } from "@/features/lesson-plan/api/reusePlan";
import { Button } from "@/shared/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/components/ui/toggle-group";
import { Link, useRouter } from "@/shared/router";

import { useLessonHome } from "../hooks/useLessonHome";

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

const day = (iso: string | null): string => (iso ? iso.slice(0, 10) : "");

function Notes({
  notes,
  chosen,
  onChoose,
}: {
  notes: ContentSummary[];
  chosen: string | null;
  onChoose: (id: string) => void;
}) {
  if (notes.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        That lesson has no lesson note yet.
      </p>
    );
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold text-foreground">
        Its lesson note
      </legend>
      <RadioGroup
        value={chosen}
        onValueChange={(value) => onChoose(value as string)}
        className="gap-2"
      >
        {notes.map((note) => (
          <label
            key={note.id}
            className="flex items-center gap-3 border border-border bg-card px-3 py-2 text-sm"
          >
            <RadioGroupItem value={note.id} />
            <span className="flex-1 text-foreground">
              Lesson note · version {note.version} · {day(note.created_at)}
            </span>
            <span className="text-xs text-muted-foreground">
              {note.review_status === "approved" ? "Approved" : "Not approved"}
            </span>
          </label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

/** The evaluation's lessons whose approved note has a section for every step of this plan. */
function EvaluationNotes({
  lessonPeriodId,
  chosen,
  onChoose,
}: {
  lessonPeriodId: string;
  chosen: string | null;
  onChoose: (id: string) => void;
}) {
  const sources = useStudySources(lessonPeriodId, true);
  const withNotes = (sources.data ?? []).filter(
    (source) => source.lesson_note_id && source.note_fits,
  );
  if (sources.isLoading) return null;
  if (withNotes.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        None of the evaluation&apos;s lessons has a lesson note that fits this
        plan&apos;s steps.
      </p>
    );
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold text-foreground">
        The evaluation&apos;s lesson
      </legend>
      <RadioGroup
        value={chosen}
        onValueChange={(value) => onChoose(value as string)}
        className="gap-2"
      >
        {withNotes.map((source) => (
          <label
            key={source.plan_version_id}
            className="flex items-center gap-3 border border-border bg-card px-3 py-2 text-sm"
          >
            <RadioGroupItem value={source.lesson_note_id as string} />
            <span className="flex-1 text-foreground">{source.lesson_title}</span>
            <span className="text-xs text-muted-foreground">
              Its note has every step of this plan
            </span>
          </label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

type Where = "lesson" | "evaluation";

const WHERE: { where: Where; label: string; hint: string }[] = [
  {
    where: "lesson",
    label: "Another lesson's note",
    hint: "A note from a lesson of any class you teach",
  },
  {
    where: "evaluation",
    label: "The evaluation's lesson note",
    hint: "The lesson note the study used",
  },
];

/**
 * Use the lesson note of another lesson's plan as this plan's note. It can be copied where the
 * plans have the same steps, as when this plan was reused from that one.
 */
export function ReuseLessonNotePage({
  lessonPeriodId,
}: {
  lessonPeriodId: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const home = useLessonHome(lessonPeriodId);
  const [where, setWhere] = useState<Where>("lesson");
  const [source, setSource] = useState<PlanSource | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const sourceVersion =
    source?.kind === "version" ? source.planVersionId : null;
  const notes = (useLessonContent(sourceVersion).data ?? []).filter(
    (item) => item.type === "lesson-note" && item.level === "class",
  );

  const copy = useMutation({
    mutationFn: (sourceId: string) =>
      reuseLessonNote(sourceId, home.planVersionId as string),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["content"] });
      router.push(`/app/content/${result.content_id}`);
    },
  });

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-6">
      <Link
        href={`/app/lessons/${lessonPeriodId}`}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ‹ Back to the lesson
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">
          Use an existing lesson note
        </h1>
        <p className="text-sm text-muted-foreground">
          Choose the lesson whose note you want. It is copied onto this
          lesson&apos;s plan, so the two plans need the same steps. You read it
          through and approve it as you would any note.
        </p>
      </header>
      {home.planVersionId === null && !home.isLoading ? (
        <p className="text-sm text-muted-foreground">
          Approve this lesson&apos;s plan first. A note is made from an approved
          plan.
        </p>
      ) : (
        <>
          <ThisLesson lessonPeriodId={lessonPeriodId} />
          <ToggleGroup
            aria-label="Where the note comes from"
            value={[where]}
            onValueChange={(next) => {
              const picked = next[0] as Where | undefined;
              if (!picked) return;
              setWhere(picked);
              setSource(null);
              setChosen(null);
              copy.reset();
            }}
            className="grid w-full gap-2 sm:grid-cols-2"
          >
            {WHERE.map((option) => (
              <ToggleGroupItem
                key={option.where}
                value={option.where}
                className={`h-auto flex-col items-start gap-0.5 rounded-none border px-3 py-2 text-left font-normal whitespace-normal aria-pressed:bg-card ${
                  where === option.where
                    ? "border-foreground bg-card"
                    : "border-input text-muted-foreground hover:border-muted-foreground"
                }`}
              >
                <span className="text-sm font-semibold text-foreground">
                  {option.label}
                </span>
                <span className="text-xs text-muted-foreground">{option.hint}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {where === "lesson" ? (
            <>
              <PlanSourcePicker
                allowFile={false}
                exceptLessonId={lessonPeriodId}
                onChange={(next) => {
                  setSource(next);
                  setChosen(null);
                  copy.reset();
                }}
              />
              {sourceVersion ? (
                <Notes notes={notes} chosen={chosen} onChoose={setChosen} />
              ) : null}
            </>
          ) : (
            <EvaluationNotes
              lessonPeriodId={lessonPeriodId}
              chosen={chosen}
              onChoose={(id) => {
                setChosen(id);
                copy.reset();
              }}
            />
          )}
          {copy.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(copy.error)}
            </p>
          ) : null}
          <div>
            <Button
              isLoading={copy.isPending}
              disabled={chosen === null}
              onClick={() => chosen && copy.mutate(chosen)}
            >
              Use this note
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
