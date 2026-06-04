import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ experimentId: string }>;
};

export default async function Page({ params }: PageProps) {
  const { experimentId } = await params;
  redirect(`/research/experiments/${experimentId}/h2`);
}
