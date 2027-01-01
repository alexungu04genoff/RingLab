# Production deployment

Production runs on a Contabo VPS with Ubuntu 24.04 (amd64), 4 vCPUs and 8 GB
RAM. The proxied Cloudflare record for `ringlabgarage.com` uses Full (strict).
Cloudflare redirects only `www.ringlabgarage.com` to the HTTPS apex with a
308 response, preserving the path and query string. The development tunnel
stays on `dev.ringlabgarage.com`.

At the Contabo cutover, Caddy obtained a Let's Encrypt certificate and the
[protected deployment workflow](https://github.com/alexungu04genoff/RingLab/actions/runs/53164279998)
deployed `85b769b`. The separately approved gadget artwork and acquisition
import updated 117 entries. A follow-up plan reported zero writes. Verify
the current host and release before making changes.

## Images and CI

After a push to main, the existing backend and frontend CI jobs must both pass.
The publish-images job builds linux/amd64 images on GitHub runners and publishes
`ghcr.io/alexungu04genoff/ringlab-backend:FULL_COMMIT_SHA` and
`ghcr.io/alexungu04genoff/ringlab-frontend:FULL_COMMIT_SHA`. No VPS compilation or
automatic SSH deployment is configured. The separate manual workflow below is the
only GitHub deployment entry point. A failed second image publication means
that revision is not ready: deploy only after the entire publish job succeeds.
Record both image digests for reproducible rollbacks; do not deploy `latest`.

Backend Dockerfile builds only main sources using Maven/Java 21, then copies the
Quarkus fast-jar directory into a Java 21 JRE image. Tests are skipped during image
packaging because CI has already run them. It runs as UID/GID 10001 with the prod
profile and a heap ceiling of 65% of its 1536 MiB container limit. Runtime secrets
are never build arguments. The allowlist Docker context excludes test keys and
local build output. Base tags receive updates on rebuild; record final digests.

Frontend Dockerfile uses Node 22, `npm ci`, and `npm run build`, then copies only
dist plus Caddyfile into Caddy. Set the GitHub **repository variable**
`GOOGLE_CLIENT_ID` to the existing OAuth client ID before publishing. It is public
browser configuration, not a client secret. The same value goes into the VPS
`GOOGLE_CLIENT_ID`; CI passes it as `VITE_GOOGLE_CLIENT_ID` at build time. Changing
it requires rebuilding the frontend. Never supply an OAuth client secret.

For an authorized local image build (not required on the VPS):

```sh
docker build -f backend/Dockerfile -t ringlab-backend:review .
docker build --build-arg VITE_GOOGLE_CLIENT_ID=YOUR_EXISTING_PUBLIC_CLIENT_ID -t ringlab-frontend:review frontend
```

## Network and request routing

Cloudflare -> VPS TCP 80/443 -> Caddy -> backend:8080 -> postgres:5432.
Only Caddy publishes host ports. Caddy serves `/srv`, falls back to index.html for
SPA routes, and forwards `/api` and `/api/*` unchanged. Missing `/assets/*` files
return 404. No Vite server runs in production. Caddy persists certificates in
`ringlab-production_caddy_data`. HTTP/3 is disabled; no UDP port is required.

Backend and Caddy share the private Docker bridge `proxy`. Only Caddy has the fixed
address 172.30.50.2; backend is pinned to 172.30.50.3 so Docker cannot assign it
Caddy's address during startup. PostgreSQL and backend share a separate internal `database`
network; Caddy cannot connect directly to PostgreSQL. Backend has outbound access
through the proxy bridge for Google, Brevo, and Steam. Check for subnet conflicts
before deploying; if changed, update both the fixed Caddy IP and TRUSTED_PROXY_ADDRESS.
Never join untrusted containers to these networks or expose Docker's control socket.
Docker published ports bypass some UFW rules: publishing only 80/443 is deliberate.

Rate limiting keeps the existing loopback trust for local tunnels. Production adds
one exact trusted peer via `TRUSTED_PROXY_ADDRESS`, guarded by
`TRUST_CLOUDFLARE_CLIENT_IP=true`. It does not trust the whole Docker subnet, DNS
hostnames, or CIDR strings. Invalid peer/header values fail closed to the peer IP.
Quarkus proxy-address rewriting is explicitly disabled so its immediate peer check
uses the socket peer. Caddy accepts CF-Connecting-IP only from Cloudflare's published
IPv4/IPv6 ranges and **overwrites** that upstream header with its parsed client IP.
A direct origin caller's forged header is therefore replaced with the actual peer.
An arbitrary backend peer's forged header is ignored. Host/Docker administrators and
Caddy itself are trusted; a compromised proxy is outside this boundary.

Sources: [Caddy trusted proxies](https://caddyserver.com/docs/caddyfile/options#trusted-proxies),
[proxy header replacement](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers),
[Cloudflare ranges](https://www.cloudflare.com/ips/). Review the bundled ranges
before deployment and when Cloudflare changes them. Keep Cloudflare Pseudo IPv4
overwrite mode off and avoid Workers that alter visitor-IP headers on this route.
Direct origin traffic still bypasses Cloudflare edge protections; a later origin
firewall restriction must account for certificate validation and SSH access.

## Manual GitHub deployment

Local `git commit` has no deployment/network effect from this configuration (no
Git hooks are added). A push runs CI. Successful main CI may publish SHA-tagged
images, but neither CI nor image publication invokes production deployment.
`deploy-production.yml` has **only workflow_dispatch**, with no push, workflow_run,
schedule, or reusable-workflow trigger. It accepts dispatches from main only.

The original local checks covered shell syntax, mocked success, image-pull
failure and origin-health failure. They also checked strict SSH verification
and non-cancelling concurrency. Verify each release against its own CI run.

To deploy a verified revision, follow these steps.

1. Open GitHub -> Actions -> **Deploy production manually** -> **Run workflow**.
2. Select branch **main** for the workflow code.
3. Enter the full lowercase 40-character commit SHA in **revision**. This may be an
   older SHA; the branch selector does not choose the application revision.
4. Click Run workflow and complete any production-environment approval.

The workflow checks for a successful main push run of ci.yml for that exact SHA,
then requires both GHCR images. Missing images or denied package access fail before
SSH. SHA tags identify the revision, but registry tags can technically be moved:
the workflow resolves them to content digests and deploys `image@sha256:...`, never
main/latest. Keep old images and successful CI run records available for rollback;
do not delete or deliberately republish old release tags.

Create GitHub Environment **production** manually. Restrict deployment branches to
main and optionally enable required reviewers/prevent self-review where supported
by your GitHub plan. Workflow dispatch is required even without approval rules.
See [GitHub workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
for manual triggers and environment configuration.

Create these **production environment secrets** manually:

| Secret | Value |
| --- | --- |
| PRODUCTION_HOST | Current VPS address from the Contabo panel, reachable on SSH port 22 |
| PRODUCTION_SSH_USER | deploy, or a dedicated deployment user |
| PRODUCTION_SSH_PRIVATE_KEY | Dedicated Actions SSH key; add its public key to that user's authorized_keys on the VPS |
| PRODUCTION_SSH_KNOWN_HOSTS | Verified OpenSSH known_hosts line for the exact host above; obtain/verify the host key through a trusted channel |

The workflow does not run unverified ssh-keyscan or disable host-key verification.
No secrets or environment settings are created by this repository change. The SSH
user must be able to use noninteractive `sudo -n bash` to run the deployment script;
this is privileged server access, so protect the key and production environment.
The job writes the key only to the ephemeral runner and removes it afterward.

No extra GHCR **GitHub secret** is needed: the job's short-lived GITHUB_TOKEN has
packages:read. Give this repository Actions read access to both GHCR packages if
they do not inherit it. For **private** packages, the VPS additionally needs a
read:packages credential entered once directly via `sudo docker login ghcr.io`;
public images need no VPS registry credential. The workflow does not transmit
GITHUB_TOKEN to the VPS. DB passwords, SMTP credentials, JWT keys and other runtime
settings remain solely in /opt/ringlab/production.env and secrets/jwt.

Prerequisites: initial server/Compose/secrets setup is already complete, PostgreSQL
is healthy, both images can be pulled, and origin HTTPS already works. This manual
release workflow does not provision a server, install Compose, upload a Compose
file, set up certificates or move DNS. The reviewed Compose file stays on the VPS;
future infrastructure changes require a separate reviewed update there.

The workflow streams scripts/deploy-production.sh over verified SSH. The script
locks deployments, validates configuration, pulls **both** selected digests before
changing containers, then updates only backend/Caddy without recreating PostgreSQL.
It leaves production.env/JWT files intact and writes image references to
deployment.env, retaining previous-deployment.env. It checks HTTPS homepage/API
directly on 127.0.0.1 with the production hostname, bypassing Cloudflare/the tunnel.
Success records last-successful-deployment.env and the commit/digests in the Actions
summary. These are smoke checks, not full functional acceptance tests.

If an update/check fails after containers change, the workflow fails visibly;
production may be running the requested revision. Inspect the VPS before deciding
on rollback. No automatic rollback is attempted because migrations may have run.

Rollback: run the **same manual workflow** with a previous known-good SHA. It pulls
existing images, never builds source on the VPS. Confirm schema compatibility and
take a backup first; Flyway does not downgrade schema. Use recorded previous digest
references for manual recovery if tags or CI records were removed. For later
server-side Compose maintenance after a workflow deployment, include the release
file so the old image values in production.env cannot select an outdated release:

```sh
sudo docker compose --env-file production.env --env-file deployment.env -f compose.production.yaml ps
# An explicit later maintenance/recovery action, not a command run by this task:
sudo docker compose --env-file production.env --env-file deployment.env -f compose.production.yaml up -d --no-deps backend caddy
```

## Runtime configuration, keys and data

Copy production.env.example to production.env on the VPS. No real production
values belong in GitHub secrets or the repository. Compose requires DB_USER,
DB_PASSWORD, GOOGLE_CLIENT_ID and the two image references. Supply all SMTP_* values
before testing registration. The backend env file uses Compose's raw format
(Compose >= 2.30), so SMTP credentials need no quotes or escaping. Do not add inline
comments to values. Use an alphanumeric DB user and a random hex password because
the DB values also pass through Compose interpolation. Never reuse local credentials.

Compose fixes DB_URL to the dedicated database and JWT_PUBLIC_KEY/JWT_PRIVATE_KEY
to read-only file locations. It also fixes PUBLIC_BASE_URL and FRONTEND_ORIGIN to
https://ringlabgarage.com and MAIL_FROM to noreply@ringlabgarage.com. Rate limits
retain application.properties defaults; optional RATE_LIMIT_* values can go in
production.env. No signing key or fallback production secret is in an image.

Use Brevo at `smtp-relay.brevo.com` on port 587 with `SMTP_TLS=false` and
`QUARKUS_MAILER_START_TLS=REQUIRED`. This requires STARTTLS with certificate
validation. Enter the SMTP login and an active SMTP key directly in the
protected server file. If Brevo limits access by IP, verify the current
outbound address before updating its allowlist and retire obsolete entries.
Preserve the sender and SPF/DKIM/DMARC records. Keep mail mocking disabled.

PostgreSQL 17 initializes `ringlab_production` once in
`ringlab-production_postgres_data`, mounted at `/var/lib/postgresql/data` in its
container. On the standard Docker installation the host path is
`/var/lib/docker/volumes/ringlab-production_postgres_data/_data`; confirm with
`docker volume inspect`. Changing environment credentials does not rotate an
already initialized database password. Flyway runs at normal backend startup;
Hibernate validates. Do not manually seed, reset, edit schema, or use `down -v`.
The app uses the dedicated Postgres bootstrap role for this small deployment;
that role is a superuser inside this isolated database instance.

## First installation on a new VPS

Use an administrator session for first installation and interactive maintenance.
The deployment keys use noninteractive `sudo -n bash -s` over verified SSH.
Treat both as administrator credentials. Keep the server free of source checkouts.

```sh
sudo install -d -o deploy -g deploy -m 700 /opt/ringlab
```

Transfer the reviewed `compose.production.yaml` and `production.env.example`
from the chosen revision to `/opt/ringlab`. Protect the environment file
and signing keys from other users.

```sh
cd /opt/ringlab
umask 077
# First installation only; do not overwrite an existing environment or key pair.
test ! -e production.env && cp production.env.example production.env
chmod 600 production.env
nano production.env
# Generate the DB password directly into the editor/file, never into chat.
# One possible local terminal generator: openssl rand -hex 32
sudo install -d -o 10001 -g 10001 -m 700 secrets/jwt
sudo test ! -e secrets/jwt/private.pem && sudo test ! -e secrets/jwt/public.pem && \
  sudo sh -c 'umask 077; openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out secrets/jwt/private.pem && openssl pkey -in secrets/jwt/private.pem -pubout -out secrets/jwt/public.pem && chown 10001:10001 secrets/jwt/*.pem'
```

### Loopback preview

For private packages, run `sudo docker login ghcr.io` interactively.
After a successful main push CI run, resolve both image digests for the same
full commit SHA. On the VPS, write only the two digest references to
`/opt/ringlab/preview-images.env`, replacing the placeholders below.

```dotenv
BACKEND_IMAGE=ghcr.io/alexungu04genoff/ringlab-backend@sha256:<backend-digest>
FRONTEND_IMAGE=ghcr.io/alexungu04genoff/ringlab-frontend@sha256:<frontend-digest>
```

Create `/opt/ringlab/preview.yaml` for the first boot. The `!override` tag
replaces the public port mappings, keeping HTTP on the VPS loopback interface.

```yaml
services:
  caddy:
    ports: !override
      - "127.0.0.1:8081:80"
    environment:
      CADDY_SITE: http://ringlabgarage.com
```

From `/opt/ringlab` in Bash, start the services and verify the published ports,
PostgreSQL health and Flyway startup. Review logs privately.

```bash
origin=(sudo docker compose --env-file production.env --env-file preview-images.env -f compose.production.yaml)
preview=("${origin[@]}" -f preview.yaml)
"${preview[@]}" config --quiet
"${preview[@]}" pull postgres backend caddy
"${preview[@]}" up -d
"${preview[@]}" ps
```

Once the API is ready, check the page and public JSON responses. Never send
credentials over the HTTP preview.

```bash
for route in / /api/racers /api/builds /api/community/top-builds; do
  curl -fsS -H 'Host: ringlabgarage.com' "http://127.0.0.1:8081$route" -o /dev/null -w "$route %{http_code}\n"
done
```

### DNS cutover and protected deployment

At the approved cutover, record the existing DNS configuration and verify the
new address in Contabo. Point the proxied apex record at the new VPS. Check
for stale A and AAAA records. Preserve the development tunnel and mail records.
Never point DNS back at a released address.

In the same shell, recreate Caddy from the base file with the verified images.
Keep Cloudflare on Full (strict) and allow ACME HTTP validation through the proxy.

```bash
"${origin[@]}" up -d --no-deps --force-recreate caddy
```

Allow time for certificate issuance, then check for HTTP 200 on each route.

```bash
for route in / /api/racers; do
  curl -fsS --resolve ringlabgarage.com:443:127.0.0.1 "https://ringlabgarage.com$route" -o /dev/null -w "origin $route %{http_code}\n"
  curl -fsS "https://ringlabgarage.com$route" -o /dev/null -w "public $route %{http_code}\n"
done
```

Confirm the production environment uses the new address and verified SSH
host key. Dispatch [Deploy production manually](#manual-github-deployment)
for the same commit from main. Compare the workflow summary and
`last-successful-deployment.env` against the approved commit and both image
digests. Use `deployment.env` for subsequent maintenance.

## Release, rollback and remaining checks

### Historical preparation checks (2026-09-14)

These results describe the original local preparation only. They predate
the Contabo deployment.

- `mvn -f backend/pom.xml -Dtest=RateLimitTest test`: 11 passed, no failures/errors.
- Compose validation against the example file passed. The in-memory replacement
  below selects the template for env_file without creating any real secret file:

  ```powershell
  $reviewCompose = (Get-Content compose.production.yaml -Raw).Replace('./production.env', './production.env.example')
  $reviewCompose | docker compose --project-directory E:\RingLab --env-file production.env.example -f - config --quiet
  ```

- `git diff --check`: passed (Git reports Windows LF/CRLF conversion warnings).
- `docker build -t ringlab-backend:review backend` and
  `docker build --build-arg VITE_GOOGLE_CLIENT_ID=deployment-check.apps.googleusercontent.com -t ringlab-frontend:review frontend`:
  both blocked during base-image download with `tls: bad record MAC`, before
  application compilation. No retry or larger test suite was used as a workaround.
- No Caddy runtime test, full frontend build, full backend suite, live stack test,
  or production test was completed in this task. Earlier revision verification
  remains separate from this change. No local services were restarted.

For an optional local Caddy check after building the frontend image, run

```sh
docker run --rm --network none ringlab-frontend:review caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
```

### Release and rollback

Before each later release, take a database backup and record the current commit
and both image digests. Use the protected workflow for the verified revision.
Allow for brief downtime on this single VPS. Verify PostgreSQL health and
backend readiness through the API.

For rollback, check schema compatibility before dispatching the protected
workflow with a previous known-good commit. Flyway does not downgrade schemas.
Incompatible migrations may require restoring a pre-release backup with
downtime and possible loss of newer writes. Never automatically roll back
just the database or run `down -v`.

To create a consistent logical backup, protect the output and copy it encrypted off the VPS.

```sh
umask 077
sudo docker compose --env-file production.env --env-file deployment.env -f compose.production.yaml exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "ringlab-$(date +%Y%m%d-%H%M%S).dump"
```

The pre-launch PostgreSQL dump restored successfully in an isolated PostgreSQL 17
container with all 38 migrations and 53 racers. This check covered the local
dump only. Contabo Auto Backup was ordered with the VPS and a provider restore
is still untested. Keep encrypted off-server copies of the daily database
backups, JWT keys and `production.env`.

### Functional checks

Verify the Google OAuth origin `https://ringlabgarage.com`, the catalog,
registration, delivered verification links, local login, Google login, builds,
voting, comments and Steam news fallback. Test per-client rate limits and proxy
header handling in isolation. The workflow smoke tests cover only the origin
homepage and racers API.

## Explicit game-data import

The backend image now includes `/app/game-data` from its exact Git revision.
Build it from the repository root using
`docker build -f backend/Dockerfile -t ringlab-backend:review .`.
The root `.dockerignore` restricts the build context to backend production source,
its POM and canonical CSVs; local environments, keys, test output and frontend
dependencies are excluded. CI uses this same context. No deployment hook imports
CSV data.

On the first rollout of this feature, install the reviewed updated
`compose.production.yaml` in `/opt/ringlab` using the existing server-file update
procedure. The image deployment script does not replace that Compose file.
The new `game-data` service is an explicitly invoked tools-profile command, using
the same immutable `BACKEND_IMAGE` from `deployment.env` and the same private
PostgreSQL network/credentials. It has no HTTP listener, host ports, JWT keys,
SMTP configuration or restart policy. Ordinary `up` does not start it.

The maintenance sequence is: edit/review CSV locally, validate, commit/push when
authorized, deploy the exact verified revision, then SSH into the server and run:

```bash
cd /opt/ringlab
compose=(sudo docker compose --env-file production.env --env-file deployment.env -f compose.production.yaml)
"${compose[@]}" run --rm --no-deps game-data validate /app/game-data
"${compose[@]}" run --rm --no-deps game-data plan /app/game-data
```

Inspect the version list, every change, unsafe changes and write totals. Require
`READY TO APPLY`. Copy the exact approval token into the explicit command:

```bash
"${compose[@]}" run --rm --no-deps game-data apply /app/game-data --approve TOKEN_FROM_REVIEWED_PLAN
```

The token binds the files, current catalog/stat contents and importer policy.
Changed state requires another reviewed PLAN. APPLY validates and compares again
under one importer lock and commits once; failures roll back. The command never
boots the application or runs migrations. Do not run concurrent manual catalog SQL.
Pushing, pulling an image, deploying and restarting alone make no CSV changes to
PostgreSQL. Historical Flyway seeds still run normally when initializing a fresh
application database; historical migrations remain unchanged.

After applying, check the homepage and the affected catalog/stats/build pages:

```bash
curl --fail --silent --show-error --output /dev/null https://ringlabgarage.com/
curl --fail --silent --show-error --output /dev/null https://ringlabgarage.com/api/racers
curl --fail --silent --show-error --output /dev/null https://ringlabgarage.com/api/game-versions
"${compose[@]}" run --rm --no-deps game-data plan /app/game-data
```

The final PLAN should show zero inserts/updates. No public database access is
required. A successful content import is not reversed by deploying an older image;
older CSVs would omit newly imported identities/versions and APPLY will reject
them. Use a reviewed forward change, not deletion/reload. If a connection is lost
during COMMIT, run PLAN to determine the resulting state before retrying.

See [the dataset guide](../game-data/README.md) for Excel formatting, exact local
commands, rejected historical/mechanical changes and the deferred gadget-rule work.
