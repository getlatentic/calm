import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

import { API_BASE_URL } from "@/shared/api/client";
import { authHeaders } from "@/shared/lib/auth";

/** Where the API serves the content engine's MCP server. */
export const MCP_PATH = "/mcp";

/** A client of the API's MCP server, signed in as the teacher. */
export async function connectMcp(): Promise<Client> {
  const transport = new StreamableHTTPClientTransport(new URL(`${API_BASE_URL}${MCP_PATH}`), {
    requestInit: { headers: authHeaders() },
  });
  const client = new Client({ name: "calm-web", version: "1" });
  await client.connect(transport);
  return client;
}
