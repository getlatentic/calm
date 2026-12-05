import type { ExperimentFilters, Hypothesis } from "./experiments";

/** No filter set; a hypothesis lane starts with its own hypothesis. */
export const blankExperimentFilters = (hypothesis?: Hypothesis): ExperimentFilters => ({
  schoolId: "",
  teacherWorkspaceId: "",
  experimentCode: "",
  query: "",
  hypothesis: hypothesis ?? "",
  status: "",
});
