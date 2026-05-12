import { RaterPacketPage } from "@/features/evaluation/pages/RaterPacketPage";

type PageProps = {
  params: Promise<{
    packetId: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  return <RaterPacketPage hypothesis="H1" packetId={resolvedParams.packetId} />;
}
