import { ExperimentOverviewPage } from "@/features/experiments/pages/ExperimentOverviewPage";

type PageProps = {
  params: Promise<{
    experimentId: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  return <ExperimentOverviewPage experimentId={resolvedParams.experimentId} />;
}
