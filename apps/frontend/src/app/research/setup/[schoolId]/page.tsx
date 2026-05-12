import { ResearchSchoolSetupDetailPage } from "@/features/researcher-setup/pages/ResearchSchoolSetupDetailPage";

type PageProps = {
  params: Promise<{
    schoolId: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  return <ResearchSchoolSetupDetailPage schoolId={resolvedParams.schoolId} />;
}
