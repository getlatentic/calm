import { ResearchSchoolSetupDetailPage } from "@/features/researcher-setup/pages/ResearchSchoolSetupDetailPage";

type PageProps = {
  params: Promise<{ schoolId: string }>;
};

export default async function Page({ params }: PageProps) {
  const { schoolId } = await params;
  return <ResearchSchoolSetupDetailPage schoolId={schoolId} section="learners" />;
}
