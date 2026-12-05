import { useState } from "react";

import type { ExperimentReadiness } from "../lib/experiments";

import {
  useResearchDefaults,
  useSyntheticLoop,
  useSyntheticRate,
  useSyntheticStudents,
  useSyntheticTeacher,
} from "./useExperimentResults";
import { useLaunchExperimentExecution } from "./useExperiments";
import { useSyntheticProgress } from "./useSyntheticProgress";

const LIVE = "Running live below — no need to refresh.";
const FAILED = "Something went wrong — check the backend logs.";
const SYNTHETIC_CLASS_SIZE = 6;

/**
 * The synthetic harness for one experiment: its six steps as actions, which of them is
 * pending, the last status line, and the live progress of the running flows.
 */
export function useSyntheticHarness(experimentId: string, readiness: ExperimentReadiness | undefined) {
  const [status, setStatus] = useState<null | string>(null);
  const students = useSyntheticStudents(experimentId);
  const teacher = useSyntheticTeacher(experimentId);
  const rate = useSyntheticRate(experimentId);
  const loop = useSyntheticLoop(experimentId);
  const launch = useLaunchExperimentExecution(experimentId);
  const progress = useSyntheticProgress(experimentId);
  const defaults = useResearchDefaults();

  const callbacks = (message: string) => ({
    onSuccess: () => setStatus(message),
    onError: () => setStatus(FAILED),
  });

  return {
    status,
    progress,
    defaults: defaults.data,
    basePackApproved: readiness?.base_pack_approved ?? false,
    busy: students.isPending || teacher.isPending || rate.isPending || loop.isPending || launch.isPending,
    launching: launch.isPending,
    reviewing: teacher.isPending,
    answering: students.isPending,
    rating: rate.isPending,
    looping: loop.isPending,
    generateH1: () =>
      launch.mutate({ hypothesis: "H1" }, callbacks("H1 queued — compiling C0–C3 (C4 staged).")),
    reviewC3: () => teacher.mutate(undefined, callbacks(`Synthetic teacher review queued. ${LIVE}`)),
    answerDiagnostic: () =>
      students.mutate(
        SYNTHETIC_CLASS_SIZE,
        callbacks(`${SYNTHETIC_CLASS_SIZE} synthetic students queued. ${LIVE}`),
      ),
    runH2: () => launch.mutate({ hypothesis: "H2" }, callbacks("H2 execution queued.")),
    rateAll: () => rate.mutate(undefined, callbacks(`Synthetic rating queued. ${LIVE}`)),
    runFullLoop: () => loop.mutate(undefined, callbacks(`Full synthetic loop queued. ${LIVE}`)),
  };
}
