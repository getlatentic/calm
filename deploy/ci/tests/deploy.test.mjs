// Runs deploy/ci/deploy.sh in a throwaway clone, with stand-ins for ansible-playbook, curl and
// sleep. The stand-in playbook writes down what it was given, so a test reads the arguments, the
// folder it ran in, and the files it could see while it ran.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { before, test } from "node:test";

const script = path.resolve(import.meta.dirname, "..", "deploy.sh");

const STAND_IN_PLAYBOOK = `#!/usr/bin/env bash
inventory="$(awk '{ for (i = 1; i < NF; i++) if ($i == "-i") print $(i + 1) }' <<< "$*")"
work="$(dirname "$inventory")"
private="no"
[[ -n "$(find "$work/ssh_key" -perm 600 -print)" ]] && private="yes"
{
  echo "args=$*"
  echo "cwd=$PWD"
  echo "vault=$(cat "$PWD/$STAND_IN_HOST.vault.yml" 2> /dev/null)"
  echo "inventory=$(cat "$inventory")"
  echo "key_private=$private"
  echo "work=$work"
} > "$STAND_IN_RECORD"
exit "\${STAND_IN_PLAYBOOK_STATUS:-0}"
`;
const STAND_IN_CURL = `#!/usr/bin/env bash
[[ "\${STAND_IN_HEALTHY:-true}" == true ]] || exit 22
echo '{"status":"healthy"}'
`;
const STAND_IN_SLEEP = "#!/usr/bin/env bash\nexit 0\n";

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

// main: first -> second -> third; release at second. Tags: v2026.12.14 on third (ahead of release),
// v2026.12.13 on second (the release itself), v2026.01.01 on first (behind it), v2026.12.15 on a
// commit that is not on main.
const repo = {};

before(() => {
  const root = mkdtempSync(path.join(tmpdir(), "deploy-test-"));
  const origin = path.join(root, "origin.git");
  const clone = path.join(root, "clone");
  execFileSync("git", ["init", "--bare", "--initial-branch=main", origin]);
  execFileSync("git", ["clone", "--quiet", origin, clone]);
  for (const [key, value] of [
    ["user.email", "ci@example.test"],
    ["user.name", "CI"],
    ["commit.gpgsign", "false"],
    ["tag.gpgsign", "false"],
  ]) {
    git(clone, "config", key, value);
  }
  mkdirSync(path.join(clone, "deploy", "ansible"), { recursive: true });
  const commit = (message) => {
    writeFileSync(path.join(clone, "deploy", "ansible", "site.yml"), `${message}\n`);
    git(clone, "add", "-A");
    git(clone, "commit", "--quiet", "-m", message);
    return git(clone, "rev-parse", "HEAD");
  };
  repo.first = commit("first");
  repo.second = commit("second");
  git(clone, "branch", "release");
  repo.third = commit("third");
  git(clone, "tag", "v2026.01.01", repo.first);
  git(clone, "tag", "v2026.12.13", repo.second);
  git(clone, "tag", "v2026.12.14", repo.third);
  git(clone, "switch", "--quiet", "-c", "elsewhere", repo.first);
  repo.off = commit("off main");
  git(clone, "tag", "v2026.12.15", repo.off);
  git(clone, "switch", "--quiet", "main");
  git(clone, "push", "--quiet", "origin", "main", "release", "--tags");
  git(clone, "branch", "--quiet", "-D", "elsewhere");
  Object.assign(repo, { root, clone, origin });
});

function run(args, env = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "deploy-run-"));
  const bin = path.join(dir, "bin");
  const runnerTemp = path.join(dir, "runner-temp");
  mkdirSync(bin);
  mkdirSync(runnerTemp);
  for (const [name, body] of [
    ["ansible-playbook", STAND_IN_PLAYBOOK],
    ["curl", STAND_IN_CURL],
    ["sleep", STAND_IN_SLEEP],
  ]) {
    writeFileSync(path.join(bin, name), body);
    chmodSync(path.join(bin, name), 0o755);
  }
  const record = path.join(dir, "record");
  const result = spawnSync("bash", [script, ...args], {
    cwd: repo.clone,
    encoding: "utf8",
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      HOME: process.env.HOME,
      RUNNER_TEMP: runnerTemp,
      STAND_IN_RECORD: record,
      STAND_IN_HOST: args[0] === "production" ? "greencloud" : "greencloud-staging",
      DEPLOY_SSH_KEY: "-----BEGIN KEY-----\nsecret-key\n-----END KEY-----",
      DEPLOY_KNOWN_HOSTS: "203.0.113.10 ssh-ed25519 AAAAhost",
      VAULT_PASSWORD: "vault-password",
      INSTANCE_VAULT: "$ANSIBLE_VAULT;1.1;AES256\nciphertext",
      DEPLOY_HOST: "203.0.113.10",
      HEALTH_URL: "https://api.example.test/api/health",
      ...env,
    },
  });
  const recorded = existsSync(record)
    ? Object.fromEntries(
        readFileSync(record, "utf8")
          .split(/\n(?=[a-z_]+=)/)
          .map((entry) => [entry.slice(0, entry.indexOf("=")), entry.slice(entry.indexOf("=") + 1).replace(/\n$/, "")]),
      )
    : null;
  return { ...result, recorded, leftovers: readdirSync(runnerTemp) };
}

function assertFails(result, message) {
  assert.notEqual(result.status, 0, result.stdout);
  assert.match(result.stdout, /::error::/);
  assert.match(result.stdout, message);
  assert.equal(result.recorded, null, "no playbook may run");
}

test("production deploys a tag of main that is ahead of the release branch", () => {
  const result = run(["production", "v2026.12.14"], { CONFIRM: "production" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const { recorded } = result;
  assert.match(
    recorded.args,
    /site\.yml -i \S+\/inventory\.ini -l greencloud --vault-password-file \S+\/vault_password -e release_tag=v2026\.12\.14$/,
  );
  assert.match(recorded.cwd, /\/code\/deploy\/ansible$/);
  assert.equal(recorded.vault, "$ANSIBLE_VAULT;1.1;AES256\nciphertext");
  assert.equal(recorded.key_private, "yes");
  assert.match(recorded.inventory, /^\[app\]\ngreencloud ansible_host=203\.0\.113\.10 ansible_user=root /);
  assert.match(recorded.inventory, /StrictHostKeyChecking=yes/);
  assert.match(result.stdout, /Healthy: https:\/\/api\.example\.test\/api\/health/);
});

test("production deploys again the tag that the release branch is on, as a retry", () => {
  const result = run(["production", "v2026.12.13"], { CONFIRM: "production" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.recorded.args, /-e release_tag=v2026\.12\.13$/);
});

test("the playbook runs from a worktree of the commit that is deployed, removed afterwards", () => {
  const result = run(["production", "v2026.12.14"], { CONFIRM: "production" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.recorded.cwd, /\/code\/deploy\/ansible$/);
  assert.equal(existsSync(result.recorded.cwd), false);
});

test("the key, the vault and their folder are gone afterwards, also when the deploy fails", () => {
  for (const env of [{}, { STAND_IN_PLAYBOOK_STATUS: "2" }]) {
    const result = run(["production", "v2026.12.14"], { CONFIRM: "production", ...env });
    assert.deepEqual(result.leftovers, []);
    assert.equal(existsSync(result.recorded.work), false);
  }
  assert.equal(git(repo.clone, "worktree", "list").split("\n").length, 1);
});

test("a failed playbook fails the deploy and does not check health", () => {
  const result = run(["production", "v2026.12.14"], { CONFIRM: "production", STAND_IN_PLAYBOOK_STATUS: "2" });
  assert.notEqual(result.status, 0);
  assert.doesNotMatch(result.stdout, /Healthy/);
});

test("a deploy whose API does not come up healthy fails", () => {
  const result = run(["production", "v2026.12.14"], { CONFIRM: "production", STAND_IN_HEALTHY: "false" });
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /::error::https:\/\/api\.example\.test\/api\/health did not report healthy/);
});

test("production needs production typed in confirm", () => {
  assertFails(run(["production", "v2026.12.14"]), /Type production in confirm/);
  assertFails(run(["production", "v2026.12.14"], { CONFIRM: "yes" }), /Type production in confirm/);
});

for (const name of ["main", "v2026.12", "2026.12.14", "v2026.12.14-rc1", repo.second]) {
  test(`production refuses '${name}' as a release tag`, () => {
    assertFails(run(["production", name], { CONFIRM: "production" }), /is not a release tag/);
  });
}

test("production refuses a tag that is not on the origin", () => {
  assertFails(
    run(["production", "v2030.01.01"], { CONFIRM: "production" }),
    /Could not fetch main, release and the tag v2030\.01\.01 from origin/,
  );
});

test("production refuses a tag that is not on main", () => {
  assertFails(run(["production", "v2026.12.15"], { CONFIRM: "production" }), /v2026\.12\.15 is not on main/);
});

test("production refuses a tag behind the release branch, which is a rollback done by hand", () => {
  assertFails(
    run(["production", "v2026.01.01"], { CONFIRM: "production" }),
    /v2026\.01\.01 is behind the release branch/,
  );
});

test("staging deploys the commit CI passed when it is the head of main", () => {
  const result = run(["staging", repo.third], { EVENT_NAME: "workflow_run" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.recorded.args, new RegExp(`-l greencloud-staging .* -e repo_branch=${repo.third}$`));
  assert.match(result.recorded.inventory, /^\[app\]\ngreencloud-staging ansible_host=/);
});

test("staging skips, and succeeds, when main has moved on since CI passed", () => {
  const result = run(["staging", repo.second], { EVENT_NAME: "workflow_run" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /::notice::Not deploying \w+: main has moved on/);
  assert.equal(result.recorded, null);
});

test("staging started by hand deploys any commit", () => {
  const result = run(["staging", repo.off], { EVENT_NAME: "workflow_dispatch" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.recorded.args, new RegExp(`-e repo_branch=${repo.off}$`));
});

test("staging does not need a confirmation", () => {
  assert.equal(run(["staging", repo.third]).status, 0);
});

for (const name of [
  "DEPLOY_SSH_KEY",
  "DEPLOY_KNOWN_HOSTS",
  "VAULT_PASSWORD",
  "INSTANCE_VAULT",
  "DEPLOY_HOST",
  "HEALTH_URL",
]) {
  test(`a deploy without ${name} fails before the playbook`, () => {
    assertFails(run(["staging", repo.third], { [name]: "" }), new RegExp(`${name} is not set in this environment`));
  });
}

test("a deploy needs an instance and a target", () => {
  assertFails(run(["staging"]), /Usage:/);
  assertFails(run(["preview", "v2026.12.14"]), /Usage:/);
});

test("the deploy folder is left clean in the clone", () => {
  run(["staging", repo.third]);
  assert.equal(statSync(path.join(repo.clone, ".git")).isDirectory(), true);
  assert.equal(git(repo.clone, "status", "--porcelain"), "");
});
