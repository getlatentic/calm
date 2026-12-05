import { useState } from "react";

import { errorMessageOr } from "@/shared/lib/errorMessage";

import { bundleSummary } from "../lib/slotView";
import { useAssignBundle } from "./useRaterAssignments";

/** The chosen rater and audit switch, the assign action, and what the button and result say. */
export function useBundleForm(experimentId: string) {
  const [raterId, setRaterId] = useState("");
  const [includeAudit, setIncludeAudit] = useState(false);
  const assign = useAssignBundle(experimentId);

  return {
    selectedRater: raterId || null,
    setRaterId,
    includeAudit,
    setIncludeAudit,
    assignDisabled: !raterId || assign.isPending,
    assignLabel: assign.isPending ? "Assigning…" : "Assign to everything",
    submit: () => assign.mutate({ raterId, includeAudit }),
    isSuccess: assign.isSuccess,
    isError: assign.isError,
    summary: assign.isSuccess ? bundleSummary(assign.data) : "",
    errorText: errorMessageOr(assign.error, "Couldn't assign."),
  };
}
