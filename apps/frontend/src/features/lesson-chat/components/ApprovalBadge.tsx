import { Badge } from "@/shared/components/ui/badge";

/** Whether learners see a version: Approved, or still a Draft. */
export function ApprovalBadge({ approved }: { approved: boolean }) {
  return approved ? <Badge variant="success">Approved</Badge> : <Badge variant="outline">Draft</Badge>;
}
