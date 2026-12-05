/** The first of the candidates that has any text; null, undefined and "" are skipped. */
export function firstText(...candidates: readonly (null | string | undefined)[]): string | undefined {
  return candidates.find(
    (candidate): candidate is string => candidate !== null && candidate !== undefined && candidate !== "",
  );
}
