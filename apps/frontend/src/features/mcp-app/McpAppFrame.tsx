import { FrameBox, FrameLoading, ViewFrame } from "./McpAppParts";
import type { LoadedView } from "./useMcpView";
import { useMcpBridge } from "./useMcpBridge";

/** An MCP App's page in a frame of its own, with a placeholder until it has drawn. */
export function McpAppFrame({ view, revision }: { view: LoadedView; revision: string }) {
  const { frame, height, shown } = useMcpBridge(view, revision);
  const waiting = !shown;
  return (
    <FrameBox>
      {waiting && <FrameLoading />}
      <ViewFrame frameRef={frame} height={height} shown={shown} />
    </FrameBox>
  );
}
