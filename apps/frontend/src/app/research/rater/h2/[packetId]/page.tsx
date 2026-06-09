import { RaterPacketPage } from "@/features/evaluation/pages/RaterPacketPage";

type PageProps = {
  params: Promise<{
    packetId: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  return <RaterPacketPage hypothesis="H2" packetId={resolvedParams.packetId} />;
}
