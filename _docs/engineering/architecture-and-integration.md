# Architecture & Integration

## Repository layout

InfoTrem is an integration repo with two application submodules:

| Repo | Role | Stack |
| --- | --- | --- |
| `infotrem-api` | HTTP API, source of truth | Go + Gin, Fx, Cobra, zap, Sentry, Postgres/sqlx, golang-migrate |
| `infotrem-web` | Single-page frontend | Vue 3 + Vite + TypeScript, Pinia, Vue Router, SCSS, FontAwesome |

The root repo owns orchestration (`Makefile`), integration smoke tests, raw
ingestion source data under `_docs/_to_be_converted_to_fixtures/`, and these
docs. Application code stays in the owning submodule (see
`.cursor/rules/submodule-ownership.mdc`).

## Runtime topology

```
Browser ── infotrem-web (static SPA on S3 website bucket)
                │  /api/* (Vite proxy in dev; configured origin in prod)
                ▼
          infotrem-api (Gin container)
                ├── Postgres (sqlx, golang-migrate)
                ├── userver-auth   (login / register / password change)
                └── userver-filemgr (media upload / download / raw bytes)
```

- Dev: `make dev` starts the API path, waits for `/health`, then starts Vite.
  Vite proxies `/api/*` to the backend, stripping `/api`.
- Prod: `infotrem-web` builds static assets; `userver-spa-bucket-gateway` maps
  hostnames to the S3 website endpoint behind `userver-web`. `infotrem-api` runs
  as a container exposing `GET /health`.

## Authentication (two layers)

1. **API requests** authenticate with `Authorization: Token <key>`, resolved
   against `user_token` + `user` in `internal/authn/`. The resolver also accepts
   the `Bearer` scheme.
2. **Login / register / password change** proxy to **userver-auth**
   (`internal/services/auth_service.go`). `PATCH /me/password` forwards the
   caller's `Authorization` to `PATCH /auth/me/password`.

The frontend auth store (`src/stores/auth.store.ts`) owns the token (persisted in
`localStorage`), the `/me` profile, and the `isLoggedIn` / `isStaff` / `isAdmin`
computeds used by the router guard (`src/router/index.ts`).

## File handling (FileMgr)

Media file endpoints proxy **userver-filemgr** (`USERVER_FILEMGR_HOST`). The
incoming `Authorization` is forwarded. Local download/raw routes verify
`media.filemgr_storage_id` and `media.filemgr_file_id` against the DB row before
proxying. Contributor uploads use `USERVER_FILEMGR_DEFAULT_STORAGE_ID` so normal
users never supply a storage ID. Upload responses sync returned thumbnail IDs and
image derivatives into `media.thumbnail_filemgr_uuid` and `media_image_sized`.

## Web ↔ API integration contract

- Shared HTTP client: `src/services/http/api-client.ts` (prefixes `/api`, injects
  the token, parses JSON, handles `204`, surfaces `{detail|message}` as
  `ApiError`, supports query objects).
- Feature services: `src/services/api/*` (auth, resources, media, albums, social,
  search, map, contact, information, operations). All use the real client; no
  service throws "not implemented".
- Backend rows are `snake_case`; services pass DTOs through with light mapping.
- Pagination shape: `{ items, count, _links? }` with `limit` / `offset`.
- Generic CRUD: any allowlisted table is reachable through
  `/resources/:resource` and `/admin/resources/:resource`.

## Backend behavior map (where things live in `infotrem-api`)

- URL map: `internal/controllers/routes/domain_mount.go`.
- Generic CRUD: `crud_handlers.go` + `internal/store/crud.go` (table policies,
  allowlisted columns, pagination, redaction, nested-parent 404).
- Allowlists / table policy: `domain_allowlists.go` → `internal/store/table_policy.go`.
- Aggregate reads: `GET /map` (`domain_map.go`), `GET /search`
  (`domain_search.go`), `…/social-summary` for album/comment/media, and the
  summary/tree endpoints added in Wave 1 (`domain_aggregate.go`):
  `GET /information/:id/summary` (effects + public vote aggregate),
  `GET /locations/:id/summary`, `GET /companies/:id/summary`,
  `GET /rolling-stock/:id/summary`, `GET /routes/:id/tree`.
- Domain services: interfaces in `internal/domain/ports`, implementations in
  `internal/services`, wired with Fx in `services.go`.

## Current state (after the Wave 0–3 delivery)

Endpoint-level parity plus the product-depth, UX, responsiveness, and backend
hardening pass are now implemented. Per-tag status is in
[`frontend-gaps.md`](./frontend-gaps.md) and
[`backend-improvements.md`](./backend-improvements.md); the build record is in
[`implementation-plan.md`](./implementation-plan.md).

Backend: auth/account/contact (contact now authenticated), media + FileMgr,
albums, social lifecycle, search (bounded fan-out + trigram/FK index migration
`000002`), map, generic CRUD, aggregate summary/tree endpoints, DB-pinging
`/health`, and broadened test coverage.

Frontend: a design-token system (spacing/type/breakpoints), an in-app dark-mode
toggle (`data-theme`), shared primitives (`AppCard`, `AppButton`,
`StatusMessage`, `AppSpinner`, `AppSkeleton`, `EmptyState`, `AppPagination`), a
responsive accessible shell with role-aware navigation, consistent
loading/empty/error states, an interactive lazy-loaded Leaflet map, media/album
image and video previews, threaded comments, information vote read-back, richer
domain pages with id→name resolution, and lookup pickers for profile/upload.

Carry-over: `BE-19` deferred; migration `000002` not yet applied to a live DB;
Cypress headless blocked by a missing system lib in the build environment (specs
type-check and the Vitest suite passes).

## Verification commands

```sh
# root
make integration-smoke

# api
make -C infotrem-api unit-test          # go test ./...

# web (Node 26)
YARN_IGNORE_ENGINES=1 corepack yarn --cwd infotrem-web test
corepack yarn --cwd infotrem-web type-check
corepack yarn --cwd infotrem-web lint
corepack yarn --cwd infotrem-web build
```
