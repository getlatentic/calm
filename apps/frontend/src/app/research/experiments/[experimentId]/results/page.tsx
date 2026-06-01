import { ExperimentResultsPage } from "@/features/experiments/pages/ExperimentResultsPage";

type PageProps = {
  params: Promise<{
    experimentId: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  return <ExperimentResultsPage experimentId={resolvedParams.experimentId} />;
}
