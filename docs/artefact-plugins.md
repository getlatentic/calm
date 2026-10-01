# Artefact plugins

An artefact plugin adds one kind of learning material to the app. A plugin is a folder. The app reads the folder, checks it, and registers the type.

A plugin is a valid [Agent Plugins 1.0.0](https://agent-plugins.org) package. Its skills and MCP servers are the standard files. The app's own data sits in its own namespace, so the same folder loads in other clients.

## Layout

```text
worked-examples/
├── plugin.json                    # the portable manifest
├── skills/
│   └── show-the-working/
│       ├── SKILL.md               # instructions, with front matter
│       └── references/            # optional markdown the instructions send the writer to
├── mcp.json                       # external MCP servers, if any
└── com.tosinamuda.lpcg/           # the app's data
    └── artefact.json              # what the plugin makes
```

| File | Holds |
| --- | --- |
| `plugin.json` | `$schema` (`https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`), `name` (lowercase letters, digits, hyphens and periods, at most 64), and optional `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords`, `extensions`. No other field is allowed. |
| `skills/<name>/SKILL.md` | A skill: front matter with `name` and `description`, then the instructions. Markdown files under `references/` are its reference files. |
| `mcp.json` | `$schema` (`https://agent-plugins.org/schemas/1.0.0/mcp.schema.json`) and `mcpServers`. The app connects to `streamable-http` servers only. |
| `com.tosinamuda.lpcg/artefact.json` | The type: `type`, `label`, `audience`, `spec`, and the names of the skills and the tools the writer may use. Its schema is `apps/backend/src/app/domains/content/plugins/artefact.schema.json`. |

## `artefact.json`

```json
{
  "type": "worked-examples",
  "label": "Worked examples",
  "audience": "learner",
  "spec": {
    "material": "worked examples for one step of the lesson",
    "audience": "{reader} revising at home",
    "levels": ["class_level"],
    "requirements": ["Show every step of the working."],
    "unit": "plan_step",
    "parts": [
      {"name": "title", "description": "A heading for the learner", "type": "text"}
    ]
  },
  "skills": ["show-the-working"],
  "servers": {"maths": ["solve"]}
}
```

- `spec` has the fields of a [content type spec](content-types.md#register-a-type), without `skills` and `mcp`. The app fills those in.
- `skills` lists the skill folders. The spec pins them in this order. The app stores each skill as `<plugin>-<folder>`, so two plugins can use the same folder name.
- `servers` lists, for each server in `mcp.json`, the tools the writer may use. Every listed server needs an entry, and the app refuses a tool the server does not have.

## MCP servers

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcpServers": {
    "maths": {
      "type": "streamable-http",
      "url": "https://tools.example.org/mcp",
      "headers": { "Authorization": "Bearer ${MATHS_TOKEN}" }
    }
  }
}
```

- The URL is `https`. Plain `http` is allowed only for `localhost`.
- The only header a run can send is `Authorization: Bearer ${VARIABLE}`. The app reads the token from that environment variable. The file never holds a token.
- A harness never sees the URL or the token. See [External MCP servers](content-types.md#external-mcp-servers).

## Check a plugin

```bash
cd apps/backend
uv run python -m app.domains.content.plugins validate ../../plugins/worked-examples
```

The command prints one line for each problem, with the file and the fix, and exits with 1 when any is an error. It checks:

- the manifest fields and the `$schema` of both JSON files
- each listed skill has a `SKILL.md` with front matter
- the servers, the URLs, the header and the tool lists
- the spec, as the API checks it when a type is registered

A skill folder that no spec pins is a warning.

## Where hooks go

Agent Plugins does not define hooks: each client defines its own. Hooks for this app go in the `com.tosinamuda.lpcg` folder, and the app adds them in a later sprint.

## Other clients

- Claude Code reads `.claude-plugin/plugin.json` and `.mcp.json`. Its skills use the same `SKILL.md` layout. A later sprint checks that a plugin loads there.
- Codex reads the portable `plugin.json`. A later sprint checks that a plugin loads there.
