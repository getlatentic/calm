/** The line under Home's heading: the class and its term. */
export function homeSubtitle(classLabel: string, term: null | string): string {
  return [classLabel, term].filter(Boolean).join(", ");
}
