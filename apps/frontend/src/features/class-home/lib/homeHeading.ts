/** The line under Home's heading: the class and its term. */
export function homeSubtitle(classLabel: string, term: string | null): string {
  return [classLabel, term].filter(Boolean).join(", ");
}
