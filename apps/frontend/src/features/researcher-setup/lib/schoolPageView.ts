/** What the school setup page shows: a loading state, the not-found notice, or the school itself. */
export type SchoolPageView<School> = { kind: "loading" } | { kind: "notFound" } | { kind: "school"; school: School };

export function resolveSchoolPage<School>(input: {
  isError: boolean;
  isLoading: boolean;
  school: School | undefined;
}): SchoolPageView<School> {
  if (input.isLoading) {
    return { kind: "loading" };
  }
  if (input.isError || !input.school) {
    return { kind: "notFound" };
  }
  return { kind: "school", school: input.school };
}
