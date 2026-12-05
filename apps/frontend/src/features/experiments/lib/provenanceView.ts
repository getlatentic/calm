import type { GenerationRecord, Provenance } from "./provenance";

type Source = NonNullable<Provenance["source"]>;

export type ProvenanceView =
  | {
      generation: null | { models: string; promptVersions: string[] };
      kind: "facts";
      source: null | Source;
    }
  | { kind: "empty" };

/** Each hypothesis's prompt versions, with how many notes each wrote. */
export function promptVersions(records: readonly GenerationRecord[]): string[] {
  const byHypothesis = new Map<string, string[]>();
  records.forEach((record) => {
    const version = `${record.prompt_version ?? "unrecorded"} (${record.notes})`;
    byHypothesis.set(record.hypothesis, [...(byHypothesis.get(record.hypothesis) ?? []), version]);
  });
  return [...byHypothesis.entries()].map(
    ([hypothesis, versions]) => `${hypothesis} ${versions.join(", ")}`,
  );
}

/** Nothing to show until the experiment has a source or a generation record. */
export function resolveProvenance(provenance: Provenance): ProvenanceView {
  const { source, generation } = provenance;
  if (generation.length === 0 && !source) return { kind: "empty" };
  const models = [...new Set(generation.map((record) => record.model_name ?? "unrecorded"))];
  return {
    kind: "facts",
    source,
    generation:
      generation.length > 0
        ? { models: models.join(", "), promptVersions: promptVersions(generation) }
        : null,
  };
}
