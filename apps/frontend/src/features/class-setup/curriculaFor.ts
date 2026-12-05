import type { WorkspaceClass } from "@/features/workspaces/api";

import type { Curriculum } from "./api";

/** The curricula a class can still take: its own grade's, not taught to it already. */
export function curriculaFor(curricula: Curriculum[], classroom: undefined | WorkspaceClass): Curriculum[] {
  if (!classroom) {
    return curricula;
  }
  const taught = new Set(classroom.subjects.map((subject) => subject.course_id));
  return curricula.filter(
    (curriculum) => curriculum.grade_level_id === classroom.grade_level_id && !taught.has(curriculum.course_id),
  );
}
