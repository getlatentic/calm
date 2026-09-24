# Plan-to-Tutor — Ubuntu API server (Ansible)

Provisions a single Ubuntu server (22.04 or 24.04) with the **backend stack
only** — the frontend is a pure static SPA deployed separately to Cloudflare
Pages/Workers:

| Component  | What                                              | Listens on                |
| ---------- | ------------------------------------------------- | ------------------------- |
| MySQL      | 8 (utf8mb4_0900_as_cs, matches the dev stack)     | localhost:3306            |
| Redis      | 7 (Celery broker + result backend)                | localhost:6379            |
| Backend    | FastAPI via uvicorn (`ptt-api.service`)           | localhost:8000            |
| Worker     | Celery `-Q compiler,artefacts` (`ptt-worker`)     | —                         |
| Flower     | Celery monitoring (`ptt-flower`), **not proxied** | localhost:5555            |
| nginx      | The only public listener; `/api/` proxy           | 0.0.0.0:`api_public_port` |

nginx proxies `http://<server_name>:8085/api/…` to the backend with the
`/api` prefix stripped (`api_public_port` defaults to **8085**). Everything
else returns 404 — no frontend lives on this server.

## The frontend (Cloudflare Pages/Workers)

The SPA is a plain Vite static build — no server runtime. Deploy it to
Cloudflare with the API base baked in at build time:

```bash
# from the repo root (or configure the same in the Pages build settings)
VITE_API_BASE_URL="http://<server_name>:8085/api" npm run build:frontend
# then publish apps/frontend/dist/ (e.g. wrangler pages deploy apps/frontend/dist)
```

Because the SPA now calls the API **cross-origin**, set `cors_allowed_origins`
to the origin pattern(s) the API should allow — a **comma/whitespace-separated**
list (an origin never contains either, so they never clash). The playbook writes
it into the backend's `.env` (`CORS_ALLOWED_ORIGINS`); `app/cors.py` compiles it.
Localhost on any port is always allowed.

Each entry is an exact origin or a `*` **wildcard** — `*` matches one or more
non-slash characters (a port, a label, or several dotted labels), and a
scheme-less entry matches both http and https:

```yaml
cors_allowed_origins: "https://app.example.com, https://*.example.pages.dev, http://localhost:*"
```

`https://*.example.pages.dev` is what covers every Cloudflare Pages
**preview/branch deploy** (`<hash>.<project>.pages.dev`) without listing each
one. Matching is anchored (`re.fullmatch`), so a wildcard can't be suffix-
attacked (`https://*.example.com` never matches `https://x.example.com.evil.com`).

Keep the real value in the **(gitignored) vault** rather than committed
`host_vars`, so the project's origins aren't in the repo — it's passed via
`-e @<host>.vault.yml`, which overrides the empty `group_vars` default.

NB: the preview build must also point at the API, so set `VITE_API_BASE_URL`
for the Pages **Preview** environment (not just Production), or previews fall
back to `http://localhost:8000` and can't reach the backend at all.

## One-time setup (control machine)

Needs: ansible (Node is only needed if you build the frontend locally).

```bash
cd deploy/ansible
ansible-galaxy collection install -r requirements.yml
cp inventory.example.ini inventory.ini   # fill in host + ssh user
```

Secrets: don't leave real values in `group_vars/all.yml`. Override them in a
vaulted file:

```bash
ansible-vault create group_vars/vault.yml
# db_password: "..."
# openrouter_api_key: "..."
# dspy_model: "..."               # copy from apps/backend/.env
# hf_token: "..."                 # read token with access to the gated study datasets
# cors_allowed_origins: "https://<your-frontend>.pages.dev"
```

Also set `server_name` (domain or bare IP). **Code is delivered by git** — the
server clones/pulls `repo_url`@`repo_branch` on every deploy, so push your
branch first. For a private repo, add a **read-only deploy key** to the box:

```bash
ssh <server> 'sudo -u <app_user> -H ssh-keygen -t ed25519 -f ~/.ssh/lpcg_deploy -N "" -C lpcg-deploy'
ssh <server> 'sudo -u <app_user> -H cat ~/.ssh/lpcg_deploy.pub'   # add at GitHub → repo → Settings → Deploy keys (read-only)
# then point git at the key:  ~/.ssh/config -> Host github.com / IdentityFile ~/.ssh/lpcg_deploy
```

### Encrypting the per-host secrets file (`<host>.vault.yml`)

The deploy passes secrets via `-e @greencloud.vault.yml` (db_password, openrouter_api_key,
cors_allowed_origins, and — if the GitHub backup copy is enabled — `db_backup_deploy_key`).
That file is gitignored, but should also be **ansible-vault-encrypted** so the secrets aren't
plaintext on disk. Encrypt it once on the control machine:

```bash
cd deploy/ansible
ansible-vault encrypt greencloud.vault.yml      # prompts for a NEW vault password — remember it
ansible-vault view greencloud.vault.yml         # confirm it still reads
ansible-vault edit greencloud.vault.yml         # how to change values later
```

`ansible-playbook ... -e @greencloud.vault.yml --ask-vault-pass` (the deploy commands below
already pass `--ask-vault-pass`) decrypts it in memory at deploy time — nothing extra is needed
on the server. To avoid the prompt, point `--vault-password-file` at a `chmod 600` file outside
the repo. **Rotate `db_password` if the plaintext file was ever exposed.**

## Deploy — first run (fresh server / fresh database)

```bash
cd deploy/ansible
PTT_SERVER_NAME=api.plan-to-tutor.example.com \
ansible-playbook site.yml --ask-vault-pass -e run_seeds=true
```

(`PTT_SERVER_NAME` overrides `server_name` without editing group_vars;
omit it if you set the domain in `group_vars/all.yml` or pass `-e`.)

`run_seeds=true` runs the seed chain (`scripts/seed_all.py`) once, after
migrations.

## Deploy — every update after that

```bash
cd deploy/ansible
ansible-playbook site.yml --ask-vault-pass
```

That is the whole update story. The playbook re-syncs the code, runs
`uv sync`, runs **migrations** (`alembic upgrade head` — safe and a no-op
when the schema is current), and restarts the services that changed.

- **Migrations: automatic on every deploy.** Never run them by hand on the
  server unless debugging.
- **Seeds: NOT re-run on updates** (`run_seeds` defaults to `false`) — one-time
  bootstrap data, but every seed is **idempotent**, so re-applying on a live DB is
  safe. When seed content changes (e.g. a new Casbin verb), run the one script, or
  pass `-e run_seeds=true` to re-seed the whole chain:

  ```bash
  ssh <server> "cd /opt/plan-to-tutor/apps/backend && sudo -u ptt PYTHONPATH=. /usr/local/bin/uv run python scripts/seed_casbin_policies.py"
  ```

  A failed task aborts the play **before** the service restarts, so the old code
  keeps serving — fix and re-run, or `systemctl restart ptt-api ptt-worker ptt-flower`.

- **The MSc study: the last step of the seed chain.** `scripts/seed_msc_study.py`
  fetches the two gated Hugging Face datasets at the commits the code pins (`hf_token`
  must hold a read token with access), checks every file against its dataset's
  `PROVENANCE.json`, and imports the study, concluded and read-only. It records which
  release and which importer wrote it, so it is idempotent: a host already holding the
  pinned study, imported by the current code, is left alone, and one holding an older
  import has it replaced in one transaction. When the pins or the importer change, run the
  one script:

  ```bash
  ssh <server> "cd /opt/plan-to-tutor/apps/backend && sudo -u ptt PYTHONPATH=. /usr/local/bin/uv run python scripts/seed_msc_study.py"
  ```

- **Frontend: deployed separately** — rebuild + republish to Cloudflare
  whenever frontend code changes; no server involvement.

## Deploying onto a shared host (alongside other apps)

The defaults assume a dedicated box. To deploy onto a server that already runs
other sites (without disturbing them), set these in `host_vars/<host>.yml`:

```yaml
app_user: www-data          # run as an existing web user, not a new service user
manage_app_user: false      # don't create/modify that user
manage_default_site: false  # leave the existing nginx default + other vhosts alone
backend_port: 8010          # pick a localhost port that's free (8000 may be taken)
deploy_method: git
server_name: api.example.com
api_public_port: 443
enable_tls: true
cors_allowed_origins: "https://<your-frontend-origin>"
db_name: myapp
db_user: myapp
```

The app then runs as `www-data` under systemd, behind a **name-based** nginx
vhost (so it coexists with other vhosts on 80/443), and the TLS bootstrap uses
`:80` before switching to `:443 ssl` so it never collides with existing `ssl`
vhosts. See `host_vars/greencloud.yml` for a complete worked example.

## Starting / stopping the app on the server

The playbook installs and enables three systemd units; they start on boot
and restart on failure — normally you never touch them:

```bash
sudo systemctl status  ptt-api ptt-worker ptt-flower nginx
sudo systemctl restart ptt-api      # FastAPI (uvicorn, localhost:8000)
sudo systemctl restart ptt-worker   # Celery worker (generation jobs)
sudo systemctl restart ptt-flower   # Celery monitoring (localhost:5555)
sudo journalctl -u ptt-api -f       # tail API logs
```

Quick health check from anywhere:

```bash
curl http://<server_name>:8085/api/auth/me -H "x-teacher-code: <code>"
```

## Database backups

The `db_backup` role installs a nightly systemd timer (`db-backup.timer`, default
02:30) that runs a consistent `mysqldump` (`--single-transaction`), gzips it to
`{{ app_root }}/backups/mysql/<db>-<UTC>.sql.gz`, and prunes dumps older than
`db_backup_retention_days` (14). Local backups need no configuration.

```bash
sudo systemctl list-timers db-backup.timer    # next run
sudo systemctl start db-backup.service        # run a backup now
sudo journalctl -u db-backup.service -e        # last run's log
ls -lh /opt/lpcg/backups/mysql                 # the dumps
```

**Off-host copy to a private GitHub repo (optional).** Each dump is also committed
+ pushed to a Git repo so a lost VPS doesn't lose the backups. To enable:

1. Create a **private** GitHub repo (the dumps contain real DB rows — never public),
   e.g. `lpcg-db-backups`. It can be empty.
2. Generate a keypair (`ssh-keygen -t ed25519 -f db_backup_key -N ""`) and add the
   **public** key as a **deploy key with write access** on that repo.
3. Put the **private** key in the vault as `db_backup_deploy_key` (a literal block)
   and set `db_backup_git_repo` (the repo's `git@github.com:…` SSH URL) in
   `host_vars/greencloud.yml`. Re-run the playbook.

Restore: `gunzip < <dump>.sql.gz | mysql <db>` (into an empty DB).

## Local testing with Lima

[Lima](https://lima-vm.io/) creates a real Ubuntu VM on macOS using QEMU — no Docker needed.

```bash
# 1. Install Lima (one-time)
brew install lima

# 2. Start the test VM (first run downloads the Ubuntu 24.04 image, ~500 MB)
limactl start ./deploy/lima/ptt-test.yaml

# 3. Write inventory.ini pointing at the VM
cd deploy/ansible
bash lima-inventory.sh         # prints the ansible-playbook command to run next

# 4. Run the playbook (no vault needed for a test run — use dummy secrets)
ansible-playbook site.yml \
  -e run_seeds=true \
  -e "server_name=127.0.0.1" \
  -e "db_password=testpass" \
  -e "openrouter_api_key=test" \
  -e "dspy_model=openrouter/openai/gpt-4o-mini" \
  -e "cors_allowed_origins=http://localhost:5173"

# 5. The API answers on the forwarded port
curl http://localhost:8085/api/experiments -H "x-teacher-code: researcher"

# 6. Point a local frontend at it (dev server or a Pages preview)
VITE_API_BASE_URL="http://localhost:8085/api" npm run dev:frontend

# 7. Tear down when done
limactl stop ptt-test
limactl delete ptt-test        # frees disk; next `start` rebuilds from scratch
```

`lima-inventory.sh` auto-generates `inventory.ini` from `limactl show-ssh` — no manual SSH wrangling.

## TLS (automated — certbot with auto-renewal)

By default the playbook serves plain HTTP so it works against a bare IP.
Once DNS points at the server, TLS is one flag — the playbook does the rest:

```bash
PTT_SERVER_NAME=api.plan-to-tutor.example.com \
PTT_CERTBOT_EMAIL=you@example.com \
ansible-playbook site.yml --ask-vault-pass -e enable_tls=true
```

(`server_name` / `certbot_email` can equally be set in group_vars or `-e`;
the `PTT_*` environment variables are just the no-edit path.)

What the flag does, in order:

1. Renders an HTTP-only nginx config with a port-80 ACME server block.
2. Installs certbot and obtains the certificate via a webroot HTTP-01
   challenge (idempotent — skipped once the cert exists).
3. Re-renders the config: the API port (`8085`) now serves **https** with
   the Let's Encrypt cert; port 80 stays up for renewals and 301-redirects
   everything else to https.
4. Enables `certbot.timer` (runs `certbot renew` twice daily) and installs
   a deploy hook that reloads nginx after each successful renewal —
   **renewal is fully automatic from here.**

Requirements: `server_name` must be a real DNS name pointing at the server,
and **port 80 must stay reachable from the internet** (issuance and every
renewal challenge use it).

After enabling TLS, rebuild the frontend with the https API base
(`VITE_API_BASE_URL=https://<server_name>:8085/api`) and keep
`cors_allowed_origins` pointing at the frontend's origin.

## Flower

Deliberately not exposed through nginx (it has no auth here). Tunnel in:

```bash
ssh -L 5555:127.0.0.1:5555 <server>   # then open http://localhost:5555
```

## Notes

- Ports: MySQL listens on the standard 3306 (local + prod). The backend keeps
  8000 but binds 127.0.0.1 — only nginx (`api_public_port`, default 8085) is
  public.
- WeasyPrint's native libraries (pango/cairo/gdk-pixbuf/harfbuzz/fontconfig)
  are installed by the `common` role — rater worksheet and audit-pack PDF
  downloads fail without them.
- TeX (`latex` with TikZ, the `standalone` class, `dvisvgm`) is installed by the
  `common` role. Each TikZ drawing in stored content is drawn once into SVG, kept in the
  `figures` table, and served from `/figures/<id>.svg`; the seed chain's `seed_figures`
  step draws what is already stored. Without TeX a figure shows its caption.
- The worker runs `--pool=prefork --concurrency=4` (see `ptt-worker.service.j2`):
  prefork enforces `task_time_limit` (a hung generation is SIGKILLed → redelivered →
  poison-bounded) and runs 4 tasks at once. Local dev (`apps/backend/package.json`)
  stays `--pool=solo` because prefork SIGSEGVs on macOS. The execution lock +
  claim/finalize + poison-bound are concurrency-safe, so >1 child is sound;
  `CELERY_WORKER_TERMINATE_ON_REVOKE=true` (set in `backend.env.j2`) lets a cancel
  terminate just the running child. Raising `--concurrency` costs ~linear RAM (each
  child loads the full litellm/dspy stack), so mind the shared VPS.
