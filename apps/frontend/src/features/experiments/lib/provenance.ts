import { apiFetch } from "@/shared/api/client";

/** One published dataset, at the Hub commit the study was imported from. */
export type DatasetRelease = { provenance_sha256: string; repo: string; revision: string; };

/** The model and prompt version that wrote some of a hypothesis's notes. */
export type GenerationRecord = {
  hypothesis: string;
  model_name: null | string;
  notes: number;
  prompt_version: null | string;
};

/** Where an experiment's notes came from and what wrote them. */
export type Provenance = {
  generation: GenerationRecord[];
  /** Set for an experiment imported from the published study. */
  source: null | { datasets: DatasetRelease[]; imported_at: string; importer_sha256: string; };
};

export const getExperimentProvenance = (experimentId: string): Promise<Provenance> =>
  apiFetch<Provenance>(`/experiments/${encodeURIComponent(experimentId)}/provenance`);

/** The dataset's files on the Hub, at exactly the commit the study was imported from. */
export const hubTreeUrl = (dataset: DatasetRelease): string =>
  `https://huggingface.co/datasets/${dataset.repo}/tree/${dataset.revision}`;
