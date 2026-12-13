#!/usr/bin/env bash
# Deploys one instance of the API with the Ansible playbook, from a GitHub Actions runner.
#
#   deploy/ci/deploy.sh staging <commit>
#   deploy/ci/deploy.sh production <release tag>      (CONFIRM=production)
#
# The playbook runs from a worktree of the commit that is deployed, so its tasks match the code
# that goes on the server. Run it from a checkout with all history, tags included.
#
# Staging: when the Deploy workflow was started by a CI run (EVENT_NAME=workflow_run) and main
# has moved on since, nothing is deployed: the push that moved it has its own run.
# Production: the tag must be on main and ahead of the release branch. A rollback goes back, so
# it is done by hand (deploy/ansible/README.md, Roll back production).
#
# In the environment: DEPLOY_SSH_KEY, DEPLOY_KNOWN_HOSTS, VAULT_PASSWORD and INSTANCE_VAULT (the
# instance's encrypted vault file) as secrets; DEPLOY_HOST (the server) and HEALTH_URL (the
# API's health address) as variables; optional DEPLOY_USER (default root).
set -euo pipefail

RELEASE_TAG_PATTERN='^v[0-9]{4}\.[0-9]{2}\.[0-9]{2}(\.[0-9]+)?$'
HEALTH_ATTEMPTS=24
HEALTH_PAUSE_SECONDS=5

fail() {
  echo "::error::$*"
  exit 1
}

require_environment() {
  local name
  for name in DEPLOY_SSH_KEY DEPLOY_KNOWN_HOSTS VAULT_PASSWORD INSTANCE_VAULT DEPLOY_HOST HEALTH_URL; do
    [[ -n "${!name:-}" ]] || fail "$name is not set in this environment."
  done
}

# These set `commit` and are not called in a command substitution, so their errors reach the log.
commit=""

resolve_commit() {
  commit="$(git rev-parse --verify --quiet "$1^{commit}")" || fail "$1 is not a commit here."
}

# Staging is skipped, not failed, when a newer commit is on main: that commit's run deploys it.
resolve_staging_commit() {
  resolve_commit "$1"
  git fetch --quiet origin main
  if [[ "${EVENT_NAME:-}" == workflow_run && "$commit" != "$(git rev-parse origin/main)" ]]; then
    echo "::notice::Not deploying $commit: main has moved on."
    exit 0
  fi
}

resolve_production_commit() {
  local tag="$1"
  [[ "${CONFIRM:-}" == production ]] || fail "Type production in confirm to deploy production."
  [[ "$tag" =~ $RELEASE_TAG_PATTERN ]] || fail "'$tag' is not a release tag (vYYYY.MM.DD or vYYYY.MM.DD.N)."
  git fetch --quiet origin main release "refs/tags/$tag:refs/tags/$tag" ||
    fail "Could not fetch main, release and the tag $tag from origin. Push the tag first."
  resolve_commit "refs/tags/$tag"
  git merge-base --is-ancestor "$commit" origin/main ||
    fail "$tag is not on main; production deploys a tag of main only."
  git merge-base --is-ancestor origin/release "$commit" ||
    fail "$tag is behind the release branch. A rollback is done by hand: deploy/ansible/README.md, Roll back production."
}

write_inputs() {
  local work="$1" host="$2"
  (
    umask 077
    printf '%s\n' "$DEPLOY_SSH_KEY" > "$work/ssh_key"
    printf '%s\n' "$DEPLOY_KNOWN_HOSTS" > "$work/known_hosts"
    printf '%s' "$VAULT_PASSWORD" > "$work/vault_password"
    printf '%s\n' "$INSTANCE_VAULT" > "$work/instance.vault.yml"
  )
  cat > "$work/inventory.ini" <<EOF
[app]
$host ansible_host=$DEPLOY_HOST ansible_user=${DEPLOY_USER:-root} ansible_ssh_private_key_file=$work/ssh_key ansible_ssh_common_args='-o UserKnownHostsFile=$work/known_hosts -o StrictHostKeyChecking=yes -o IdentitiesOnly=yes -o ServerAliveInterval=30'
EOF
}

wait_until_healthy() {
  local attempt
  for ((attempt = 1; attempt <= HEALTH_ATTEMPTS; attempt++)); do
    if curl --fail --silent --max-time 10 "$HEALTH_URL" | grep -q healthy; then
      echo "Healthy: $HEALTH_URL"
      return 0
    fi
    sleep "$HEALTH_PAUSE_SECONDS"
  done
  fail "$HEALTH_URL did not report healthy after the deploy."
}

instance="${1:-}"
target="${2:-}"
[[ -n "$target" ]] || fail "Usage: deploy/ci/deploy.sh staging <commit> | production <release tag>"
case "$instance" in
  staging)
    host=greencloud-staging
    resolve_staging_commit "$target"
    extra_vars="repo_branch=$commit"
    ;;
  production)
    host=greencloud
    resolve_production_commit "$target"
    extra_vars="release_tag=$target"
    ;;
  *) fail "Usage: deploy/ci/deploy.sh staging <commit> | production <release tag>" ;;
esac
require_environment

work="$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/deploy.XXXXXX")"
trap 'git worktree remove --force "$work/code" 2> /dev/null || true; rm -rf "$work"' EXIT
write_inputs "$work" "$host"
git worktree add --quiet --detach "$work/code" "$commit"
cp "$work/instance.vault.yml" "$work/code/deploy/ansible/$host.vault.yml"

echo "Deploying $instance at $commit"
(
  cd "$work/code/deploy/ansible"
  ansible-playbook site.yml -i "$work/inventory.ini" -l "$host" \
    --vault-password-file "$work/vault_password" -e "$extra_vars"
)
wait_until_healthy
