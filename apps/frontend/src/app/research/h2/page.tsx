import { ExperimentsPage } from "@/features/experiments/pages/ExperimentsPage";

export default function Page() {
  return (
    <ExperimentsPage
      actionLabel="Open H2 lab"
      actionPathPrefix="/research/h2"
      description="Track only the personalization lane, where learner evidence and focal cases drive P0/P1 comparisons."
      hypothesis="H2"
      title="H2 personalization experiments"
    />
  );
}
