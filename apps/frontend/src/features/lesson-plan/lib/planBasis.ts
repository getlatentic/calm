type BasisSource = {
  entry_behaviour?: string[] | null;
  instructional_materials?: string[] | null;
  references?: string[] | null;
};

export type PlanBasisFacts = {
  entry: string[];
  materials: string[];
  references: string[];
  hasEntry: boolean;
  hasMaterials: boolean;
  hasReferences: boolean;
  isEmpty: boolean;
  /** One line naming the parts present, shown while the basis is closed. */
  summary: string;
};

/** What a plan's basis holds, which parts are present, and the line that names them. */
export function planBasisOf(source: BasisSource): PlanBasisFacts {
  const entry = source.entry_behaviour ?? [];
  const materials = source.instructional_materials ?? [];
  const references = source.references ?? [];
  const hasEntry = entry.length > 0;
  const hasMaterials = materials.length > 0;
  const hasReferences = references.length > 0;
  const named = [
    hasEntry ? "What students know" : null,
    hasMaterials ? "Materials" : null,
    hasReferences ? "Sources" : null,
  ];
  return {
    entry,
    materials,
    references,
    hasEntry,
    hasMaterials,
    hasReferences,
    isEmpty: !hasEntry && !hasMaterials && !hasReferences,
    summary: named.filter(Boolean).join(" · "),
  };
}
