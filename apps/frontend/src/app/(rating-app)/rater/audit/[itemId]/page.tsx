import { AuditItemPage } from "@/features/evaluation/pages/AuditItemPage";

type PageProps = {
  params: Promise<{
    itemId: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const resolvedParams = await params;
  return <AuditItemPage auditItemId={resolvedParams.itemId} />;
}
