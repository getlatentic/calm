// Fails when a tracked file adds a new entry to a folder whose layout is fixed, so a new file goes
// into the folder that owns it. To add an entry on purpose, add it to that folder's list below.
import { execFileSync } from "node:child_process";

const FOLDERS = [
  {
    prefix: "",
    hint: "not an allowed repo root entry",
    entries: [
      ".agents",
      ".claude-plugin",
      ".editorconfig",
      ".gitattributes",
      ".github",
      ".gitignore",
      ".prettierignore",
      ".prettierrc.json",
      ".vscode",
      "README.md",
      "apps",
      "deploy",
      "docs",
      "eslint.config.mjs",
      "integrations",
      "knip.json",
      "package-lock.json",
      "package.json",
      "packages",
      "tooling",
      "turbo.json",
    ],
  },
  {
    prefix: "apps/backend/",
    hint: "server code goes in src/app, commands in scripts, the study's data in research",
    entries: [
      ".env.example",
      ".gitignore",
      ".python-version",
      "Makefile",
      "README.md",
      "alembic.ini",
      "dataset",
      "docs",
      "migrations",
      "package.json",
      "pyproject.toml",
      "research",
      "scripts",
      "src",
      "tests",
      "ty-baseline.txt",
      "uv.lock",
    ],
  },
  {
    prefix: "apps/backend/scripts/",
    hint: "put it in benchmark, seeds, maintenance or textbook",
    entries: [
      "__init__.py",
      "benchmark",
      "check_ty_baseline.py",
      "code_vocabulary_census.py",
      "layer_paths.py",
      "maintenance",
      "prompt_snapshots",
      "seeds",
      "textbook",
    ],
  },
];

const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  .split("\n")
  .filter(Boolean);

function unexpectedEntries({ prefix, hint, entries }) {
  const allowed = new Set(entries);
  const found = new Set(
    tracked.filter((path) => path.startsWith(prefix)).map((path) => path.slice(prefix.length).split("/")[0]),
  );
  return [...found].filter((entry) => !allowed.has(entry)).map((entry) => `${prefix}${entry}: ${hint}`);
}

const unexpected = FOLDERS.flatMap(unexpectedEntries);

if (unexpected.length > 0) {
  console.error(unexpected.join("\n"));
  process.exit(1);
}
