export type ResultsView<Results, Instrument> =
  | { kind: "failed" }
  | { kind: "loading" }
  | { kind: "ready"; results: Results; instrument: Instrument };

/** Results draw once both they and the instrument have loaded; either failing fails the view. */
export function resolveResultsView<Results, Instrument>(input: {
  isError: boolean;
  results: Results | undefined;
  instrument: Instrument | undefined;
}): ResultsView<Results, Instrument> {
  if (input.isError) return { kind: "failed" };
  if (!input.results || !input.instrument) return { kind: "loading" };
  return { kind: "ready", results: input.results, instrument: input.instrument };
}
