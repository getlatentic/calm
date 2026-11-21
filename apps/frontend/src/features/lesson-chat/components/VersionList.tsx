import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { useApproveContent } from "@/features/content/hooks/useContent";

import { useVersions } from "../hooks/useLessonMaterials";
import { versionRows, type VersionRow } from "../lib/versionRows";

const when = (at: string | null): string | null =>
  at ? new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : null;

function Row({
  row,
  chatName,
  current,
  onOpen,
  onChange,
  onApprove,
  isApproving,
}: {
  row: VersionRow;
  chatName: string | null;
  current: boolean;
  onOpen: () => void;
  onChange: () => void;
  onApprove: () => void;
  isApproving: boolean;
}) {
  const detail = [row.from, chatName, when(row.createdAt)].filter(Boolean).join(" · ");
  return (
    <li
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border py-2 first:border-t-0"
      data-version={row.number}
      aria-current={current ? "true" : undefined}
    >
      <span className={`font-semibold ${current ? "text-primary" : "text-foreground"}`}>v{row.number}</span>
      {row.state === "approved" ? <Badge variant="success">Approved</Badge> : null}
      {row.state === "draft" ? <Badge variant="outline">Draft</Badge> : null}
      <span className="mr-auto text-xs text-muted-foreground">{detail}</span>
      {row.state === "draft" ? (
        <Button size="xs" isLoading={isApproving} onClick={onApprove} data-testid={`approve-v${row.number}`}>
          Approve
        </Button>
      ) : null}
      {current ? null : (
        <Button size="xs" variant="ghost" onClick={onOpen}>
          Open
        </Button>
      )}
      <Button size="xs" variant="ghost" onClick={onChange}>
        Change
      </Button>
      {row.summary ? <p className="w-full text-sm text-foreground">{row.summary}</p> : null}
      {row.leavesOut ? <p className="w-full text-xs text-muted-foreground">{row.leavesOut}</p> : null}
    </li>
  );
}

/** Every version of a material: which learners see, which are drafts, which chat made each. */
export function VersionList({
  contentId,
  current,
  chatNameOf,
  onOpen,
  onChange,
}: {
  contentId: string;
  /** The version open beside the chat. */
  current: number;
  chatNameOf: (chatId: string) => string | null;
  onOpen: (version: number) => void;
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
          chatName={row.chatId ? chatNameOf(row.chatId) : null}
          current={row.number === current}
          onOpen={() => onOpen(row.number)}
          onChange={() => onChange(row.number)}
          onApprove={() => approval.mutate(row.number)}
          isApproving={approval.isPending && approval.variables === row.number}
        />
      ))}
    </ul>
  );
}
