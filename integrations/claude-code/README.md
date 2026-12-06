# CALM in Claude Code

A teacher can write and revise lesson content from Claude Code. Claude supplies the model. The
`calm` MCP server supplies the tools, and the plugins supply the skills.

## Install

1. Add the marketplace from this repository:

   ```bash
   claude plugin marketplace add getlatentic/calm
   ```

   The repository is private. Without access to it on GitHub, add the marketplace from a local
   clone instead: `claude plugin marketplace add /path/to/calm`.

2. Install the plugin for each type you need. `calm`, which holds the connection, comes with the
   first one:

   ```bash
   claude plugin install lesson-plan@calm
   claude plugin install lesson-note@calm
   claude plugin install class-test@calm
   claude plugin install revision-note@calm
   claude plugin install slide-deck@calm
   ```

3. Set your access code before you start Claude Code:

   ```bash
   export CALM_ACCESS_CODE=<your access code>
   ```

   The server is production, `https://calm-api.getlatentic.com/api/mcp`. For another instance, such
   as staging, set `CALM_MCP_URL` to its `/api/mcp` address. For a server on your own machine, use
   `http://localhost:8000/mcp`.

## Use

Ask in plain words, such as "Use CALM to write the slide deck for my lesson on types of
nouns." Claude finds the lesson, writes the draft part by part, and saves it for your review. You
approve it in the app. A slide deck needs the lesson's approved plan and note first.

## Try a plugin without installing it

```bash
claude --plugin-dir packages/calm-materials/src/calm_materials/plugins/slide-deck --plugin-dir integrations/calm
```

## What is here

| Path                                                         | Holds                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `.claude-plugin/marketplace.json`                            | The marketplace: the six plugins below, with each one's description and dependencies. |
| `integrations/calm/`                                         | `calm`: the workflow skill and `.mcp.json`, the connection to the server.             |
| `packages/calm-materials/src/calm_materials/plugins/<type>/` | One plugin for each type, with its skills. It depends on `calm`.                      |

A plugin has one manifest, `plugin.json`. Claude Code needs no manifest of its own, so the marketplace
holds what only Claude Code reads. `tests/test_claude_code_plugins.py` fails when a plugin gains a
second manifest or its description differs from the marketplace's.
