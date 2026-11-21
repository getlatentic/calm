import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { useContentAt } from "../hooks/useContentAt";
import { ContentView } from "./ContentView";

/**
 * A material as its type is read on its own page, at one version (the newest when none is given):
 * slides one at a time, a test with its marks. For a place that shows content beside a chat.
 */
export function ContentAtVersion({ contentId, version }: { contentId: string; version: number | null }) {
  const { item, isLoading } = useContentAt(contentId, version);
  if (isLoading) return <ContentSkeleton label="Loading" />;
  if (!item) return <p className="text-sm text-destructive">This version could not be read.</p>;
  return (
    <div data-material-body>
      <ContentView item={item} />
    </div>
  );
}
