import type { ExpertSources } from "./types";

/** What goes with the request to make a material: only the options its type takes, and no blank instructions. */
export function createMaterialRequest({
  choosesSources,
  takesInstructions,
  sources,
  instructions,
}: {
  choosesSources: boolean;
  takesInstructions: boolean;
  sources: ExpertSources;
  instructions: string;
}): { sources?: ExpertSources; instructions?: string } {
  const trimmed = instructions.trim();
  return {
    sources: choosesSources ? sources : undefined,
    instructions: takesInstructions && trimmed ? trimmed : undefined,
  };
}
