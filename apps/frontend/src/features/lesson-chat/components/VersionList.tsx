import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { useApproveContent } from "@/features/content/hooks/useContent";

import { useVersions } from "../hooks/useLessonMaterials";
import { versionRows, type VersionRow } from "../lib/versionRows";

const when = (at: string | null): string | null =>
  at ? new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : null;

function Row({
  row,
  onChange,
  onApprove,
  isApproving,
}: {
  row: VersionRow;
  onChange: () => void;
  onApprove: () => void;
  isApproving: boolean;
}) {
  const detail = [row.from, when(row.createdAt)].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border py-2 first:border-t-0" data-version={row.number}>
      <span className="font-semibold text-foreground">v{row.number}</span>
      {row.state === "approved" ? <Badge variant="success">Approved</Badge> : null}
      {row.state === "draft" ? <Badge variant="outline">Draft</Badge> : null}
      <span className="mr-auto text-xs text-muted-foreground">{detail}</span>
      {row.state === "draft" ? (
        <Button size="xs" isLoading={isApproving} onClick={onApprove} data-testid={`approve-v${row.number}`}>
          Approve
        </Button>
      ) : null}
      <Button size="xs" variant="ghost" onClick={onChange}>
        Change
      </Button>
      {row.summary ? <p className="w-full text-sm text-foreground">{row.summary}</p> : null}
      {row.leavesOut ? <p className="w-full text-xs text-muted-foreground">{row.leavesOut}</p> : null}
    </li>
  );
}

/** Every version of a material: which learners see, which are drafts, and where each came from. */
export function VersionList({
  contentId,
  onChange,
}: {
  contentId: string;
  /** Attach a version to the next message. */
  onChange: (version: number) => void;
}) {
  const versions = useVersions(contentId, true);
  const approval = useApproveContent(contentId);
  if (versions.isLoading) return <p className="text-xs text-muted-foreground">Loading versions…</p>;
  if (!versions.data) return <p className="text-xs text-destructive">The versions could not be read.</p>;
  return (
    <ul aria-label="Versions" className="text-sm">
      {versionRows(versions.data).map((row) => (
        <Row
          key={row.number}
          row={row}
          onChange={() => onChange(row.number)}
          onApprove={() => approval.mutate(row.number)}
          isApproving={approval.isPending && approval.variables === row.number}
        />
      ))}
    </ul>
  );
}
