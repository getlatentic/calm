# CALM API server (Ansible)

This playbook sets up the CALM backend API on Ubuntu 24.04.
One server can run more than one instance of the API.

- One systemd unit per instance serves the API and runs the background jobs from the MySQL `jobs` table.
- nginx is the only public listener, and it serves nothing but `/api/`.
- Each deploy pulls the code from git, applies the migrations, and restarts the API when the code changed.
- A systemd timer dumps the database of each instance every night, optionally to a private GitHub repository too.
- certbot gets the TLS certificate and renews it.
- The frontend is a static Vite build on Cloudflare Pages, not on this server.

## Instances

The shared host `greencloud` runs two instances.
Each instance is a host in the inventory, and both hosts point at the same server.

| Instance   | Code                                        | `server_name`                      | Frontend                               |
| ---------- | ------------------------------------------- | ---------------------------------- | -------------------------------------- |
| Production | a release tag, `-e release_tag=vYYYY.MM.DD` | `calm-api.getlatentic.com`         | `https://calm.getlatentic.com`         |
| Staging    | `main`                                      | `calm-staging-api.getlatentic.com` | `https://calm-staging.getlatentic.com` |

[`host_vars/greencloud.yml`](host_vars/greencloud.yml) and [`host_vars/greencloud-staging.yml`](host_vars/greencloud-staging.yml) set the other names of each instance: directory, unit, port, database, vhost and backup. The defaults are in [`group_vars/all.yml`](group_vars/all.yml).

The play protects each instance:

- A run deploys one instance. Always name it with `-l`.
- A production run stops unless `release_tag` is a tag like `vYYYY.MM.DD` or `vYYYY.MM.DD.1` that exists on origin.
- The play loads the vault of the host that it deploys, so an instance cannot get the secrets of another instance.
- The server tasks (packages, MySQL, nginx, certbot) only install what is missing. They do not restart MySQL.

## Install

On the control machine:

```bash
cd deploy/ansible
ansible-galaxy collection install -r requirements.yml
cp inventory.example.ini inventory.ini   # add ansible_ssh_private_key_file if you need it
```

## Configure

Each instance has a vault file `<host>.vault.yml` in `deploy/ansible`.
Git ignores `*.vault.yml`. Do not commit a vault file.
The play loads the file for the host, and stops if the file is missing.

| Variable                     | Value                                                                                                                                                                                                                 |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `db_password`                | The password of the instance database user. Use a different password for each instance.                                                                                                                               |
| `bedrock_mantle_api_key`     | The generator key. Copy `BEDROCK_MANTLE_API_KEY` from `apps/backend/.env`. The API does not start without it.                                                                                                         |
| `deepseek_api_key`           | The engine key. Copy `DEEPSEEK_API_KEY` from `apps/backend/.env`. Every plugin writer runs on DeepSeek, so none works without it.                                                                                     |
| `download_link_secret`       | Any long random string, such as `openssl rand -hex 32`. It signs the download links for slide decks; a link made on one machine is not valid on another.                                                              |
| `cloudflare_email_api_token` | Optional. A Cloudflare API token with permission to send email, for an account whose `getlatentic.com` is onboarded to Email Sending. Without it, a workspace invitation is still made and its owner shares the link. |
| `turnstile_secret`           | Optional. The secret of the Turnstile widget the `/teach` page uses. Without it, guest classes are off.                                                                                                               |
| `cors_allowed_origins`       | The frontend origins of the instance (see [CORS](#cors))                                                                                                                                                              |
| `db_backup_deploy_key`       | Only with `db_backup_git_repo` (see [Database backups](#database-backups))                                                                                                                                            |

Use the same vault password for all vault files:

```bash
cd deploy/ansible
ansible-vault create greencloud-staging.vault.yml --vault-password-file ~/.config/lpcg/vault_pass.txt
ansible-vault view greencloud-staging.vault.yml --vault-password-file ~/.config/lpcg/vault_pass.txt
```

The other variables have defaults in [`group_vars/all.yml`](group_vars/all.yml) and `roles/*/defaults/`. Change them in `host_vars/<host>.yml`.

### Git access on the server

The server pulls `repo_url` on each deploy, so push the branch or the tag first.
All instances on a server use the same read-only deploy key.
To give the app user a deploy key:

```bash
# On the server. <app_user> is ptt, or www-data on a shared host.
sudo -u <app_user> -H sh -c '
  mkdir -p -m 700 ~/.ssh
  ssh-keygen -t ed25519 -f ~/.ssh/lpcg_deploy -N "" -C lpcg-deploy
  printf "Host github.com\n  IdentityFile ~/.ssh/lpcg_deploy\n" >> ~/.ssh/config
  ssh-keyscan github.com >> ~/.ssh/known_hosts
  cat ~/.ssh/lpcg_deploy.pub'   # add this key in GitHub: repository > Settings > Deploy keys
```

### Add an instance

1. Copy `host_vars/greencloud-staging.yml` to `host_vars/<host>.yml`.
2. Change every instance name in it to a free value. Find the used ports with `ss -tlnH`.
3. Add `<host>` to `inventory.ini` with the same `ansible_host`.
4. Create `<host>.vault.yml`.
5. Add a DNS record for `server_name`.

## Deploy

Run the playbook from a checkout of the ref that you deploy.
The tasks then match the code on the server.
Replace `VAULT` with `--vault-password-file ~/.config/lpcg/vault_pass.txt`, or use `--ask-vault-pass`.

### Staging

```bash
git switch main && git pull
cd deploy/ansible
ansible-playbook site.yml -l greencloud-staging VAULT
```

On the first run, add `-e run_seeds=true`.

### Release to production

1. Deploy `main` to staging, and test it on `https://calm-staging.getlatentic.com`.
2. Tag the commit and push the tag:

   ```bash
   git switch main && git pull
   TAG=v$(date +%Y.%m.%d)          # add .1, .2 for a second release on one day
   git tag -a "$TAG" -m "Release $TAG"
   git push origin "$TAG"
   ```

3. Deploy the API:

   ```bash
   git checkout "$TAG"
   cd deploy/ansible
   ansible-playbook site.yml -l greencloud -e release_tag="$TAG" VAULT
   ```

4. Deploy the frontend. Cloudflare Pages builds production from the `release` branch:

   ```bash
   git push origin "$TAG^{commit}:refs/heads/release"
   ```

5. Do a check of `https://calm.getlatentic.com` and `https://calm-api.getlatentic.com/api/health`.
6. Run `git switch main`.

### Roll back production

1. Find the previous tag with `git tag --list 'v*' --sort=-creatordate`, and set `PREV` to it.
2. If the bad release added a file in `apps/backend/migrations/schema/versions`, downgrade the schema first.
   Do this while the bad release is still on the server:

   ```bash
   git checkout "$PREV" && (cd apps/backend && uv run alembic heads)   # the revision of PREV
   ssh root@<host> "cd /opt/lpcg/apps/backend && sudo -u www-data /usr/local/bin/uv run alembic downgrade <revision>"
   ```

3. Deploy the previous tag:

   ```bash
   git checkout "$PREV"
   cd deploy/ansible
   ansible-playbook site.yml -l greencloud -e release_tag="$PREV" VAULT
   git push --force origin "$PREV^{commit}:refs/heads/release"
   ```

For a faster frontend rollback, open the Pages project, select **Deployments**, and select **Rollback** on the previous production deployment.

### Deploy from GitHub

The Deploy workflow (`.github/workflows/deploy.yml`) runs the same playbook from GitHub.

- **Staging** deploys each commit of `main` that passes CI. It deploys that commit and not a later one: if `main` has moved on, the run does nothing, because the push that moved it has its own run.
- **Production** deploys when you run the workflow by hand, then approve it:
  1. Push the release tag, as in "Release to production" above.
  2. Open **Actions**, select **Deploy**, and select **Run workflow** on `main`.
  3. Set `environment` to `production`, `release_tag` to the tag, and `confirm` to `production`.
  4. Approve the run as the reviewer.

  The tag must be on `main` and not behind the `release` branch. After the playbook and the health check pass, the workflow moves `release` to the tag, and Cloudflare Pages builds the frontend. A rollback goes back, so it stays a manual step (see "Roll back production").

- Every deploy first runs the backup unit on the server, so a dump from just before the schema changes is in the backups folder. A failed dump stops the deploy.
- **Staging by hand:** run the workflow with `environment` set to `staging`, from any branch.

The `environment` job checks the setup below before anything deploys. Staging is skipped until its environment exists. Production fails unless its environment has a required reviewer, allows `main` only, and does not let administrators bypass the rules. A repository secret with the name of a deploy secret also fails the run, because it would stand in for a missing environment secret.

#### One-time setup

Replace `<login>` with your GitHub login and `<server>` with the server's address.

1. Make a key for GitHub only. Add its public half to `/root/.ssh/authorized_keys` on the server. Remove that line to revoke GitHub's access:

   ```bash
   ssh-keygen -t ed25519 -N '' -C calm-github-deploy -f ~/.config/lpcg/github-deploy-key
   ssh-copy-id -i ~/.config/lpcg/github-deploy-key.pub root@<server>
   ```

2. Save the server's host key, and compare its fingerprint with one that you already trust:

   ```bash
   ssh-keyscan -t ed25519 <server> > /tmp/known_hosts
   ssh-keygen -lf /tmp/known_hosts
   ```

3. Make the two environments. Production needs you as the reviewer, `main` as its only branch, and no bypass for administrators:

   ```bash
   gh api -X PUT repos/getlatentic/calm/environments/staging
   gh api -X PUT repos/getlatentic/calm/environments/production --input - <<JSON
   {"reviewers": [{"type": "User", "id": $(gh api users/<login> --jq .id)}],
    "prevent_self_review": false, "can_admins_bypass": false,
    "deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}}
   JSON
   gh api -X POST repos/getlatentic/calm/environments/production/deployment-branch-policies -f name=main -f type=branch
   ```

   `prevent_self_review` is off so that one person can run and approve a deploy. Turn it on when a second reviewer exists.

4. Put the secrets and variables in each environment, and in no other place. Set `ENV` to `staging` and `VAULT` to `greencloud-staging`, then do it again with `production` and `greencloud`:

   ```bash
   ENV=staging VAULT=greencloud-staging
   gh secret set DEPLOY_SSH_KEY --env "$ENV" < ~/.config/lpcg/github-deploy-key
   gh secret set DEPLOY_KNOWN_HOSTS --env "$ENV" < /tmp/known_hosts
   gh secret set VAULT_PASSWORD --env "$ENV" < ~/.config/lpcg/vault_pass.txt
   gh secret set INSTANCE_VAULT --env "$ENV" < deploy/ansible/$VAULT.vault.yml
   gh variable set DEPLOY_HOST --env "$ENV" --body <server>
   gh variable set HEALTH_URL --env "$ENV" --body https://calm-staging-api.getlatentic.com/api/health   # production: https://calm-api.getlatentic.com/api/health
   ```

   `INSTANCE_VAULT` is the encrypted vault file, and `VAULT_PASSWORD` opens it. Set `INSTANCE_VAULT` again each time that you change a vault file.

The playbook connects as `root` and installs packages, so the key is as strong as a root login on a server that other apps share. Keep it in the two environments only, and keep the reviewer on production.

### What a deploy does

Each deploy pulls the code, writes `.env`, runs the migrations, seeds and plugin installs, and restarts the API when anything changed.
The roles and their order are in [`site.yml`](site.yml).

A failed task stops the play before the restart.
Fix the cause, then run the playbook again.

### Seeds

To import the study on a live instance:

```bash
ssh <server> "cd <app_root>/apps/backend && sudo -u <app_user> PYTHONPATH=. /usr/local/bin/uv run python scripts/seeds/fetch_datasets.py --experiments"
ssh <server> "cd <app_root>/apps/backend && sudo -u <app_user> PYTHONPATH=. /usr/local/bin/uv run python scripts/seeds/seed_msc_study.py"
```

## Operate

```bash
sudo systemctl status ptt-api ptt-api-staging nginx
sudo systemctl restart ptt-api-staging     # the API and its jobs
sudo journalctl -u ptt-api-staging -f      # API and job logs
curl https://calm-staging-api.getlatentic.com/api/health
```

A stop or restart stops the running jobs and queues them again.
The ops panel shows each job, its runs, and its last error.

The job runner settings (slots, lease, time limit) are in `JobsConfig` in [`apps/backend/src/app/config.py`](../../apps/backend/src/app/config.py).
Each slot adds one process that loads the app, so add slots only when the server has the memory.

## CORS

The frontend calls the API from a different origin.
`cors_allowed_origins` goes into `CORS_ALLOWED_ORIGINS` in `.env`, and [`app/cors.py`](../../apps/backend/src/app/cors.py) reads it.

- Separate the patterns with commas or spaces.
- Each pattern is an exact origin or contains `*`. The `*` matches one or more characters other than `/`.
- A pattern without a scheme matches http and https.
- With no patterns set, the API allows `http://localhost:<port>` and `http://127.0.0.1:<port>` only. With patterns set, it allows only those.
- The API matches the whole origin, so `https://*.example.com` does not match `https://x.example.com.evil.com`.

Each instance's vault sets `cors_allowed_origins`. Production allows `https://calm.getlatentic.com`; staging allows `https://calm-staging.getlatentic.com` and the Pages preview origins.

## Frontend

Cloudflare Pages builds `apps/frontend` from git, in one Pages project for each instance.
A custom domain on a Pages project serves that project's production branch, so staging needs its own project.

| Project        | Production branch | Custom domain                  | `VITE_API_BASE_URL`                            |
| -------------- | ----------------- | ------------------------------ | ---------------------------------------------- |
| `calm`         | `release`         | `calm.getlatentic.com`         | `https://calm-api.getlatentic.com/api`         |
| `calm-staging` | `main`            | `calm-staging.getlatentic.com` | `https://calm-staging-api.getlatentic.com/api` |

Pages cannot build a tag, so production builds the `release` branch, and the release step moves `release` to the tag.
Staging builds every merge to `main`.

Both projects use the same build settings:

| Setting             | Where                            | Value                      |
| ------------------- | -------------------------------- | -------------------------- |
| Build command       | Settings > Builds                | `npm run build`            |
| Build output        | Settings > Builds                | `dist`                     |
| Root directory      | Settings > Builds                | `apps/frontend`            |
| `VITE_API_BASE_URL` | Settings > Variables and Secrets | The API in the table above |

Vite puts `VITE_API_BASE_URL` into the build, so a change applies at the next build.

## TLS

When DNS points at the server, deploy with `enable_tls: true` (both greencloud instances set it):

1. nginx serves the ACME challenge for `server_name` on port 80.
2. certbot gets the certificate with the webroot HTTP-01 challenge, unless the certificate exists.
3. nginx serves HTTPS on `api_public_port` and redirects other port 80 requests to HTTPS.
4. `certbot.timer` renews the certificate, and a deploy hook then reloads nginx.

Port 80 must stay open to the internet, because each renewal uses it.

## Database backups

The `db_backup` role writes `<app_root>/backups/mysql/<db>-<UTC time>.sql.gz` each night.
It uses `mysqldump --single-transaction` and deletes dumps older than `db_backup_retention_days`.

```bash
sudo systemctl list-timers 'db-backup.timer' 'ptt-db-backup-staging.timer'   # the next runs
sudo systemctl start ptt-db-backup-staging.service   # a staging backup now
sudo journalctl -u ptt-db-backup-staging.service -e  # the log of the last run
ls -lh /opt/lpcg-staging/backups/mysql               # the dumps
gunzip < <dump>.sql.gz | mysql <db>                  # restore into an empty database
```

To push each dump to GitHub too:

1. Create a private GitHub repository, because the dumps contain real rows.
2. Make a key pair with `ssh-keygen -t ed25519 -f db_backup_key -N ""`.
3. Add the public key to the repository as a deploy key with write access.
4. Put the private key in the vault file as `db_backup_deploy_key`, as a YAML literal block.
5. Set `db_backup_git_repo` to the SSH URL of the repository in `host_vars/<host>.yml`.
6. Run the playbook.

## Test on a local VM

[Lima](https://lima-vm.io/) runs an Ubuntu 24.04 VM on macOS.
[`lima-prepare.sh`](lima-prepare.sh) points both instances at the VM, with their real `host_vars`.
It writes test vault files, and mirrors the branches and tags of your clone into the VM as `repo_url`.

```bash
brew install lima
limactl start ./deploy/lima/ptt-test.yaml   # the first start downloads the Ubuntu image

cd deploy/ansible
./lima-prepare.sh                           # set LIMA_HOME if your Lima home is not ~/.lima

ansible-playbook -i .lima/inventory.ini site.yml -l greencloud-staging -e enable_tls=false
ansible-playbook -i .lima/inventory.ini site.yml -l greencloud -e enable_tls=false -e release_tag=<a tag>

curl -H "Host: calm-staging-api.getlatentic.com" http://localhost:8443/api/health
curl -H "Host: calm-api.getlatentic.com" http://localhost:8443/api/health

limactl stop ptt-test
limactl delete ptt-test                     # the next start builds a new VM
```
