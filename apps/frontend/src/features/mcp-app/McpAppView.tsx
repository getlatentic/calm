import type { ReactElement, ReactNode } from "react";

import { assertNever } from "@/shared/lib/assertNever";

import { McpAppFrame } from "./McpAppFrame";
import { mcpAppMode } from "./mcpAppMode";
import { FallbackView, LoadingView } from "./McpAppParts";
import { useMcpView } from "./useMcpView";

/**
 * What an MCP server draws for a tool's result, in the page. The server's own page is used
 * when it has one; ``fallback`` is the page's own drawing for a server that has none, or
 * that could not be reached. ``revision`` names the state of what is shown: the page is given
 * what is on the server again, in place, when it changes.
 */
export function McpAppView({
  tool,
  input,
  revision,
  fallback,
}: {
  fallback: ReactNode;
  input: Record<string, unknown>;
  revision: string;
  tool: string;
}): ReactElement {
  const mode = mcpAppMode(useMcpView(tool, input));
  switch (mode.kind) {
    case "fallback":
      return (
        <FallbackView explained={mode.explained} marker={mode.marker}>
          {fallback}
        </FallbackView>
      );
    case "frame":
      return <McpAppFrame revision={revision} view={mode.view} />;
    case "loading":
      return <LoadingView />;
    default:
      return assertNever(mode);
  }
}
