type SignInRow = { username: null | string };

/** The rows that have a sign-in to print. */
export const rowsWithSignIn = <T extends SignInRow>(rows: readonly T[] | undefined): (T & { username: string })[] =>
  (rows ?? []).filter((row): row is T & { username: string } => row.username !== null);

/** The line under the title: the class, and how many learners have no sign-in yet. */
export function signInCardsSubtitle(classLabel: string, without: number): string {
  const note = without > 0 ? ` · ${without} without a sign-in: reset one from the learner's page` : "";
  return `${classLabel}${note}`;
}
