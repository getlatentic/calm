import { ExperimentsPage } from "@/features/experiments/pages/ExperimentsPage";

/** All lesson-scoped experiments — synthetic or live — independent of H1/H2 lane. */
export default function Page() {
  return (
    <ExperimentsPage
      actionLabel="Open results / run test →"
      actionPathPrefix="/research/experiments"
      actionPathSuffix="/results"
      description="Every lesson-scoped experiment, synthetic or live. Open one to reach its results dashboard — the synthetic test harness with the run steps."
      title="Experiments"
    />
  );
}
