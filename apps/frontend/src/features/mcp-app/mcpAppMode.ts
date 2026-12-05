import { assertNever } from "@/shared/lib/assertNever";

import type { LoadedView, McpViewState } from "./useMcpView";

/** What an MCP app view draws: the server's frame, a placeholder while it loads, or the page's own drawing. */
export type McpAppMode =
  | { kind: "frame"; view: LoadedView }
  | { kind: "loading" }
  | { kind: "fallback"; marker: "none" | "failed"; explained: boolean };

export function mcpAppMode(state: McpViewState): McpAppMode {
  switch (state.status) {
    case "ready":
      return { kind: "frame", view: state.view };
    case "loading":
      return { kind: "loading" };
    case "none":
      return { kind: "fallback", marker: "none", explained: false };
    case "error":
      return { kind: "fallback", marker: "failed", explained: true };
    default:
      return assertNever(state);
  }
}
