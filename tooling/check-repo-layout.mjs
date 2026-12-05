// Fails when a new entry appears at the repo root or loose in apps/backend/scripts, so a new file
// goes into the folder that owns it. To add an entry on purpose, add it to the list below.
import { execFileSync } from "node:child_process";

const ROOT_ENTRIES = new Set([
  ".agents",
  ".claude-plugin",
  ".editorconfig",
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
]);

const BACKEND_SCRIPTS = "apps/backend/scripts/";
const BACKEND_SCRIPTS_ENTRIES = new Set([
  "__init__.py",
  "check_ty_baseline.py",
  "code_vocabulary_census.py",
  "layer_paths.py",
  "maintenance",
  "prompt_snapshots",
  "research",
  "seeds",
  "textbook",
]);

const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  .split("\n")
  .filter(Boolean);

const firstSegment = (path, prefix) => path.slice(prefix.length).split("/")[0];

const unexpected = [...new Set(tracked.map((path) => firstSegment(path, "")))]
  .filter((entry) => !ROOT_ENTRIES.has(entry))
  .map((entry) => `${entry}: not an allowed repo root entry`)
  .concat(
    [
      ...new Set(
        tracked.filter((path) => path.startsWith(BACKEND_SCRIPTS)).map((path) => firstSegment(path, BACKEND_SCRIPTS)),
      ),
    ]
      .filter((entry) => !BACKEND_SCRIPTS_ENTRIES.has(entry))
      .map((entry) => `${BACKEND_SCRIPTS}${entry}: put it in seeds, maintenance, textbook or research`),
  );

if (unexpected.length > 0) {
  console.error(unexpected.join("\n"));
  process.exit(1);
}
