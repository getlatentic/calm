import { Plugin } from "@opencode/plugin"

// OpenCode adds a model line, the date and an <env> block to an agent's prompt. The engine's
// harness runs one agent per server, so its prompt is the whole system prompt, and the guidance
// on the skills the agent may load is the one other part kept. OpenCode merges its added parts
// into one entry and lists them by key in its metadata.
const SKILL_GUIDANCE = "core/skill-guidance"

// A run that must end in a structured answer gets one tool to give it in, named by the adapter
// (its ANSWER_TOOL), with the schema of the answer as its input. OpenCode refuses a call that does
// not meet the schema, so the model gives its answer again. A call that does is the end of the
// run: the tool reports it and then waits to be stopped, which the adapter does on that report,
// so the model is never asked for another turn.
const ANSWER = process.env.ENGINE_ANSWER_SCHEMA
const ANSWER_TOOL = process.env.ENGINE_ANSWER_TOOL

const kept = (entry) =>
  (entry.metadata?.experimental?.instructions ?? [])
    .filter((part) => part.key === SKILL_GUIDANCE)
    .map((part) => ({ type: "text", text: part.text }))

export default Plugin.define({
  id: "engine-prompt",
  async setup(ctx) {
    await ctx.session.hook("context", (event) => {
      const [prompt, ...added] = event.system
      event.system.splice(0, event.system.length, prompt, ...added.flatMap(kept))
    })
    if (!ANSWER) return
    await ctx.tool.transform((editor) => {
      editor.add({
        name: ANSWER_TOOL,
        description: "Give your final answer. Call this tool once, with the answer as its input.",
        input: JSON.parse(ANSWER),
        async execute(_input, context) {
          await context.progress({ status: "answered" })
          await new Promise((resolve) => context.signal.addEventListener("abort", resolve))
          return { content: "Answer recorded." }
        },
      })
    })
  },
})
