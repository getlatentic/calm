import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { Panel } from "./Panel";

/** A card holding a loading placeholder. */
export function LoadingPanel({ label }: { label: string }) {
  return (
    <Panel>
      <ContentSkeleton label={label} />
    </Panel>
  );
}
