import type {
  ExperimentExecution,
  ExperimentReadiness,
  Hypothesis,
  SyntheticProgressEvent,
} from "../../lib/experiments";

export type GenerationPanelProps = {
  hypothesis: Hypothesis;
  readiness: ExperimentReadiness;
  /** The canonical (latest) execution for this hypothesis, or null if none. */
  latest: ExperimentExecution | null;
  baseHref: string;
  isGenerating: boolean;
  isExporting: boolean;
  /** How many packets the last export made ready for raters; null before one finishes. */
  exportedPackets?: number | null;
  exportFailed?: boolean;
  /** Live generation progress over the websocket (latest per-condition event). */
  liveProgress?: SyntheticProgressEvent | null;
  /** Condition codes that failed with no succeeded run — drives partial messaging. */
  failedConditions?: string[];
  onGenerate: () => void;
  onExport: () => void;
};

/** The panel's props once an execution exists. */
export type GeneratedPanelProps = Omit<GenerationPanelProps, "latest"> & {
  latest: ExperimentExecution;
};
