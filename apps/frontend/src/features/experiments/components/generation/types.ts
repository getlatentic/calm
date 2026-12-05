import type {
  ExperimentExecution,
  ExperimentReadiness,
  Hypothesis,
  SyntheticProgressEvent,
} from "../../lib/experiments";

export type GenerationPanelProps = {
  baseHref: string;
  /** How many packets the last export made ready for raters; null before one finishes. */
  exportedPackets?: null | number;
  exportFailed?: boolean;
  /** Condition codes that failed with no succeeded run — drives partial messaging. */
  failedConditions?: string[];
  hypothesis: Hypothesis;
  isExporting: boolean;
  isGenerating: boolean;
  /** The canonical (latest) execution for this hypothesis, or null if none. */
  latest: ExperimentExecution | null;
  /** Live generation progress over the websocket (latest per-condition event). */
  liveProgress?: null | SyntheticProgressEvent;
  onExport: () => void;
  onGenerate: () => void;
  readiness: ExperimentReadiness;
};

/** The panel's props once an execution exists. */
export type GeneratedPanelProps = Omit<GenerationPanelProps, "latest"> & {
  latest: ExperimentExecution;
};
