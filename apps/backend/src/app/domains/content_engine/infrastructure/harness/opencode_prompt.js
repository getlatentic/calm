// OpenCode adds a model line, an <env> block and project instructions to an agent's prompt.
// The engine's harness runs one agent per server, so its prompt is the whole system prompt.
export const EnginePrompt = async () => ({
  "experimental.chat.system.transform": async (_input, output) => {
    output.system.splice(0, output.system.length, process.env.ENGINE_SYSTEM_PROMPT ?? "")
  },
})
