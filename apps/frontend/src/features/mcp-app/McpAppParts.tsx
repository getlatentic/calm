import type { ReactNode, Ref } from "react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

export function LoadingView() {
  return (
    <div data-mcp-view="loading">
      <ContentSkeleton label="Loading" />
    </div>
  );
}

export function FallbackView({
  marker,
  explained,
  children,
}: {
  children: ReactNode;
  explained: boolean;
  marker: "failed" | "none";
}) {
  return (
    <div data-mcp-view={marker}>
      {explained && (
        <p className="mb-3 text-xs text-muted-foreground">
          The server&apos;s view could not be shown, so this is the app&apos;s own.
        </p>
      )}
      {children}
    </div>
  );
}

export function FrameBox({ children }: { children: ReactNode }) {
  return <div className="relative">{children}</div>;
}

export function FrameLoading() {
  return (
    <div data-mcp-view-loading className="absolute inset-x-0 top-0">
      <ContentSkeleton label="Loading" />
    </div>
  );
}

export function ViewFrame({
  frameRef,
  height,
  shown,
}: {
  frameRef: Ref<HTMLIFrameElement>;
  height: number;
  shown: boolean;
}) {
  const marker = shown ? "ready" : "starting";
  return (
    <iframe
      ref={frameRef}
      data-mcp-view={marker}
      sandbox="allow-scripts"
      style={{ height, width: "100%", border: 0, display: "block" }}
      title="Content"
    />
  );
}
