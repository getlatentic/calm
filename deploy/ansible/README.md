# Plan-to-Tutor API server (Ansible)

This playbook sets up one Ubuntu 24.04 server that runs the Plan-to-Tutor backend API.

- One systemd unit, `ptt-api`, serves the API and runs the background jobs from the MySQL `jobs` table.
- nginx is the only public listener, and it serves nothing but `/api/`.
- Each deploy pulls the code from git, applies the migrations, and restarts `ptt-api` when the code changed.
- A systemd timer dumps the database every night, optionally to a private GitHub repository too.
- certbot gets the TLS certificate and renews it.
- The frontend is a static Vite build on Cloudflare Pages, not on this server.

| Component | What | Listens on |
| --- | --- | --- |
| MySQL | MySQL 9.7 LTS from the MySQL APT repository, collation `utf8mb4_0900_as_cs` | localhost:3306 |
| `ptt-api` | FastAPI under uvicorn, with the job runner | 127.0.0.1:`backend_port` (8000) |
| nginx | `/api/` proxy, with the `/api` prefix removed | 0.0.0.0:`api_public_port` (8085) |
| `db-backup.timer` | Nightly `mysqldump` at 02:30, server time | none |

## Install

On the control machine:

```bash
cd deploy/ansible
ansible-galaxy collection install -r requirements.yml
cp inventory.example.ini inventory.ini   # set ansible_host and ansible_user
```

## Configure

[`group_vars/all.yml`](group_vars/all.yml) holds the defaults.
Supply these values yourself:

| Variable | Default | Value |
| --- | --- | --- |
| `db_password` | `CHANGE_ME` | The password of the app database user |
| `openrouter_api_key` | `CHANGE_ME` | Copy it from `apps/backend/.env` |
| `dspy_model` | `CHANGE_ME` | Copy it from `apps/backend/.env` |
| `hf_token` | `CHANGE_ME` | A Hugging Face read token with access to the gated `tosinamuda/ng-jss1-math-*` datasets |
| `cors_allowed_origins` | `""` | The frontend origins (see [CORS](#cors)) |
| `server_name` | `$PTT_SERVER_NAME`, else `plan-to-tutor.example.com` | The DNS name or IP address of the server |
| `certbot_email` | `$PTT_CERTBOT_EMAIL`, else `CHANGE_ME` | Only with `enable_tls: true` |
| `db_backup_deploy_key` | none | Only with `db_backup_git_repo` (see [Database backups](#database-backups)) |

Put the secrets in a per-host vault file. Git ignores `*.vault.yml`.

```bash
cd deploy/ansible
ansible-vault create <host>.vault.yml   # prompts for a new vault password
ansible-vault view <host>.vault.yml     # confirm that it decrypts
ansible-vault edit <host>.vault.yml     # change a value later
```

```yaml
# <host>.vault.yml
db_password: "..."
openrouter_api_key: "..."
dspy_model: "..."
hf_token: "..."
cors_allowed_origins: "https://<your-frontend>.pages.dev"
```

Each deploy command passes this file with `-e @<host>.vault.yml --ask-vault-pass`.
Extra variables override `group_vars` and `host_vars`.
To skip the prompt, use `--vault-password-file` with a `chmod 600` file outside the repository.
If a plaintext copy of the file was ever exposed, rotate `db_password`.

These variables have defaults that you can change:

| Variable | Default | Controls |
| --- | --- | --- |
| `repo_url`, `repo_branch` | `git@github.com:tosinamuda/lpcg.git`, `main` | The code that the server pulls |
| `app_user`, `app_root` | `ptt`, `/opt/plan-to-tutor` | The service user and the checkout |
| `db_name`, `db_user` | `plan_to_tutor` | The app database and its user |
| `backend_port` | `8000` | The localhost port of `ptt-api` |
| `api_public_port` | `8085` | The nginx port |
| `enable_tls` | `false` | TLS on `api_public_port` (see [TLS](#tls)) |
| `run_seeds` | `false` | The seed chain after the migrations |
| `manage_app_user`, `manage_default_site` | `true` | Whether the playbook creates the user and disables the nginx default site |

### Git access on the server

The server pulls `repo_url` at `repo_branch` on each deploy, so push your branch first.
For a private repository, give the app user a read-only deploy key:

```bash
# On the server. <app_user> is ptt, or www-data on a shared host.
sudo -u <app_user> -H sh -c '
  mkdir -p -m 700 ~/.ssh
  ssh-keygen -t ed25519 -f ~/.ssh/lpcg_deploy -N "" -C lpcg-deploy
  printf "Host github.com\n  IdentityFile ~/.ssh/lpcg_deploy\n" >> ~/.ssh/config
  ssh-keyscan github.com >> ~/.ssh/known_hosts
  cat ~/.ssh/lpcg_deploy.pub'   # add this key in GitHub: repository > Settings > Deploy keys
```

### Shared host

On a server that already runs other sites, set these in `host_vars/<host>.yml`:

```yaml
app_user: www-data          # an existing web user
manage_app_user: false      # do not create or change that user
manage_default_site: false  # keep the nginx default site and the other vhosts
backend_port: 8010          # a free localhost port
server_name: api.example.com
api_public_port: 443
enable_tls: true
db_name: myapp
db_user: myapp
```

The nginx vhost matches on `server_name`, so it shares ports 80 and 443 with the other vhosts.
[`host_vars/greencloud.yml`](host_vars/greencloud.yml) is a complete example.

## Deploy

```bash
cd deploy/ansible

# First run, on an empty database: also run the seed chain
PTT_SERVER_NAME=api.example.com \
ansible-playbook site.yml -e @<host>.vault.yml --ask-vault-pass -e run_seeds=true

# Every update after that
ansible-playbook site.yml -e @<host>.vault.yml --ask-vault-pass
```

The roles in [`site.yml`](site.yml) run in this order:

1. `common` installs git, uv, the WeasyPrint libraries, and TeX with TikZ and `dvisvgm`.
2. `mysql` installs MySQL and creates the app database and its user.
3. `backend` pulls the code, writes `apps/backend/.env`, and runs `uv sync`.
4. `backend` stops and deletes the units `ptt-worker`, `ptt-flower`, `ptt-relay` and `ptt-relay.timer`, if they exist.
5. `backend` runs these commands in `apps/backend`:

   ```bash
   uv run alembic upgrade head                                   # migrations/schema
   uv run python scripts/seed_all.py --no-migrate                # only with run_seeds=true
   uv run python -m scripts.seed_content_specifications          # adds new specification revisions
   uv run python -m migrations.data.requeue_unfinished_work      # gives each unfinished generation a job
   ```

6. `backend` installs and starts `ptt-api`. It restarts `ptt-api` when the code, `.env` or the unit file changed.
7. `nginx` writes the vhost and, with `enable_tls: true`, gets the certificate.
8. `db_backup` installs the backup script and its timer.

A failed task stops the play before the restart.
Fix the cause, then run the playbook again.

### Seeds

[`scripts/seed_all.py`](../../apps/backend/scripts/seed_all.py) runs the seeds in order and stops at the first failure.
The last two steps are `seed_msc_study` and `seed_figures`.
Each seed is idempotent.
To run one seed on a live server:

```bash
ssh <server> "cd /opt/plan-to-tutor/apps/backend && sudo -u ptt PYTHONPATH=. /usr/local/bin/uv run python scripts/seed_casbin_policies.py"
```

- Run `seed_casbin_policies` when `migrations/data/casbin_policy_seed.py` changes.
- Run `seed_msc_study` when the study pins or the importer change.
  It fetches the two gated datasets at their pinned commits and checks each file against `PROVENANCE.json`.
  It keeps a current import and replaces an older one in one transaction.
- `seed_figures` draws each stored TikZ figure into SVG, and the API serves it from `/figures/<sha256>.svg`.
  Without TeX, a figure shows its caption.

## Operate

```bash
sudo systemctl status ptt-api nginx
sudo systemctl restart ptt-api      # the API and its jobs
sudo journalctl -u ptt-api -f       # API and job logs
curl http://<server_name>:8085/api/auth/me -H "x-teacher-code: <code>"   # the user for that code
```

A stop or restart stops the running jobs and queues them again.
The ops panel shows each job, its runs, and its last error.

The job runner settings are in `JobsConfig` in [`apps/backend/src/app/config.py`](../../apps/backend/src/app/config.py):

| Setting | Value | Effect |
| --- | --- | --- |
| `slots` | 4 | Jobs that run at the same time, each in its own process |
| `heartbeat_seconds` | 30 | How often a running job renews its claim |
| `lease_seconds` | 120 | A job whose claim lapses runs again |
| `time_limit_seconds` | 7200 | The runner stops a job that runs longer, and queues it again |

A job runs again up to the number of runs that its kind allows.
Each slot adds one process that loads the app, so add slots only when the server has the memory.

## CORS

The frontend calls the API from a different origin.
`cors_allowed_origins` goes into `CORS_ALLOWED_ORIGINS` in `.env`, and [`app/cors.py`](../../apps/backend/src/app/cors.py) reads it.

- Separate the patterns with commas or spaces.
- Each pattern is an exact origin or contains `*`. The `*` matches one or more characters other than `/`.
- A pattern without a scheme matches http and https.
- The API always allows `http://localhost:<port>` and `http://127.0.0.1:<port>`.
- The API matches the whole origin, so `https://*.example.com` does not match `https://x.example.com.evil.com`.

```yaml
cors_allowed_origins: "https://app.example.com, https://*.example.pages.dev"
```

`https://*.<project>.pages.dev` matches every Cloudflare Pages preview deploy.

## Frontend

Vite puts the API address into the build:

```bash
# From the repository root
VITE_API_BASE_URL="http://<server_name>:8085/api" npm run build:frontend   # https:// with TLS
wrangler pages deploy apps/frontend/dist
```

Set `VITE_API_BASE_URL` for the Pages Preview environment too.
Without it, a preview calls `http://localhost:8000`.

## TLS

When DNS points at the server, deploy with `enable_tls=true`:

```bash
PTT_SERVER_NAME=api.example.com \
PTT_CERTBOT_EMAIL=you@example.com \
ansible-playbook site.yml -e @<host>.vault.yml --ask-vault-pass -e enable_tls=true
```

1. nginx serves the ACME challenge for `server_name` on port 80.
2. certbot gets the certificate with the webroot HTTP-01 challenge, unless the certificate exists.
3. nginx serves HTTPS on `api_public_port` and redirects other port 80 requests to HTTPS.
4. `certbot.timer` renews the certificate, and a deploy hook then reloads nginx.

Port 80 must stay open to the internet, because each renewal uses it.
Then rebuild the frontend with the `https://` API address.

## Database backups

The `db_backup` role writes `<app_root>/backups/mysql/<db>-<UTC time>.sql.gz` each night.
It uses `mysqldump --single-transaction` and deletes dumps older than `db_backup_retention_days` (14).

```bash
sudo systemctl list-timers db-backup.timer         # the next run
sudo systemctl start db-backup.service             # a backup now
sudo journalctl -u db-backup.service -e            # the log of the last run
ls -lh /opt/plan-to-tutor/backups/mysql            # the dumps
gunzip < <dump>.sql.gz | mysql <db>                # restore into an empty database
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
[`../lima/ptt-test.yaml`](../lima/ptt-test.yaml) forwards port 8085 to the Mac.

```bash
brew install lima
limactl start ./deploy/lima/ptt-test.yaml   # the first start downloads the Ubuntu image

cd deploy/ansible
bash lima-inventory.sh                      # writes inventory.ini from the VM's ssh.config

ansible-playbook site.yml \
  -e run_seeds=true \
  -e "server_name=127.0.0.1" \
  -e "db_password=testpass" \
  -e "openrouter_api_key=test" \
  -e "dspy_model=openrouter/openai/gpt-4o-mini" \
  -e "hf_token=<a real read token>" \
  -e "cors_allowed_origins=http://localhost:5173"
# The seed chain stops at seed_msc_study without a real hf_token.

curl http://localhost:8085/api/experiments -H "x-teacher-code: researcher"
VITE_API_BASE_URL="http://localhost:8085/api" npm run dev:frontend   # from the repository root

limactl stop ptt-test
limactl delete ptt-test                     # the next start builds a new VM
```

## Files

```
deploy/ansible/
├── site.yml                 # the play: common, mysql, backend, nginx, db_backup
├── group_vars/all.yml       # defaults for every host
├── host_vars/greencloud.yml # the shared production host
├── inventory.example.ini    # copy to inventory.ini
├── lima-inventory.sh        # writes inventory.ini for the Lima VM
├── requirements.yml         # Ansible collections
└── roles/
    ├── common/              # packages, WeasyPrint libraries, TeX, uv, app user
    ├── mysql/               # MySQL 9, the app database and user
    ├── backend/             # checkout, .env, migrations, seeds, ptt-api unit
    ├── nginx/               # the API vhost and TLS
    └── db_backup/           # the nightly dump and its timer
```
