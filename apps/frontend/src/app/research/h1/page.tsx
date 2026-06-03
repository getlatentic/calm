import { ExperimentsPage } from "@/features/experiments/pages/ExperimentsPage";

export default function Page() {
  return (
    <ExperimentsPage
      actionLabel="Open H1 lab"
      actionPathPrefix="/research/h1"
      description="Track only the curriculum-alignment lane, where approved baselines are measured across C0–C4."
      hypothesis="H1"
      title="H1 curriculum-alignment experiments"
    />
  );
}
