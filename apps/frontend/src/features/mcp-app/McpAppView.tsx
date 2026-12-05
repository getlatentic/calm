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
  tool: string;
  input: Record<string, unknown>;
  revision: string;
  fallback: ReactNode;
}): ReactElement {
  const mode = mcpAppMode(useMcpView(tool, input));
  switch (mode.kind) {
    case "frame":
      return <McpAppFrame view={mode.view} revision={revision} />;
    case "loading":
      return <LoadingView />;
    case "fallback":
      return (
        <FallbackView marker={mode.marker} explained={mode.explained}>
          {fallback}
        </FallbackView>
      );
    default:
      return assertNever(mode);
  }
}
