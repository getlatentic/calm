export type ResultsView<Results, Instrument> =
  { instrument: Instrument; kind: "ready"; results: Results } | { kind: "failed" } | { kind: "loading" };

/** Results draw once both they and the instrument have loaded; either failing fails the view. */
export function resolveResultsView<Results, Instrument>(input: {
  instrument: Instrument | undefined;
  isError: boolean;
  results: Results | undefined;
}): ResultsView<Results, Instrument> {
  if (input.isError) {
    return { kind: "failed" };
  }
  if (!input.results || !input.instrument) {
    return { kind: "loading" };
  }
  return { kind: "ready", results: input.results, instrument: input.instrument };
}
