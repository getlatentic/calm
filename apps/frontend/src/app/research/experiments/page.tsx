import { ExperimentsPage } from "@/features/experiments/pages/ExperimentsPage";

/** All lesson-scoped experiments — synthetic or live — independent of H1/H2 lane. */
export default function Page() {
  return (
    <ExperimentsPage
      actionLabel="Open experiment"
      actionPathPrefix="/research/experiments"
      description="Every lesson-scoped experiment, synthetic or live. Open one to see its status and reach its results dashboard (synthetic test harness)."
      title="Experiments"
    />
  );
}
