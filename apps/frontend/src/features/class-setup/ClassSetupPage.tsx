import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import type { WorkspaceClass } from "@/features/workspaces/api";
import { useMyWorkspaces, useWorkspaceTeaching } from "@/features/workspaces/useWorkspaces";
import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";
import { useRouter } from "@/shared/router";

import { addClass, addSubject, getCurricula, type Curriculum } from "./api";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

export const CLASS_SETUP_PATH = "/app/setup";
const NAME_LIMIT = 32;
const NEW_CLASS = "new";

const fieldClass = "h-auto rounded-none px-3 py-2 text-sm text-foreground";
const labelClass = "text-xs font-semibold text-muted-foreground";

function TermChoice({ terms, term, onPick }: { terms: string[]; term: string; onPick: (term: string) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={labelClass}>Term you are teaching now</legend>
      <ToggleGroup
        value={[term]}
        onValueChange={(next) => next[0] && onPick(next[0])}
        className="mt-2 flex-wrap gap-2"
      >
        {terms.map((choice) => (
          <ToggleGroupItem
            key={choice}
            value={choice}
            className={`h-auto rounded-none border px-3 py-2 font-normal hover:bg-transparent ${
              choice === term
                ? "border-primary bg-accent text-foreground aria-pressed:bg-accent"
                : "border-input text-muted-foreground"
            }`}
          >
            {choice}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </fieldset>
  );
}

/** The curricula a class can still take: its own grade's, not taught to it already. */
function curriculaFor(curricula: Curriculum[], classroom: WorkspaceClass | undefined): Curriculum[] {
  if (!classroom) return curricula;
  const taught = new Set(classroom.subjects.map((subject) => subject.course_id));
  return curricula.filter(
    (curriculum) => curriculum.grade_level_id === classroom.grade_level_id && !taught.has(curriculum.course_id),
  );
}

function SetupForm({
  workspaceId,
  curricula,
  classes,
}: {
  workspaceId: string;
  curricula: Curriculum[];
  classes: WorkspaceClass[];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setWorkspace } = useTeachingWorkspace();
  const [classId, setClassId] = useState(NEW_CLASS);
  const classroom = classes.find((c) => c.class_id === classId);
  const offered = curriculaFor(curricula, classroom);
  const [courseId, setCourseId] = useState(curricula[0].course_id);
  const [name, setName] = useState("");
  const curriculum = offered.find((c) => c.course_id === courseId) ?? offered[0];
  const [term, setTerm] = useState(curricula[0].terms[0]);
  const terms = curriculum?.terms ?? [];
  const chosenTerm = terms.includes(term) ? term : (terms[0] ?? "");
  const classFieldId = useId();
  const curriculumId = useId();
  const setUp = useMutation({
    mutationFn: () => {
      if (!curriculum) throw new Error("Pick a curriculum.");
      const subject = { course_id: curriculum.course_id, term: chosenTerm };
      return classroom
        ? addSubject(workspaceId, classroom.class_id, subject)
        : addClass(workspaceId, { ...subject, name: name.trim() });
    },
    onSuccess: async ({ teaching_workspace_id }) => {
      setWorkspace({ id: teaching_workspace_id });
      await queryClient.invalidateQueries({ queryKey: ["teaching", "workspaces"] });
      await queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "teaching"] });
      router.replace("/app/lessons");
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setUp.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {classes.length > 0 ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={classFieldId} className={labelClass}>
            Class
          </Label>
          <OptionSelect
            id={classFieldId}
            options={[
              { value: NEW_CLASS, label: "A new class" },
              ...classes.map((c) => ({ value: c.class_id, label: c.name })),
            ]}
            value={classId}
            onValueChange={setClassId}
            className={fieldClass}
          />
        </div>
      ) : null}
      {offered.length === 0 ? (
        <p className="text-sm text-muted-foreground">{classroom?.name} is taught every curriculum on hand for its grade.</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor={curriculumId} className={labelClass}>
              Curriculum
            </Label>
            <OptionSelect
              id={curriculumId}
              options={offered.map((choice) => ({ value: choice.course_id, label: choice.name }))}
              value={curriculum?.course_id}
              onValueChange={setCourseId}
              className={fieldClass}
            />
          </div>
          {classroom ? null : (
            <Label className="flex flex-col items-stretch gap-2 leading-normal font-normal">
              <span className={labelClass}>Class name</span>
              <Input
                required
                maxLength={NAME_LIMIT}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="JSS1 Gold"
                data-testid="class-name"
                className={fieldClass}
              />
            </Label>
          )}
          <TermChoice terms={terms} term={chosenTerm} onPick={setTerm} />
          <Button type="submit" data-testid="class-setup-submit" className="self-start" isLoading={setUp.isPending}>
            {classroom ? "Add subject" : "Set up class"}
          </Button>
        </>
      )}
      {setUp.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {errorDetail(setUp.error, "The class could not be set up.")}
        </p>
      ) : null}
    </form>
  );
}

/** ``/app/setup``: the owner of a workspace sets up a class from a curriculum. */
export function ClassSetupPage() {
  const workspaces = useMyWorkspaces();
  const curricula = useQuery({ queryKey: ["curricula"], queryFn: getCurricula });
  const owned = workspaces.data?.find((workspace) => workspace.role === "owner");
  const { teaching } = useWorkspaceTeaching(owned?.id ?? "");

  const body = () => {
    if (workspaces.isError || curricula.isError) {
      return <p className="text-sm text-destructive">Setup could not be loaded. Reload the page.</p>;
    }
    if (!workspaces.data || !curricula.data) return <ContentSkeleton label="Loading" />;
    if (owned && !teaching) return <ContentSkeleton label="Loading" />;
    if (!owned) return <p className="text-sm text-muted-foreground">Ask your workspace's owner to set up a class.</p>;
    if (curricula.data.length === 0) {
      return <p className="text-sm text-muted-foreground">No curriculum is ready to set up a class from.</p>;
    }
    return <SetupForm workspaceId={owned.id} curricula={curricula.data} classes={teaching?.classes ?? []} />;
  };

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-foreground">Set up a class</h1>
        <p className="text-sm text-muted-foreground">It gets the curriculum's scheme of work for every term.</p>
      </div>
      {body()}
    </main>
  );
}
