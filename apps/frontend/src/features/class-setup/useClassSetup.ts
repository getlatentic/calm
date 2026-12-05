import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import type { WorkspaceClass } from "@/features/workspaces/api";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { useRouter } from "@/shared/router";

import { addClass, addSubject, type Curriculum } from "./api";
import { curriculaFor } from "./curriculaFor";

export const NEW_CLASS = "new";

/** The request that sets the class up, or adds a subject to the class chosen, and opens Home on it. */
function useSetUpClass({
  workspaceId,
  classroom,
  curriculum,
  chosenTerm,
  name,
}: {
  chosenTerm: string;
  classroom: undefined | WorkspaceClass;
  curriculum: Curriculum | undefined;
  name: string;
  workspaceId: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setWorkspace } = useTeachingWorkspace();
  return useMutation({
    mutationFn: () => {
      if (!curriculum) {
        throw new Error("Pick a curriculum.");
      }
      const subject = { course_id: curriculum.course_id, term: chosenTerm };
      return classroom
        ? addSubject(workspaceId, classroom.class_id, subject)
        : addClass(workspaceId, { ...subject, name: name.trim() });
    },
    onSuccess: async ({ teaching_workspace_id }) => {
      setWorkspace({ id: teaching_workspace_id });
      await queryClient.invalidateQueries({ queryKey: ["teaching", "workspaces"] });
      await queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId, "teaching"] });
      router.replace("/app/home");
    },
  });
}

/** The choices of the class setup form, and the request that sets the class up. */
export function useClassSetup({
  workspaceId,
  curricula,
  classes,
}: {
  classes: WorkspaceClass[];
  curricula: Curriculum[];
  workspaceId: string;
}) {
  const [classId, setClassId] = useState(NEW_CLASS);
  const [courseId, setCourseId] = useState(curricula[0].course_id);
  const [name, setName] = useState("");
  const [term, setTerm] = useState(curricula[0].terms[0]);

  const classroom = classes.find((c) => c.class_id === classId);
  const offered = curriculaFor(curricula, classroom);
  const curriculum = offered.find((c) => c.course_id === courseId) ?? offered.at(0);
  const terms = curriculum?.terms ?? [];
  const chosenTerm = terms.includes(term) ? term : (terms[0] ?? "");

  const setUp = useSetUpClass({ workspaceId, classroom, curriculum, chosenTerm, name });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setUp.mutate();
  };

  return {
    classId,
    setClassId,
    classroom,
    offered,
    curriculum,
    setCourseId,
    name,
    setName,
    terms,
    chosenTerm,
    setTerm,
    setUp,
    submit,
  };
}
