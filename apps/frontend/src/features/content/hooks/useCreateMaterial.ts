import { useState } from "react";

import type { ContentTypeInfo, ExpertSources } from "../types";

import { createMaterialRequest } from "../createMaterialRequest";
import { failureOf, isStopped } from "../createMaterialView";
import { useGenerateContent } from "./useContent";
import { useGenerationProgress } from "./useGenerationProgress";

/** Making a material not made yet: the options chosen, the request in flight, and how far the agent has come. */
export function useCreateMaterial(info: ContentTypeInfo, planVersionId: string) {
  const generate = useGenerateContent(planVersionId, info.type);
  const [sources, setSources] = useState<ExpertSources>("lesson-note");
  const [instructions, setInstructions] = useState("");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const choosesSources = info.type === "revision-note";
  const takesInstructions = info.engine === "mcp";
  const failure = failureOf(generate.failure, generate.isError);
  const stopped = isStopped(generate.isPending, failure);
  const progress = useGenerationProgress(
    planVersionId,
    info.type,
    generate.isPending && takesInstructions,
    failure !== null && !generate.isPending && takesInstructions,
  );
  return {
    pending: generate.isPending,
    stopped,
    failure,
    progress,
    choosesSources,
    takesInstructions,
    sources,
    setSources,
    instructions,
    setInstructions,
    optionsOpen,
    toggleOptions: () => setOptionsOpen((open) => !open),
    create: () => generate.create(createMaterialRequest({ choosesSources, takesInstructions, sources, instructions })),
  };
}
