# CALM in Codex

A teacher can write and revise lesson content from Codex. Codex supplies the model. The `calm`
MCP server supplies the tools, and the plugins supply the skills.

## Install

1. Add the marketplace from this repository:

   ```bash
   codex plugin marketplace add getlatentic/calm
   ```

   The repository is private. Without access to it on GitHub, add the marketplace from a local
   clone instead: `codex plugin marketplace add /path/to/calm`.

2. Install the workflow plugin and the plugins for the types you need:

   ```bash
   codex plugin add calm@calm
   codex plugin add lesson-plan@calm
   codex plugin add lesson-note@calm
   codex plugin add class-test@calm
   codex plugin add revision-note@calm
   codex plugin add slide-deck@calm
   ```

3. Set your access code, and add the server:

   ```bash
   export CALM_ACCESS_CODE=<your access code>
   codex mcp add calm --url https://calm-api.getlatentic.com/api/mcp --bearer-token-env-var CALM_ACCESS_CODE
   ```

   For staging, use `--url https://calm-staging-api.getlatentic.com/api/mcp`; for a server on your
   own machine, `--url http://localhost:8000/mcp`.

## Use

Ask in plain words, such as "Find my lesson on LCM and write its lesson plan." A slide deck needs the lesson's approved plan and note first. The model finds
the lesson, writes the draft part by part, and saves it for your review. You approve it in the
app.

## What is here

| Path                                                         | Holds                                                                          |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `.agents/plugins/marketplace.json`                           | The marketplace: the six plugins below.                                        |
| `integrations/calm/`                                         | The workflow skill, `drafting-lesson-content`.                                 |
| `packages/calm-materials/src/calm_materials/plugins/<type>/` | One plugin for each type. Each has the skills that say how to write that type. |

The server asks for an access code and not for OAuth, so a plugin cannot carry the connection
yet. Step 3 adds it by hand.
