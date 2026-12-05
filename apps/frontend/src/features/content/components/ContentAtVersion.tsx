import type { ReactElement, ReactNode } from "react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import { contentAtView } from "../contentAtView";
import { useContentAt } from "../hooks/useContentAt";
import { ContentView } from "./ContentView";

function Unreadable({ children }: { children: ReactNode }) {
  return <p className="text-sm text-destructive">{children}</p>;
}

function MaterialBody({ children }: { children: ReactNode }) {
  return <div data-material-body>{children}</div>;
}

/**
 * A material as its type is read on its own page, at one version (the newest when none is given):
 * slides one at a time, a test with its marks. For a place that shows content beside a chat.
 */
export function ContentAtVersion({ contentId, version }: { contentId: string; version: number | null }): ReactElement {
  const { item, isLoading } = useContentAt(contentId, version);
  const view = contentAtView(item, isLoading);
  switch (view.kind) {
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "unreadable":
      return <Unreadable>This version could not be read.</Unreadable>;
    case "ready":
      return (
        <MaterialBody>
          <ContentView item={view.item} />
        </MaterialBody>
      );
    default:
      return assertNever(view);
  }
}
