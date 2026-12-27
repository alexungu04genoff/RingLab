# RingLab

A small community build-sharing platform for a bachelor's thesis, using **Sonic Racing: CrossWorlds** as its concrete domain. Share a racer, compatible machine parts (FRONT + REAR for BOOST, FRONT + REAR + TIRE for other racing types), and an ordered gadget combination; explore builds, vote, and comment.

Persist complete builds as **Private** (owner access only through RingLab) or **Public**
(eligible for community discovery and engagement). My Builds includes both; Saved
Builds bookmarks public setups. See [publication, API contracts and privacy acceptance](docs/build-visibility.md).

## Stack and structure

The [Romanian architecture guide](docs/architecture/README.md) connects React screens to Java use cases and PostgreSQL. [Open the navigable PDF](output/pdf/RingLab-arhitectura.pdf), [edit the draw.io source](docs/architecture/RingLab.drawio) or [view the overview](docs/architecture/RingLab.svg).

Catalog, versioned base stats and reviewed gadget rule facts live in [game-data/](game-data/README.md).
Its explicit `validate`, `plan`, and `apply` commands maintain PostgreSQL;
normal requests and restarts do not load or import CSV files.

- Backend: Java 21, Maven, Quarkus 3.27.2, REST/Jackson, Hibernate ORM/Panache, PostgreSQL, Flyway, MapStruct, Bean Validation, SmallRye JWT, bcrypt, JUnit 5.
- Content filtering: ModernMT `com.modernmt.text:profanity-filter:1.0.1` (Apache License 2.0), used locally through RingLab's `ProfanityPolicy`; no moderation network service or repository-owned word list is used.
- Frontend: React 19, TypeScript, Vite, React Router, plain CSS, Vitest.
- Local infrastructure: PostgreSQL 17 in Docker Compose. Applications run directly on your computer.

```text
backend/src/main/java/dev/ringlab/
  domain/{auth,build,collection,comment,gamedata,news,vote}/
               framework-independent domain records
  application/{auth,build,collection,comment,community,gamedata,news,validation,vote}/
               application services
  port/in/                         # capabilities provided by RingLab
  port/out/                        # capabilities required from infrastructure
               repository, mail-sender and external-identity verifier contracts
  adapter/in/catalog/              # explicit CSV import command and reader
  adapter/in/rest/{auth,build,collection,comment,community,gamedata,news,ratelimit,vote}/
               REST entry points, current JWT identity and HTTP rate limiting
               feature-local request/ and response/ DTO packages
  adapter/out/db/{auth,build,comment,gamedata,vote}/
               DbEntity, DbMapper and DbAdapter persistence types
  adapter/out/steam/
  adapter/out/{google,mail}/
  GameDataImportMain.java           # standalone import composition root
  application/AppException.java
backend/src/main/resources/db/migration/
frontend/src/
  app/                             # application shell and router
  pages/                           # route-level screens
  features/                        # build, collection, recommendation and other feature UI
    auth/auth.tsx                  # session context and protected routes
    builds/buildForm.ts            # build form conversions and errors
    builds/editor/                 # editor sections and catalog loading
  shared/
    api/api.ts                     # HTTP, bearer token and error handling
    hooks/useLoad.ts               # abortable loading
    ui/                            # shared presentation components
    types.ts                       # explicit API-aligned types
  styles/index.css                 # ordered CSS imports
  main.tsx                         # React entry point
docs/architecture.md
```

This is one modular monolith, one database, and a separate browser client. See [architecture](docs/architecture.md) and the [initial implementation plan](docs/implementation-plan.md).

## Prerequisites

Install Java **21**, Maven **3.9+**, Node.js **22.12+** (with npm), and Docker with Compose. Confirm with `java -version`, `mvn -version`, `node --version`, and `docker compose version`.

## Start locally

On Windows, the recommended one-command startup from the repository root is:

```powershell
.\Start-RingLab.ps1
```

The launcher checks the local Docker Desktop context, starts only the PostgreSQL service from
`compose.yaml`, preserves or safely creates the local JWT key pair, and starts Quarkus and Vite in
separate visible terminals when they are not already healthy. It verifies the backend, frontend,
and Vite API proxy before reporting readiness. The Cloudflare Tunnel is optional: local readiness
does not depend on it, and the launcher falls back to opening localhost when public dev is
unavailable.

The equivalent manual startup begins from the repository root:

```sh
docker compose up -d
```

PostgreSQL listens only on localhost:5432. The local database, username, and password are `ringlab`. These are development credentials. A named volume preserves builds and accounts across restarts. `docker compose down` stops the database without deleting that volume.

In one terminal:

```sh
cd backend
java scripts/GenerateJwtKeys.java .keys
mvn quarkus:dev
```

Generate the development key pair once. It is stored in the ignored `backend/.keys/` directory;
Quarkus uses it to sign local JWTs. Restarting development does not invalidate sessions while the
same local keys remain in place.

In a second terminal:

```sh
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173**. Vite forwards `/api` to the backend at localhost:8080. Swagger UI is available in development at **http://localhost:8080/q/swagger-ui**; the OpenAPI document is at `/q/openapi`.

To keep local development running after Windows logon and wake-from-sleep, register the included
per-user scheduled task once:

```powershell
.\Register-RingLab-AutoStart.ps1
```

The task runs the normal launcher in hidden, idempotent mode, does not open a browser, and writes
backend/frontend logs under `%LOCALAPPDATA%\RingLab\logs`. It reuses healthy services instead of
starting duplicates. Remove it later with `.\Register-RingLab-AutoStart.ps1 -Unregister`.

For `https://dev.ringlabgarage.com`, reuse the existing Cloudflare Tunnel route to
`http://127.0.0.1:5173`. Vite explicitly allows this hostname and requires port 5173
instead of silently choosing another port. Its `/api` proxy targets local Quarkus
at `127.0.0.1:8080`. Keep the development database and ignored JWT keys local.
In the ignored `backend/.env`, set `PUBLIC_BASE_URL=https://dev.ringlabgarage.com`
and include `https://dev.ringlabgarage.com` in `FRONTEND_ORIGIN` alongside the
localhost origins. If Google login is enabled, add this HTTPS origin to the
existing Google OAuth client's authorized JavaScript origins as well.

If dev reports a DNS error, compare the configured resolver with
`Resolve-DnsName dev.ringlabgarage.com -Server 1.1.1.1`. A stale NXDOMAIN response
from the local resolver does not require recreating the tunnel. The dev hostname
requires the local frontend, backend, database, and tunnel to remain running.

The first start migrates through V35 and seeds 53 racers, 63 source machines, 177 machine parts, 117 gadgets, 44 maps, and four game versions. V6 and V7 establish the release-audited identities; V9 and V12 use user-approved Sonic Wiki artwork consistently for every released catalog machine; V10 fills Wiki-backed racer/machine types, the missing released machine inventory, and current descriptions and costs. V11 removes unreleased catalog entries and their associated Festival gadget. Later migrations remove unknown-cost gadgets and BOOST tire rows, expand the reviewed catalog, and initialize versioned stats and rule facts. See the [catalog source ledger](docs/game-data-sources.md), [Phase 5B corrections and limitations](docs/game-data-phase5b.md), and [game-data schema](docs/game-data-schema.md) for sources, known limits, and proposed normalization. There are deliberately **no automatically seeded users or community builds**. Local username/password registration sends a verification link and does not sign the new account in. Verify the address, then log in normally. Google Sign-In accounts use Google's already-verified email identity and are ready immediately.

### Email verification and SMTP

The public `/resend-verification` page is linked from login, registration, and failed verification links. It remains available after a refresh or delivery failure and displays a generic success message without signing the user in.

Local-account verification links contain a URL-safe 256-bit random secret. RingLab stores only its SHA-256 digest; it is single-use, expires after 24 hours, and a resend replaces the old token. Existing accounts are backfilled as verified by Flyway V15, so deployment does not lock them out. Resending always returns the same success message and is limited to 5 attempts per hour per client IP.

Set `PUBLIC_BASE_URL` to the public frontend origin and `MAIL_FROM` to the sender address. Configure SMTP with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_TLS`; do not commit credentials. Production also needs the sender domain/DNS configuration required by the chosen SMTP provider. If delivery fails after account creation, the account remains unverified and the user can use resend verification.

Development connection overrides: `DB_URL`, `DB_USER`, `DB_PASSWORD`. `FRONTEND_ORIGIN` defaults to `http://localhost:5173,http://127.0.0.1:5173,https://ringlabgarage.com`. Setting it replaces this comma-separated CORS allowlist; include every frontend origin you intend to allow.

## API rate limiting

Private bookmarks are available under **Saved Builds**, separately from My Builds
and comparison selection. See [Saved Builds API and verification](docs/saved-builds.md)
for the authenticated contract, migration and session-isolation behavior.

For isolated local verification, set `RINGLAB_API_TARGET=http://127.0.0.1:8082`
before starting Vite on a separate port. The default proxy remains port 8080 and
the route allowlist still blocks `/api/dev-fixtures`.

The Quarkus REST boundary applies an in-memory token bucket before API calls reach application
services. The initial full bucket allows a normal UI page to make a short burst. Defaults are:

- public reads: 120/minute per client IP
- `GET /api/builds`: 60/minute per client IP
- `GET /api/news`: 30/minute per client IP
- login and Google login: 10/minute per client IP, in separate buckets
- registration: 5/hour per client IP
- resend verification: 5/hour per client IP
- build creation: 10/minute per authenticated user
- comment creation: 10/minute per authenticated user
- vote changes/removal: 60/minute per authenticated user
- other authenticated mutations: 30/minute per authenticated user

An exhausted bucket returns HTTP 429 with `{"message":"Too many requests"}` and a whole-second
`Retry-After` header. Each policy can be adjusted without recompiling through the corresponding
`RATE_LIMIT_*` environment variable in `application.properties`; values use
`capacity/ISO-8601-duration`, for example `60/PT1M`. Idle buckets expire after two hours, and the
in-memory store is also capped at 10,000 identities. Those bounds are configurable through
`RATE_LIMIT_BUCKET_IDLE_TIMEOUT` and `RATE_LIMIT_MAX_BUCKETS`.

By default, the client identity is Quarkus's immediate socket peer; arbitrary `X-Forwarded-For`
values are never trusted. For the local Cloudflare Quick Tunnel path (`cloudflared` -> Vite on
`:5173` -> Quarkus on `:8080`), set `TRUST_CLOUDFLARE_CLIENT_IP=true`. RingLab then accepts the
single `CF-Connecting-IP` value only when Quarkus's immediate peer is loopback. Vite preserves that
incoming header while proxying `/api`. This assumes Quarkus remains local-only behind that Vite
process; a different proxy topology needs an explicit trusted-proxy design.

The buckets belong to one Quarkus process and reset on restart. Multiple application instances
would require shared state or edge rate limiting. Cloudflare/network filtering remains separate;
this feature limits ordinary application-level request flooding and is not volumetric DDoS
protection.

## Optional presentation dataset

With PostgreSQL and the Quarkus development server running, preview an explicitly local demo community from the repository root:

```powershell
.\backend\scripts\SeedDemoData.ps1 -Refresh
```

The default plan contains **100 demo members, about 20 build authors, and 60 builds**. Build count,
random seed, reference time, and the non-BOOST/BOOST ratio are configurable. For 60 builds,
the planner creates exactly 54 on the newest released patch and 6 on older released patches, plus
48 non-BOOST and 12 BOOST (Extreme Gear) setups. Other build counts round both 10% older-patch and the
configured `BoostMachineRatio` away from zero. Votes and comments are intentionally uneven and therefore
vary in total with the seed.

The intended racer mix is **60% main Sonic cast** (Sonic, Shadow, Tails, Knuckles, Amy), **30% other Sonic characters**, and **10% guests**. These are fictional editorial weights, not measured player popularity. Authors have small preferred machine pools and recurring gadget themes (rings, drifting, items, recovery, starts/finishes, and air tricks). Titles and descriptions use the actual resolved setup. Attention is uneven, including overlooked builds and mixed reactions. The `sonic-speed` fixture is explicitly featured: it uses Sonic and the newest patch, with 65 positive votes from distinct non-owner demo accounts in a fresh plan. This does not change application ranking rules or represent real player approval.

The pure planner in `backend/scripts/CommunityDemoPlan.ps1` consumes a canonically ordered catalog
snapshot. The live runner proves that the API is loopback, the healthy PostgreSQL service comes
from this repository's `compose.yaml` and is bound to loopback, and Flyway has applied every
checked-in migration. It then validates all IDs, machine racing types, required parts, patch IDs,
Gadget Plate layouts, text constraints, and remix ordering before any write. Timestamps remain
server-generated because the public API has no fixture-only timestamp override. Live validation
also checks the selected components against `/stats/catalog`; missing values cause a preflight
failure rather than being replaced with invented values. Historical catalog values retain the
repository's documented limitations.

All demo accounts use the local-only password `RingLabDemo!2026`:

- `ringlab_demo_amy` / `ringlab_demo_amy@example.test`
- `ringlab_demo_tails` / `ringlab_demo_tails@example.test`
- `ringlab_demo_shadow` / `ringlab_demo_shadow@example.test`
- `ringlab_demo_sonic` / `ringlab_demo_sonic@example.test`
- `ringlab_demo_knuckles` / `ringlab_demo_knuckles@example.test`
- additional authors: `ringlab_demo_rouge`, `ringlab_demo_cream`, `ringlab_demo_blaze`, `ringlab_demo_silver`, `ringlab_demo_vector`
- new authors: `ringlab_demo_blueblur`, `ringlab_demo_ultimatefan`, `ringlab_demo_rosegrid`, `ringlab_demo_metalhead`, `ringlab_demo_chaotix`, `ringlab_demo_eggman`, `ringlab_demo_bigfan`, `ringlab_demo_phantom`, `ringlab_demo_megafan`, `ringlab_demo_crossover`
- audience accounts: `ringlab_demo_member_01` through `ringlab_demo_member_80`

An ignored local state file, `backend/.ringlab-demo-state.json`, records stable fixture keys, entity
IDs, and the last generated fingerprint. Normal reruns are idempotent. Refresh updates only a
generator-managed build whose current managed fields still match that fingerprint; manual edits
become conflicts. Votes and comments already recorded by the fixture are not recreated after a
manual removal. Unrelated accounts, builds, votes, and comments are retained. Legacy records are
adopted only when one exact reserved owner/title match exists and the creation/update timestamps
indicate no edit through the application. This cannot detect direct SQL edits that preserve timestamps.
The apply step verifies account ownership and rechecks the previewed content. Edited, renamed, ambiguous, or
missing legacy records become conflicts. Legacy votes and comments are preserved during adoption.
Existing remix origins remain unchanged because the edit API treats them as immutable.

Apply stores an ignored community snapshot next to the state file before mutation. It journals
existing build updates before sending them, so an interrupted update can be reconciled on rerun.
Fingerprints use a fixed field order and remain stable between PowerShell processes. Keep the state
file with the local database. `-PromoteFeatured` explicitly permits adding missing fixture votes
to the Sonic entry during legacy refresh; it never flips an existing vote. Recorded votes removed
manually are not re-added. Without that switch, legacy engagement remains untouched.

Account creation connects directly to Quarkus's loopback-only `/api/dev-fixtures/demo-accounts`
resource, normally on port 8080. Vite development and preview proxies allow only public API
routes and return 404 for fixture paths, including encoded/traversal variants. This prevents
the public development tunnel from inheriting the proxy's loopback access. Do not add a
different public proxy that forwards fixture routes. That resource
is absent from production builds, accepts only reserved `ringlab_demo_*@example.test` identities,
creates already-verified fixture accounts without sending email, and refuses conflicting email or
password ownership. Normal registration, verification, login, and rate limiting are unchanged.

Preview and narrow verification from the repository root:

```powershell
# Capture the current live catalog without community writes.
.\backend\scripts\SeedDemoData.ps1 -ExportCatalogSnapshot .\backend\demo-catalog.local.json

# Offline, deterministic preview from that explicit snapshot. The file is a local snapshot,
# not a claim that the catalog is still live/current.
$plan = .\backend\scripts\SeedDemoData.ps1 -Preview `
  -CatalogSnapshotPath .\backend\demo-catalog.local.json `
  -BuildCount 60 -RandomSeed 20260920

# Prove the local target and validate the live catalog and complete plan; zero writes.
.\backend\scripts\SeedDemoData.ps1 -ValidateOnly

# Preview a fresh seed, then apply it explicitly.
.\backend\scripts\SeedDemoData.ps1
.\backend\scripts\SeedDemoData.ps1 -Apply

# Preview an existing managed dataset, then explicitly apply safe refreshes.
.\backend\scripts\SeedDemoData.ps1 -Refresh
.\backend\scripts\SeedDemoData.ps1 -Refresh -Apply

# Also add the featured Sonic fixture's missing demo votes, without replacing existing votes.
.\backend\scripts\SeedDemoData.ps1 -Refresh -PromoteFeatured -Apply

# Pure PowerShell planner tests and the isolated-database bootstrap integration check.
.\backend\scripts\SeedDemoData.Tests.ps1
cd backend
mvn "-Dtest=DemoAccountBootstrapIntegrationTest" test
```

## Migrations and persistence

`GET /api/game-versions` lists the persistent patch catalog newest first. Build create/edit requests
require a known `gameVersionId` UUID; legacy responses may still contain `gameVersion: null`.
Explore's Patch filter sends `gameVersionId` and filters in PostgreSQL before pagination.
The current version catalog contains 1.4.1 (2026-06-23), 1.3.1 (2026-03-18), 1.2.2
(2025-12-18), and 1.2.0 (2025-12-03). V5 introduced these identities; V35 corrects
the 1.2.2 date to the official notice date.
Legacy builds can remain versionless until edited; the optional demo seeder assigns a repeatable mix to demo builds.
For a fresh demo plan, 90% use the newest patch and 10% are distributed randomly across the older
patches. The four known versions have independent stat snapshots. The older 1.2/1.3
snapshots remain repository legacy placeholders, not independently verified historical
measurements. Only 1.4.1 includes Amigo's community-supported stat vector (53 racer
rows versus 52 in each older snapshot). All four snapshots retain 174 part-stat rows;
Locomotive de Amigo's three part identities have no supported stat rows, and unknown
stats are never treated as zero. New patches receive independent CSV snapshots through
the explicit game-data importer; ordinary imports reject changes to published stat rows.

Flyway is authoritative. `V1__initial_schema.sql` creates the initial tables and constraints; `V2__game_data.sql` inserts the supplied names and racing types with stable UUIDs; `V4__composable_machine_parts.sql` adds machine parts and migrates old single-machine builds to three matching source-machine parts. V25 adds the transitional Standard/Board machine family and makes the tire reference nullable for Board builds. V26 classifies the verified Extreme Gear catalog and removes the obsolete generated tire rows for those Boards. V27 removes the family column; current composition uses `RacingType`, with no tire for BOOST. Hibernate validates the migrated schema; it never creates or drops it.

Add a new numbered migration when changing schema. Future catalog/stat content is
maintained through [the explicit game-data importer](game-data/README.md). Historical
seed migrations remain unchanged and still initialize fresh databases. Do not edit
applied migrations. Users and builds persist in PostgreSQL, independently of frontend
refreshes or application restarts.

## Authentication

### Google sign-in setup

Local username/password authentication remains available. The optional official
Google Identity Services button exchanges a Google ID token at `POST /api/auth/google`
for the same RingLab JWT/session returned by local login. RingLab never receives
your Google password and never stores Google ID/access/refresh tokens.

1. In Google Cloud / Google Auth Platform, configure the consent/branding screen
   and create an OAuth client of type **Web application**. Configure test users if
   your consent configuration is in testing mode.
2. Add `http://localhost:5173` as an authorized JavaScript origin. If you use
   `http://127.0.0.1:5173`, add that origin separately. This popup/callback flow
   does not require a RingLab redirect URI or Google API scopes.
3. Set backend environment variable `GOOGLE_CLIENT_ID` to that Web client ID.
   Set `VITE_GOOGLE_CLIENT_ID` to the **same value** before starting/building Vite
   (for example, in your shell environment). No client secret is needed.
4. Restart the backend and frontend after setting configuration. Use the configured
   origin to open the login or registration page. Without configuration, local
   authentication remains available and Google sign-in is disabled.

The server uses Google's Java `GoogleIdTokenVerifier` with rotating public keys,
the configured audience, accepted Google issuers and expiration checks. It requires
a subject and verified email. It identifies returning users by `(GOOGLE, sub)`,
even if their Google email changes. New users receive a normalized email-derived
username, with a random suffix on collision, and no local password. An existing
email is a conflict: sign in through the existing account; automatic linking and
password creation are not implemented. Concurrent first-login uniqueness conflicts
roll back both inserts and may require retrying sign-in.

Google sign-in requires browser access to `https://accounts.google.com/gsi/client`
and backend access to Google's public certificate endpoint. Use HTTPS outside
localhost and register the actual deployment origins in Google Cloud.

Offline unit tests: `mvn -f backend/pom.xml "-Dtest=AuthServiceTest,ExternalAuthServiceTest,GoogleIdentityVerificationAdapterTest" test`.
Frontend interaction tests: from `frontend`, `npm test -- src/pages/AuthPage.test.tsx`.
Run `GoogleAuthIntegrationTest` manually in IntelliJ, or use
`mvn -f backend/pom.xml -Dtest=GoogleAuthIntegrationTest test` with Docker available.
That test substitutes a verifier and exercises real REST/JWT, migration constraints,
passwordless account persistence and cascade deletion without contacting Google.
The `google-test-*.pem` resources are deliberately public, disposable test fixtures,
never application JWT keys. A final real Google popup smoke test requires your client ID.

See [Google's verification guidance](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).

Usernames and emails are normalized to lowercase and independently unique. Usernames contain 3–30 ASCII letters, numbers, or underscores. Passwords use bcrypt with its library default cost (10); registration accepts 8–72 characters and rejects passwords exceeding bcrypt's 72-byte UTF-8 limit. Hashes never appear in REST responses.

Application services enforce account and content validity even when called without REST. REST Bean Validation remains for early HTTP feedback. Passwords are never trimmed; login accepts whitespace passwords previously allowed at registration and retains its broader legacy length range. Only username/email uniqueness violations become duplicate-account errors.

Successful local login and Google sign-in return an RSA-signed JWT with the user's UUID as its subject and the `user` role. Local registration returns a message only; verify the email address before logging in. Tokens expire after one hour. Development uses the local ignored key pair generated during setup. Restarting development does not invalidate existing sessions while those keys remain in place.

The client keeps the bearer token in **sessionStorage**, surviving refresh in the same tab. Every authenticated request includes `Authorization: Bearer …`. A 401 clears the client session. Backend role checks protect mutations; application services separately verify resource ownership. Hidden buttons are only a UI convenience.

Verified local-password accounts can recover access through **Forgot password?**.
The single-use link expires after 30 minutes by default; successful reset invalidates
all older sessions and returns to normal login. Google-only accounts keep using Google.
See [Password recovery](docs/password-recovery.md) for endpoints, V29, configuration,
legacy-session compatibility, mock-mail testing and the professor demonstration.

`POST /api/auth/logout` returns 204 and the client discards its token. This is stateless logout: a copied token remains valid until expiration. There is no refresh token, revocation store, or session table. Browser storage is accessible to same-origin scripts, so keep the app free of untrusted script injection and use HTTPS for deployment. React renders descriptions and comments as plain text.

## Tests

The backend test suite has two complementary layers. Pure unit tests exercise domain and application-service behavior with small in-memory repository doubles, without starting Quarkus or PostgreSQL. Integration and acceptance tests retain the real framework boundaries: Quarkus REST, JWT handling, Hibernate, Flyway, and PostgreSQL.

Run the fast application-service unit tests from the repository root:

```sh
mvn -f backend/pom.xml test -Dtest=BuildServiceTest,VoteServiceTest,CommentServiceTest,AuthServiceTest
```

With Docker running:

```sh
cd backend
mvn test
```

Quarkus Dev Services starts an isolated PostgreSQL test container. The tests run the real Flyway migrations and make HTTP requests using actual registered accounts and JWTs. They cover accounts, ownership, references, ordered gadgets, votes, comments, filters, paging, and cascades. Pure domain and application tests cover business behavior without infrastructure.

You may instead point tests at a **dedicated disposable PostgreSQL database**. Tests insert users/builds and must not target a database containing important data. Quote Maven properties in PowerShell:

```sh
mvn test "-Dquarkus.datasource.jdbc.url=jdbc:postgresql://localhost:5432/ringlab_test" "-Dquarkus.datasource.username=ringlab" "-Dquarkus.datasource.password=ringlab" "-Dquarkus.datasource.devservices.enabled=false"
```

Frontend checks:

```sh
cd frontend
npm test
npm run build
```

Vitest tests ordered selection and the API client's authorization/error handling. These are not browser end-to-end tests.

Run the complete backend verification to generate JaCoCo HTML and XML coverage reports:

```sh
cd backend
mvn verify
```

Open `backend/target/site/jacoco/index.html` for the HTML report. The XML report is `backend/target/site/jacoco/jacoco.xml`. The Maven JaCoCo agent covers plain JUnit tests, while Quarkus's JaCoCo test extension records classes loaded by `@QuarkusTest`; both append to the same report data. Coverage is used to locate untested domain and application branches. The existing Maven gates require 90% instruction, 80% branch, and 90% line coverage.

## Production builds and packaged API tests

```sh
cd backend
mvn package
```

The runnable distribution is the **entire** `backend/target/quarkus-app/` directory. Start it with `java -jar target/quarkus-app/quarkus-run.jar`. A packaged run requires `DB_URL`, `DB_USER`, `DB_PASSWORD`, `JWT_PUBLIC_KEY`, and `JWT_PRIVATE_KEY`. Generate your own keys once:

```sh
java scripts/GenerateJwtKeys.java .keys
```

Example PowerShell configuration, from `backend/`:

```powershell
$env:DB_URL = 'jdbc:postgresql://localhost:5432/ringlab'
$env:DB_USER = 'ringlab'
$env:DB_PASSWORD = 'ringlab'
$env:JWT_PRIVATE_KEY = (Resolve-Path .keys/private.pem).Path
$env:JWT_PUBLIC_KEY = (Resolve-Path .keys/public.pem).Path
java -jar target/quarkus-app/quarkus-run.jar
```

Keep private keys outside source control; `.keys/` is ignored. Restrict file access and use different credentials/keys outside local development. The generator refuses to overwrite existing keys.

`mvn verify` also runs `PackagedApiIT`, repeating the acceptance suite against the packaged application. Set the above production environment variables to a **disposable test database**, not the development database. The normal test phase uses Dev Services unless overridden; the packaged test phase uses the configured database and signing keys. Do not run another backend on the integration-test port (8081) at the same time.

`npm run build` produces `frontend/dist/`. Serve those static files with SPA fallback to `index.html` and proxy `/api` to Quarkus. `npm run preview` locally previews the built frontend and inherits the configured `/api` proxy to localhost:8080; keep the backend running. Vite's preview server is not a production hosting server. The containerized hosted deployment and explicit maintenance commands are documented in [production operations](docs/production.md).

## REST overview

All endpoints are under `/api`; request and response bodies are JSON. IDs are UUIDs.

| Method | Path | Access |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Public |
| GET / POST | `/auth/me` / `/auth/logout` | Signed in |
| GET | `/racers`, `/machines`, `/machine-parts`, `/gadgets` | Public |
| GET | `/news` | Public |
| GET | `/builds`, `/builds/{id}` | Public |
| POST | `/builds` | Signed in |
| PUT / DELETE | `/builds/{id}` | Build author |
| GET / PUT / DELETE | `/builds/{id}/vote` | Signed in |
| GET | `/builds/{id}/comments` | Public |
| POST | `/builds/{id}/comments` | Signed in |
| DELETE | `/comments/{id}` | Comment author |

`GET /api/machines` includes each source machine's `racingType`. `GET /api/machine-parts` returns FRONT/REAR for BOOST and FRONT/REAR/TIRE for other machine types, with source-machine identity, name, artwork and racing type. V27 removes the old machine-family column. `Machine` remains source/catalog metadata; machine parts and gadgets are separate systems.

Build listing: `search` (literal case-insensitive substring across titles, racers, source machines and gadgets), `racerId`, `machineId`, `authorId`, `gameVersionId`, `sort=newest|score|rated` (default rated), zero-based `page`, and `size` (1–50, default 12). `machineId` means “uses at least one part sourced from this stock machine.” Up to three repeated `excludeId` UUIDs pin exclusions to the displayed Top 3; otherwise `excludeTop=true` excludes the server's current snapshot. Response: `{items,total,page,size}`. Ranking tie-breaks are described below. Comments use zero-based `page` and `size` (default 20, max 50), oldest first. Creation currently returns 200 with the resource; deletions return 204 except votes, which return the updated score and current vote.

Optional `includeStats=true` adds `statsByBuildId`, keyed by returned build ID, with the
same nullable totals and character/machine breakdown as `/stats/build`. It only enriches
the returned page, with one racer-map and one part-map read per distinct patch. On an
optional stats failure the normal page remains available and includes a safe `statsError`
instead of the map. Default callers are unchanged. Explore/My Builds use this enrichment;
Top 3 continues to use its snapshot stats. See [the browsing guide](docs/browsing-improvements.md)
for comparison selection, accessible stats disclosures, the provenance limitation, and measurements.

PostgreSQL returns all filtered build candidates and raw vote counts. `BuildService` ranks the full matching set in memory before pagination. `BuildRanking` orders Best Rated by the full-precision Wilson lower bound, then by newer patch release date (unspecified last), fewer downvotes at Wilson zero, newer first publication and ascending UUID. My Builds uses creation time for the chronology tie-break. Comments remain paginated in PostgreSQL, with creation time ascending then UUID ascending.

[Top 3 community builds](docs/community-top-builds.md) takes the first 3 valid public builds in Best Rated order across all patches. Title text, including any demo label, has no effect on eligibility or rank. Cards display the net vote count (upvotes minus downvotes). The API and Discord formatter share the same ranked snapshot.

Build deletion atomically removes its votes, comments and gadget relations through database cascades. Remixes survive with their parent reference cleared. If a parent disappears during response assembly, optional `remixedFrom` is null; a missing requested build still returns 404. These lifecycle and query guarantees are documented on the outbound ports and covered by `RepositoryContractIntegrationTest`.

`GET /api/news` requests up to five Steam headlines. On a Steam failure it returns the last saved PostgreSQL snapshot with the same JSON structure and an `X-News-Saved-At` response header, or HTTP 503 if no usable snapshot exists. Explore labels saved news separately. A [daily refresh](docs/architecture.md#news-availability) also runs without page visits.

Build request:

```json
{
  "title": "My setup",
  "description": "Why I enjoy this combination",
  "racerId": "UUID from GET /api/racers",
  "frontPartId": "UUID from GET /api/machine-parts with type FRONT",
  "rearPartId": "UUID from GET /api/machine-parts with type REAR",
  "tirePartId": "UUID with type TIRE for non-BOOST machines, or null for BOOST",
  "gameVersionId": "UUID from GET /api/game-versions",
  "gadgetIds": ["UUID from GET /api/gadgets"]
}
```

Vote body: `{"value":1}` or `{"value":-1}`. Comment body: `{"text":"Nice setup"}`. Business errors return `{message}` or `{message,field}` for field-specific validation; transport validation may return Quarkus's `violations` array.

## Assets and intentional scope

Artwork lives in `frontend/public/assets/racers/`, `frontend/public/assets/machines/`, and `frontend/public/assets/gadgets/`. V6–V9 assign local paths; V9 uses the user-approved Sonic Wiki as the sole presentation-artwork source. The [source ledger](docs/game-data-sources.md) keeps that presentation choice distinct from first-party catalog evidence. The UI displays an initials placeholder when a local image is absent or fails. New racing types remain unknown until verified; no game statistics are inferred from artwork.

A build contains one racer and compatible machine parts: BOOST requires FRONT + REAR and no tire; other racing types require FRONT + REAR + TIRE. Each `MachinePart` originates from a source `Machine`; parts may come from different source machines only when their known racing types match. Racer type is independent. BuildService delegates these checks to BuildDraftValidator. Gadgets remain separate and ordered; the validator checks current costs and the two-row, three-slot Gadget Plate. Base stats are patch-aware and sum the racer plus selected parts. Separate passive and scenario calculations apply reviewed gadget rules with explicit coverage and assumptions; the base-stat calculation excludes gadget effects.
