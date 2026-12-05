import type { CallToolResult, Client } from "@modelcontextprotocol/client";

import { useEffect, useState } from "react";

import { connectMcp } from "./mcpClient";
import { cspOf, MCP_APP_MIME, ViewCsp, viewUriOf } from "./uiResource";

/** A tool's `ui://` page, with the result it draws and the connection that served them. */
export type LoadedView = {
  client: Client;
  csp: ViewCsp;
  html: string;
  input: Record<string, unknown>;
  result: CallToolResult;
  /** The tool whose result the page draws, called again to draw what is on the server now. */
  tool: string;
};

export type McpViewState =
  | { message: string; status: "error" }
  | { status: "loading" }
  /** The server has no view for the tool: nothing went wrong. */
  | { status: "none" }
  | { status: "ready"; view: LoadedView };

export async function loadView(tool: string, input: Record<string, unknown>): Promise<McpViewState> {
  const client = await connectMcp();
  try {
    const { tools } = await client.listTools();
    const found = tools.find((candidate) => candidate.name === tool);
    const uri = found ? viewUriOf(found) : null;
    if (!uri) {
      await client.close();
      return { status: "none" };
    }
    const { contents } = await client.readResource({ uri });
    const page = contents.at(0);
    if (!page || !("text" in page) || page.mimeType !== MCP_APP_MIME) {
      await client.close();
      return { status: "none" };
    }
    const { _meta: pageMeta } = page;
    const result = await client.callTool({ name: tool, arguments: input });
    if (result.isError) {
      throw new Error(`${tool} refused the request`);
    }
    return {
      status: "ready",
      view: { client, tool, html: page.text, csp: cspOf(pageMeta), input, result },
    };
  } catch (error) {
    await client.close().catch(() => undefined);
    throw error;
  }
}

/** Loads the page a tool of the MCP server draws its result in, and its result. */
export function useMcpView(tool: string, input: Record<string, unknown>): McpViewState {
  const [state, setState] = useState<McpViewState>({ status: "loading" });
  const key = JSON.stringify(input);

  useEffect(() => {
    let current = true;
    let loaded: LoadedView | null = null;
    setState({ status: "loading" });
    loadView(tool, JSON.parse(key) as Record<string, unknown>)
      .then((next) => {
        if (next.status === "ready") {
          loaded = next.view;
        }
        if (current) {
          setState(next);
        } else {
          void loaded?.client.close();
        }
      })
      .catch((error: unknown) => {
        if (current) {
          setState({ status: "error", message: String(error) });
        }
      });
    return () => {
      current = false;
      void loaded?.client.close();
    };
  }, [tool, key]);

  return state;
}
