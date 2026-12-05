import type { ExperimentSummary } from "../lib/experiments";

export type SchemeGroup = {
  experiments: ExperimentSummary[];
  key: string;
  label: string;
  subtitle: string;
};

/** Maps an experiment status string to a Badge variant. */
export function statusVariant(status: string): "destructive" | "secondary" | "success" | "warning" {
  const value = status.toLowerCase();
  if (value.includes("fail")) {
    return "destructive";
  }
  if (value.includes("run") || value.includes("queue")) {
    return "warning";
  }
  if (value.includes("succeed") || value.includes("complete") || value.includes("ready")) {
    return "success";
  }
  return "secondary";
}

/** Groups experiments by their scheme-of-work context (subject · grade · class · term). */
export function groupBySchemeOfWork(experiments: ExperimentSummary[]): SchemeGroup[] {
  const groups = new Map<string, SchemeGroup>();
  experiments.forEach((experiment) => {
    const key =
      [experiment.subject_name, experiment.grade_level, experiment.class_name, experiment.term]
        .filter(Boolean)
        .join(" · ") || "Other experiments";
    const label = [experiment.subject_name, experiment.grade_level].filter(Boolean).join(" · ") || "Experiments";
    const subtitle = [experiment.term, experiment.school_name].filter(Boolean).join(" · ");
    const group = groups.get(key) ?? { key, label, subtitle, experiments: [] };
    group.experiments.push(experiment);
    groups.set(key, group);
  });
  return [...groups.values()];
}
