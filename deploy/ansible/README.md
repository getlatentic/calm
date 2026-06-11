# Plan-to-Tutor — Ubuntu deployment (Ansible)

Provisions a single Ubuntu server (22.04 or 24.04) with the full stack:

| Component  | What                                                  | Listens on            |
| ---------- | ----------------------------------------------------- | --------------------- |
| PostgreSQL | 16 (PGDG repo, matches dev's `postgres:16`)           | localhost:5432        |
| Redis      | 7 (Celery broker + result backend)                    | localhost:6379        |
| Backend    | FastAPI via uvicorn (`ptt-api.service`)               | localhost:8000        |
| Worker     | Celery `-Q compiler,artefacts` (`ptt-worker`)         | —                     |
| Flower     | Celery monitoring (`ptt-flower`), **not proxied**     | localhost:5555        |
| Frontend   | Vite SPA — static files in `web_root`, **no Node**    | served by nginx       |
| nginx      | The only public listener; static SPA + `/api/` proxy  | 0.0.0.0:80 (then 443) |

The frontend is **built on the control machine** (`npm run build:frontend`
with `VITE_API_BASE_URL` baked in) and rsynced to `/var/www/plan-to-tutor` —
the server needs no Node runtime at all. nginx serves it with an
`index.html` SPA fallback so react-router deep links work, and proxies
`https://<server_name>/api/…` to the backend with the `/api` prefix stripped.
One origin means the backend's hardcoded CORS allowlist (`app/main.py`,
localhost:3000 only) never comes into play in production.

## One-time setup (control machine)

Needs: ansible, Node 20+ and npm (you already have both for development).

```bash
cd deploy/ansible
ansible-galaxy collection install -r requirements.yml
cp inventory.example.ini inventory.ini   # fill in host + ssh user
```

## Local testing with Lima

[Lima](https://lima-vm.io/) creates a real Ubuntu VM on macOS using QEMU/Virtualization.framework — no Docker needed.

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
  -e "public_base_url=http://127.0.0.1" \
  -e "db_password=testpass" \
  -e "openrouter_api_key=test" \
  -e "dspy_model=openrouter/openai/gpt-4o-mini"

# 5. Open the app — port 80 is forwarded to localhost:8080
open http://localhost:8080

# 6. Tear down when done
limactl stop ptt-test
limactl delete ptt-test        # frees disk; next `start` rebuilds from scratch
```

`lima-inventory.sh` auto-generates `inventory.ini` from `limactl show-ssh` — no manual SSH wrangling.

Secrets: don't leave real values in `group_vars/all.yml`. Override them in a
vaulted file:

```bash
ansible-vault create group_vars/vault.yml
# db_password: "..."
# openrouter_api_key: "..."
# dspy_model: "..."          # copy from apps/backend/.env
```

Also set `server_name` (domain or bare IP) and review `deploy_method` for the
**backend** code:

- `local_sync` (default) — rsyncs **this checkout** to the server. Works
  before anything is pushed to origin.
- `git` — clones `repo_url`/`repo_branch` on the server; needs the branch
  pushed and a deploy key/token for the private repo.

## Deploy

```bash
ansible-playbook site.yml --ask-vault-pass
```

First run on a fresh server: include the seed chain (casbin policies → JSS1
curriculum → textbook records → AO linkage → performance objectives → the
seven minimal personas):

```bash
ansible-playbook site.yml --ask-vault-pass -e run_seeds=true
```

Subsequent deploys re-run backend sync, `uv sync`, `alembic upgrade head`,
rebuild + reship the SPA, and restart only what changed.

## TLS

The playbook serves plain HTTP so it works against a bare IP. Once DNS points
at the server:

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d <server_name>
```

then set `public_base_url: "https://<server_name>"` and re-run the playbook —
`VITE_API_BASE_URL` is baked at build time, so the SPA must rebuild after the
scheme change (the playbook does this automatically).

## Flower

Deliberately not exposed through nginx (it has no auth here). Tunnel in:

```bash
ssh -L 5555:127.0.0.1:5555 <server>   # then open http://localhost:5555
```

## Notes

- Ports: dev maps Postgres to 5433 via Docker; the native prod install uses
  the standard 5432. The backend keeps 8000 but binds 127.0.0.1 — only nginx
  is public.
- WeasyPrint's native libraries (pango/cairo/gdk-pixbuf/harfbuzz/fontconfig)
  are installed by the `common` role — rater worksheet and audit-pack PDF
  downloads fail without them.
- The worker runs `--pool=solo` exactly as `apps/backend/package.json` does;
  scale by running more worker units, not by switching pools untested.
- Hashed `/assets/*` bundles are served immutable for a year; `index.html`
  is `no-cache`, so a deploy takes effect on the next page load.
