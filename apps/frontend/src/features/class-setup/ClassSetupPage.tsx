import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { useMyWorkspaces } from "@/features/workspaces/useWorkspaces";
import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";
import { useRouter } from "@/shared/router";

import { addClass, getCurricula, type Curriculum } from "./api";

export const CLASS_SETUP_PATH = "/research/teacher/setup";
const NAME_LIMIT = 32;

const fieldClass = "h-auto rounded-none px-3 py-2 text-sm text-(--ink)";
const labelClass = "text-xs font-semibold text-(--ink-2)";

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
                ? "border-(--accent) bg-(--accent-soft) text-(--ink) aria-pressed:bg-(--accent-soft)"
                : "border-(--line-2) text-(--ink-2)"
            }`}
          >
            {choice}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </fieldset>
  );
}

function SetupForm({ workspaceId, curricula }: { workspaceId: string; curricula: Curriculum[] }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setWorkspace } = useTeachingWorkspace();
  const [courseId, setCourseId] = useState(curricula[0].course_id);
  const [name, setName] = useState("");
  const curriculum = curricula.find((c) => c.course_id === courseId) ?? curricula[0];
  const [term, setTerm] = useState(curriculum.terms[0]);
  const curriculumId = useId();
  const setUp = useMutation({
    mutationFn: () => addClass(workspaceId, { course_id: courseId, name: name.trim(), term }),
    onSuccess: async ({ teaching_workspace_id }) => {
      setWorkspace({ id: teaching_workspace_id });
      await queryClient.invalidateQueries({ queryKey: ["teaching", "workspaces"] });
      router.replace("/research/teacher/lessons");
    },
  });
  const pickCurriculum = (id: string) => {
    setCourseId(id);
    const terms = curricula.find((c) => c.course_id === id)?.terms ?? [];
    if (!terms.includes(term)) setTerm(terms[0] ?? "");
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setUp.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor={curriculumId} className={labelClass}>
          Curriculum
        </Label>
        <OptionSelect
          id={curriculumId}
          options={curricula.map((choice) => ({ value: choice.course_id, label: choice.name }))}
          value={courseId}
          onValueChange={pickCurriculum}
          className={fieldClass}
        />
      </div>
      <Label className="flex flex-col items-stretch gap-2 leading-normal font-normal">
        <span className={labelClass}>Class name</span>
        <Input
          required
          maxLength={NAME_LIMIT}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="JSS1 Gold"
          className={fieldClass}
        />
      </Label>
      <TermChoice terms={curriculum.terms} term={term} onPick={setTerm} />
      <Button type="submit" className="self-start" isLoading={setUp.isPending}>
        Set up class
      </Button>
      {setUp.isError ? (
        <p role="alert" className="text-sm text-(--danger)">
          {errorDetail(setUp.error, "The class could not be set up.")}
        </p>
      ) : null}
    </form>
  );
}

/** ``/research/teacher/setup``: the owner of a workspace sets up a class from a curriculum. */
export function ClassSetupPage() {
  const workspaces = useMyWorkspaces();
  const curricula = useQuery({ queryKey: ["curricula"], queryFn: getCurricula });
  const owned = workspaces.data?.find((workspace) => workspace.role === "owner");

  const body = () => {
    if (workspaces.isError || curricula.isError) {
      return <p className="text-sm text-(--danger)">Setup could not be loaded. Reload the page.</p>;
    }
    if (!workspaces.data || !curricula.data) return <p className="text-sm text-(--ink-2)">Loading…</p>;
    if (!owned) return <p className="text-sm text-(--ink-2)">Ask your workspace's owner to set up a class.</p>;
    if (curricula.data.length === 0) {
      return <p className="text-sm text-(--ink-2)">No curriculum is ready to set up a class from.</p>;
    }
    return <SetupForm workspaceId={owned.id} curricula={curricula.data} />;
  };

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] font-light tracking-[-0.01em] text-(--ink)">Set up your class</h1>
        <p className="text-sm text-(--ink-2)">It gets the curriculum's scheme of work for every term.</p>
      </div>
      {body()}
    </main>
  );
}
