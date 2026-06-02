import { redirect } from "next/navigation";

/** Legacy route — the "student journey" is now the unified Experiment Story. */
export default async function ResearchStudentJourneyRedirect({
  params,
}: {
  params: Promise<{ experimentId: string }>;
}) {
  const { experimentId } = await params;
  redirect(`/research/experiments/${experimentId}/story`);
}
