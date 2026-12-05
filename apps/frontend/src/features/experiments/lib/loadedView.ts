export type LoadedView<T> = { kind: "loading" } | { kind: "missing" } | { kind: "ready"; data: T };

/** A panel fed by a query: waiting while it loads, then its data, or nothing when there is none. */
export function resolveLoaded<T>(isLoading: boolean, data: T | undefined): LoadedView<T> {
  if (isLoading) return { kind: "loading" };
  if (!data) return { kind: "missing" };
  return { kind: "ready", data };
}
