import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { BodyText, MutedText } from "@/shared/components/ui/Text";

import type { VersionRow as VersionRowData } from "../lib/versionRows";

/** One version of a material and what is true of it where it is listed. */
export type VersionItem = {
  row: VersionRowData;
  chatName: string | null;
  isCurrent: boolean;
  isApproving: boolean;
  onOpen: () => void;
  onChange: () => void;
  onApprove: () => void;
};

const when = (at: string | null): string | null =>
  at ? new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : null;

function VersionButtons({ item }: { item: VersionItem }) {
  const { row, isCurrent, isApproving, onOpen, onChange, onApprove } = item;
  const isDraft = row.state === "draft";
  const canOpen = !isCurrent;
  return (
    <>
      {isDraft && (
        <Button size="xs" isLoading={isApproving} onClick={onApprove} data-testid={`approve-v${row.number}`}>
          Approve
        </Button>
      )}
      {canOpen && (
        <Button size="xs" variant="ghost" onClick={onOpen}>
          Open
        </Button>
      )}
      <Button size="xs" variant="ghost" onClick={onChange}>
        Change
      </Button>
    </>
  );
}

function VersionNotes({ row }: { row: VersionRowData }) {
  return (
    <>
      {row.summary && <BodyText className="w-full">{row.summary}</BodyText>}
      {row.leavesOut && (
        <MutedText size="xs" className="w-full">
          {row.leavesOut}
        </MutedText>
      )}
    </>
  );
}

/** One version of a material: its number and state, where it came from, and what can be done with it. */
export function VersionRow({ item }: { item: VersionItem }) {
  const { row, chatName, isCurrent } = item;
  const isApproved = row.state === "approved";
  const isDraft = row.state === "draft";
  const ariaCurrent = isCurrent ? "true" : undefined;
  const numberTone = isCurrent ? "text-primary" : "text-foreground";
  const detail = [row.from, chatName, when(row.createdAt)].filter(Boolean).join(" · ");
  return (
    <li
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border py-2 first:border-t-0"
      data-version={row.number}
      aria-current={ariaCurrent}
    >
      <span className={`font-semibold ${numberTone}`}>v{row.number}</span>
      {isApproved && <Badge variant="success">Approved</Badge>}
      {isDraft && <Badge variant="outline">Draft</Badge>}
      <span className="mr-auto text-xs text-muted-foreground">{detail}</span>
      <VersionButtons item={item} />
      <VersionNotes row={row} />
    </li>
  );
}
