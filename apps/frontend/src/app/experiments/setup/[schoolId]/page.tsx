import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{
    schoolId: string;
  }>;
  searchParams: Promise<{
    tab?: string;
  }>;
};

export default async function Page({ params, searchParams }: PageProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const suffix = resolvedSearchParams.tab ? `?tab=${resolvedSearchParams.tab}` : "";
  redirect(`/research/setup/${resolvedParams.schoolId}${suffix}`);
}
