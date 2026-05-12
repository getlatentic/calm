import { ExperimentHypothesisLabPage } from "@/features/experiments/pages/ExperimentHypothesisLabPage";

type PageProps = {
  params: Promise<{
    experimentId: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  return (
    <ExperimentHypothesisLabPage
      experimentId={resolvedParams.experimentId}
      hypothesis="H2"
    />
  );
}
