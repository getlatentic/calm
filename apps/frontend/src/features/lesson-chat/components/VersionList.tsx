import { useApproveContent } from "@/features/content/hooks/useContent";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";

import { useVersions } from "../hooks/useLessonMaterials";
import { versionListViewOf } from "../lib/versionListView";
import { type VersionItem, VersionRow } from "./VersionRow";

/** Every version of a material: which learners see, which are drafts, which chat made each. */
export function VersionList({
  contentId,
  current,
  chatNameOf,
  onOpen,
  onChange,
}: {
  chatNameOf: (chatId: string) => null | string;
  contentId: string;
  /** The version open beside the chat. */
  current: number;
  /** Attach a version to the next message. */
  onChange: (version: number) => void;
  onOpen: (version: number) => void;
}) {
  const versions = useVersions(contentId, true);
  const approval = useApproveContent(contentId);
  const view = versionListViewOf(versions.isLoading, versions.data);
  switch (view.kind) {
    case "failed":
      return <ErrorText size="xs">The versions could not be read.</ErrorText>;
    case "loading":
      return <MutedText size="xs">Loading versions…</MutedText>;
    case "rows": {
      const items: VersionItem[] = view.rows.map((row) => ({
        row,
        chatName: row.chatId ? chatNameOf(row.chatId) : null,
        isCurrent: row.number === current,
        isApproving: approval.isPending && approval.variables === row.number,
        onOpen: () => onOpen(row.number),
        onChange: () => onChange(row.number),
        onApprove: () => approval.mutate(row.number),
      }));
      return (
        <ul aria-label="Versions" className="text-sm">
          {items.map((item) => (
            <VersionRow key={item.row.number} item={item} />
          ))}
        </ul>
      );
    }
    default:
      return assertNever(view);
  }
}
