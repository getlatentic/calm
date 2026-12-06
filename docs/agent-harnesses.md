# Use CALM from Claude Code, Codex and other agents

A teacher can write and revise lesson content from an agent they already use, instead of the
app. The agent supplies the model. CALM supplies the rest:

- **The MCP server** (`/api/mcp` on a deployed instance) gives the agent the lesson tools: find a
  lesson, open a draft, read the lesson, add and revise parts, and submit. It runs the same checks
  as the app, and saves the draft for the teacher to approve in the app.
- **The plugins** give the agent the skills: how to write each material well. They are the same
  plugin folders the app writes with, in the [Agent Plugins](https://agent-plugins.org) format, so
  one folder loads in the app, in Claude Code and in Codex.
- **The workflow plugin** (`integrations/codex/lpcg/`) holds the skill that says how to use the
  tools together, and the connection to the server.

Nothing an agent writes reaches a learner: the teacher approves every material in the app.

## Before you start

You need an access code. An admin gives one on the **Users** page of the app. The agent sends it
as `Authorization: Bearer <code>`, and reaches only that teacher's own lessons.

The server address is `https://calm-staging-api.getlatentic.com/api/mcp` for staging, or
`https://calm-api.getlatentic.com/api/mcp` for production. A server on your own machine is
`http://localhost:8000/mcp`.

The repository `getlatentic/calm` is private, so `marketplace add getlatentic/calm` needs access
to it on GitHub. Without access, add the marketplace from a local clone instead, such as
`claude plugin marketplace add /path/to/calm`; both Claude Code and Codex take a path.

## Claude Code

```bash
claude plugin marketplace add getlatentic/calm
claude plugin install lesson-plan@plan-to-tutor     # and lesson-note, class-test, revision-note, slide-deck
export LPCG_ACCESS_CODE=<your access code>
export LPCG_MCP_URL=https://calm-api.getlatentic.com/api/mcp   # leave unset for staging
```

The first plugin brings the workflow plugin, `lpcg`, with it. Then ask in plain words: "Use CALM to
write the slide deck for my lesson on types of nouns." Details:
[integrations/claude-code/README.md](../integrations/claude-code/README.md).

## Codex

```bash
codex plugin marketplace add getlatentic/calm
codex plugin add lpcg@plan-to-tutor
codex plugin add lesson-plan@plan-to-tutor          # and the other types you need
export LPCG_ACCESS_CODE=<your access code>
codex mcp add lpcg --url https://calm-api.getlatentic.com/api/mcp --bearer-token-env-var LPCG_ACCESS_CODE
```

Codex needs the server added by hand, because the server asks for an access code and not OAuth.
Details: [integrations/codex/README.md](../integrations/codex/README.md).

## A material you made

A material from [add-a-material.md](add-a-material.md) works in an agent once the app knows it:

1. **Install it in the app** (Plugins page, or `app.domains.content.plugins install`). The server
   then lists the type, checks its drafts and saves them.
2. **Load its folder in the agent**, so the agent has the skill. In Claude Code:

   ```bash
   claude --plugin-dir ./exit-tickets --plugin-dir integrations/codex/lpcg
   ```

   To make it installable, add it to `.claude-plugin/marketplace.json` and
   `.agents/plugins/marketplace.json` like the shipped plugins, with `lpcg` as a dependency.

Step 2 is optional. The workflow skill tells the agent to read a type's skills from the server's
`skill://{slug}` resource when no plugin for the type is installed, so any installed material can
be written from any connected agent.

## Other agents

Any agent that can call MCP tools over streamable HTTP and read skills can use CALM:

1. **Connect the server.** Add an MCP server with the address above and the header
   `Authorization: Bearer <access code>`.
2. **Give it the skills.** Copy `integrations/codex/lpcg/skills/drafting-lesson-content/` and the
   `skills/` folder of each material plugin into the agent's skills folder, such as
   `.agents/skills/`. An agent without skills can read the same files from the server:
   `skills://` lists them and `skill://{slug}` returns one.
3. **Ask** for the material for a lesson by name or topic.

The app's own engine works this way too: OpenCode, DeepSeek Harness and pi load the plugin's skills
into `.agents/skills/` of their workspace and write through the same tools. See
[artefact-plugins.md](artefact-plugins.md#run).

## Without a server

To write material from files with no app or server, use the `calm` command instead
(`calm write <type> plan.json --plugin <folder>`). It runs the same engine and checks locally. See
the [README](../README.md#the-calm-command).
