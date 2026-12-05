import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { BodyText, MutedText } from "@/shared/components/ui/Text";

import type { VersionRow as VersionRowData } from "../lib/versionRows";

/** One version of a material and what is true of it where it is listed. */
export type VersionItem = {
  chatName: null | string;
  isApproving: boolean;
  isCurrent: boolean;
  onApprove: () => void;
  onChange: () => void;
  onOpen: () => void;
  row: VersionRowData;
};

const when = (at: null | string): null | string =>
  at ? new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : null;

function VersionButtons({ item }: { item: VersionItem }) {
  const { row, isCurrent, isApproving, onOpen, onChange, onApprove } = item;
  const isDraft = row.state === "draft";
  const canOpen = !isCurrent;
  return (
    <>
      {isDraft && (
        <Button data-testid={`approve-v${row.number}`} isLoading={isApproving} size="xs" onClick={onApprove}>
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
        <MutedText className="w-full" size="xs">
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
      aria-current={ariaCurrent}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border py-2 first:border-t-0"
      data-version={row.number}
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
