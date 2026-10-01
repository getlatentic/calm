// The run's pi extension: it gives pi the tools of the run's MCP servers, confines pi's `read`
// tool to the skills it was given, stops the run before a model call over its budget, and
// leaves the prompt as the run wrote it, plus the skills pi lists. pi has no MCP client of
// its own.
import { resolve, sep } from "node:path"
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent"
import { Type } from "typebox"

interface Server {
  name: string
  url: string
  headers: Record<string, string>
  // A server whose tool call is the run's last: the agent stops once it is answered.
  final: boolean
}

const ACCEPT = "application/json, text/event-stream"

async function rpc(server: Server, method: string, params: object): Promise<any> {
  const response = await fetch(server.url, {
    method: "POST",
    headers: { ...server.headers, "Content-Type": "application/json", Accept: ACCEPT },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  })
  if (!response.ok) throw new Error(`${server.name} answered ${response.status}`)
  const reply = await response.json()
  if (reply.error) throw new Error(`${server.name}: ${reply.error.message}`)
  return reply.result
}

function text(result: any): string {
  const parts = (result.content ?? []).map((part: any) => (part.type === "text" ? part.text : ""))
  return parts.join("\n")
}

export default async function (pi: ExtensionAPI) {
  const servers: Server[] = JSON.parse(process.env.ENGINE_MCP_SERVERS ?? "[]")
  const skills = process.env.ENGINE_SKILLS_DIR ? resolve(process.env.ENGINE_SKILLS_DIR) + sep : ""

  for (const server of servers) {
    await rpc(server, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "content-engine", version: "1" },
    })
    const { tools } = await rpc(server, "tools/list", {})
    for (const tool of tools) {
      pi.registerTool({
        name: `${server.name}_${tool.name}`,
        label: tool.name,
        description: tool.description ?? "",
        parameters: Type.Unsafe(tool.inputSchema),
        async execute(_id, params) {
          const result = await rpc(server, "tools/call", { name: tool.name, arguments: params })
          if (result.isError) throw new Error(text(result))
          return { content: [{ type: "text", text: text(result) }], details: {}, terminate: server.final }
        },
      })
    }
  }

  const budget = Number(process.env.ENGINE_MAX_MODEL_CALLS ?? "0")
  let calls = 0
  pi.on("turn_start", async (_event, ctx) => {
    if (budget > 0 && ++calls > budget) ctx.abort()
  })

  pi.on("before_agent_start", async (event) => ({
    systemPrompt: event.systemPrompt.replace(/^Current (date|working directory):.*\n?/gm, "").trimEnd(),
  }))

  pi.on("tool_call", async (event) => {
    if (event.toolName !== "read") return
    const path = resolve(String((event.input as { path?: string }).path ?? ""))
    if (!skills || !path.startsWith(skills)) {
      return { block: true, reason: "read only loads the skills you were given" }
    }
  })
}
