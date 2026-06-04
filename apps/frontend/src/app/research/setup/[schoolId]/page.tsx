import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ schoolId: string }>;
};

export default async function Page({ params }: PageProps) {
  const { schoolId } = await params;
  redirect(`/research/setup/${schoolId}/details`);
}
