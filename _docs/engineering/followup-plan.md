# Follow-up Plan — Round 2 (post Waves 0–3)

> **STATUS — DELIVERED (Round 2 + Round 3).** All `R2-W*` and `R2-B*`
> workstreams were implemented and verified green on both submodules
> (web: type-check, prettier, 80 unit tests, build, Cypress TS compile; api:
> `go build`/`go vet`/`go test ./...`, `gofmt` clean). Notable outcomes:
> migrations were **consolidated into the single `000001` baseline** (the
> `000002` index migration was merged in and deleted, per "no deployed DB"),
> the aggregate route-tree N+1 was eliminated and nested reads bounded, and the
> previously-deferred **BE-19 detail endpoints** (`GET /media/:id/detail`,
> `GET /albums/:id/detail`) shipped. A Round-3 pre-PR audit then fixed a
> SearchView loading-stuck race, an `album_media` anonymous-visibility leak, a
> raw-error 500 leak in register, and remaining pt-BR copy. Remaining items are
> deliberate follow-ups: the frontend does **not** yet consume the BE-19
> `/detail` endpoints (still loads via base resource + parallel relation calls),
> and Cypress **headless** cannot run in the build environment (specs are
> type-checked, not executed; CI runs unit tests only).

A second full-stack audit (after the Wave 0–3 delivery) found leftovers,
regressions, fallback/contract debt, and improvements. This doc is the
**prescriptive, Codex-runnable** plan to fix them. It mirrors the style of
[`implementation-plan.md`](./implementation-plan.md): every decision is pre-made,
each workstream lists exact files, ordered steps, acceptance criteria, and
verification.

Tags: `R2-W#` (web), `R2-B#` (api). The underlying audit findings are summarized
in [`frontend-gaps.md`](./frontend-gaps.md) / [`backend-improvements.md`](./backend-improvements.md)
status banners; the per-item detail is inline here.

## How to run with Codex subagents

- **Model:** dispatch every subagent with `gpt-5.3-codex`.
- **One subagent per submodule at a time.** Run a web subagent and an api
  subagent **in parallel** (they edit different repos). NEVER run two subagents
  against the same submodule working tree at once — concurrent edits corrupt each
  other and the git state.
- **Cascade by wave.** Within a submodule, the subagent does its wave's
  workstreams in the listed order. Wait for a wave's subagents to finish and
  verify green before dispatching the next wave.
- **No commits.** Subagents must NOT `git commit`, `git push`, or change git
  config. Leave changes in the working tree.
- **Environment caveats (state these in every web brief):** Node 26 is required
  but the environment has Node 20, so prefix every yarn command with
  `YARN_IGNORE_ENGINES=1 corepack yarn …`. Cypress **headless cannot launch**
  here (missing system lib `libnspr4.so`) — Cypress specs must still
  type-check/lint; report if headless cannot run.
- **Reporting:** each subagent reports files changed, tags done, exact
  verification commands + pass/fail, and any blocker with the reason. Be honest
  about failures; never fake results or stub over a failing test.

### Wave ordering

```
WAVE A   web: R2-W1 (hygiene) -> R2-W2 (fix broken/missing tests)   ||  api: R2-B3 (stale tooling) -> R2-B4 (finish BE-7/BE-9)
WAVE B   web: R2-W3 (correctness/races) -> R2-W4 (fallback/contract) ||  api: R2-B1 (aggregate hardening) -> R2-B2 (index migration) -> R2-B5 (tests)
WAVE C   web: R2-W5 (polish/standards/bundle)                        ||  api: R2-B6 (optional BE-19 detail endpoints)
```

`R2-W4` (frontend contract fallbacks) is easier once `R2-B1` clarifies aggregate
shapes; if backend lags, the web subagent keeps the fallback but follows the
"surface-not-swallow" rule below.

## Verification (acceptance gate)

**Web** (from `infotrem-web`): `YARN_IGNORE_ENGINES=1 corepack yarn` + each of
`type-check`, `lint`, `test`, `build` must pass. Also
`YARN_IGNORE_ENGINES=1 corepack yarn tsc -p cypress/e2e/tsconfig.json --noEmit`
for Cypress specs.

**API** (from `infotrem-api`): `go build ./...`, `go vet ./...`,
`go test ./...` (note DB-dependent skips), `gofmt -l .` clean.

## Global pre-made decisions

- **Dead PWA icons:** remove the icon entries that reference non-existent PNGs
  from `manifest.json` and `browserconfig.xml`; do NOT generate binaries. Keep
  the manifest minimal (name/short_name/theme/display) with no broken icon refs,
  or point a single icon at an existing `logo-*.svg`.
- **`public/sw.js`:** it self-unregisters and is documented as "should not be
  version controlled". Add `public/sw.js` to `.gitignore` and remove it from the
  working tree (it is not registered anywhere in `src`/`index.html` — verify with
  grep first; if it IS registered, leave it and note that).
- **Surface-not-swallow rule (fallbacks):** a fallback may still run, but the
  primary failure must not be silent — `console.warn` the primary error and, when
  the data is user-visible, prefer showing partial data with a non-blocking
  notice over a green "empty" state. Never let a fallback set a value to a wrong
  default (e.g. `currentUserVote: null`) when the real value is recoverable.
- **Migrations (no deployed DB):** there is no backend deployment and no existing
  database to migrate, so consolidate rather than stack files. **Merge** the
  `000002_search_and_fk_indexes` DDL **and** the round-2 missing trigram indexes
  into the `000001_initial_schema` baseline (up + down), then **delete the
  `000002` files**, restoring the documented single-baseline invariant. The
  baseline must still apply cleanly to an empty DB. Do not worry about
  migrate-from-old-state ordering.
- **`gencoreschema` tool:** repoint its default output paths to a clearly
  non-migration name so running it cannot clobber a real migration (decision:
  `migrations/_generated/core_schema.{up,down}.sql`, or guard it to refuse
  overwriting an existing numbered migration). Update the `Makefile` target and
  the `schema_infer.go` comment to match.
- **BE-19:** implement in Wave C as optional; if time-boxed, skip and report.

---

# Web workstreams (`infotrem-web`)

## R2-W1 — Hygiene & leftovers (Wave A)

**Files:** `public/manifest.json`, `public/browserconfig.xml`, `public/sw.js`,
`.gitignore`, `cypress/fixtures/example.json`, `infotrem-web/AGENTS.md`,
`src/types/meny-list.type.ts` (+ its importers), `src/App.vue`,
`src/components/layout/TheCard.vue`, `src/components/table/MediaBasicInfoTable.vue`,
`src/components/feed/FeedList.vue`.

**Steps:**
1. `manifest.json`: remove the 6 `android-icon-*.png` icon entries (they 404).
   Keep `name`/`short_name`/`theme_color`/`display`; optionally one icon pointing
   at an existing `logo-light-bg.svg`.
2. `browserconfig.xml`: remove the `ms-icon-*.png` tile references (they 404).
3. `public/sw.js`: per the decision, add `public/sw.js` to `.gitignore` and delete
   it from the tree — but FIRST grep `src/` and `index.html` for `sw.js` /
   `serviceWorker`; if it is registered anywhere, leave it and report instead.
4. Delete the orphan `cypress/fixtures/example.json` (verify no spec references it).
5. `infotrem-web/AGENTS.md`: update the "Current Findings" section — remove the
   stale claims that `stores/counter.ts` and the starter welcome/icon components
   exist (they were removed in Wave 0).
6. Rename `src/types/meny-list.type.ts` → `src/types/menu-list.type.ts` and update
   all importers (grep for `meny-list`).
7. `src/App.vue`: change the relative `./components/layout/SideMenu.vue` import to
   `@/components/layout/SideMenu.vue`.
8. Remove the commented-out SCSS line in `TheCard.vue` and
   `MediaBasicInfoTable.vue`.
9. `FeedList.vue`: replace the array-index `:key` with a stable id from the item
   (fall back to a composed key, not the index).

**Acceptance:** no broken asset refs in `public/`; no orphan fixture; AGENTS.md
accurate; no `meny-list` references remain; web gate passes.

## R2-W2 — Fix broken & missing tests (Wave A)

**Files:** `cypress/e2e/search-map.cy.ts`; add unit specs under `src/**/__tests__`.

**Steps:**
1. Fix the stale spec: `cypress/e2e/search-map.cy.ts` clicks
   `[data-cy="map-submit"]`, which no longer exists after the Leaflet rewrite.
   Replace that interaction with the current map behavior (assert markers/result
   list render from the intercepted `/map`, and simulate a pan/zoom-driven
   refetch the way `wave3-media-map.cy.ts` does) or remove the obsolete assertion.
   Keep the spec deterministic and intercept-based.
2. Add Vitest unit tests for the highest-value untested units:
   `src/composables/useTheme.ts` (toggle + persistence + prefers-color-scheme
   default), `src/views/public/MapView.vue` (mount + intercepted load + marker
   navigation via mocked router, with leaflet mocked), and the
   loader/error behavior of `ProfileView.vue` and `MediaUploadView.vue` lookups.
   Mock the HTTP client at the service boundary, per standards.

**Acceptance:** `search-map.cy.ts` type-checks and asserts real current behavior;
new unit specs pass; web gate passes.

## R2-W3 — Correctness: races & unhandled rejections (Wave B)

**Files:** `src/views/auth/LoginView.vue`, `src/views/auth/RegisterView.vue`,
`src/views/account/MediaUploadView.vue`, `src/views/account/ProfileView.vue`,
`src/views/public/MapView.vue`, `src/components/common/CommentSection.vue`, and
the `watchEffect(async …)` sites (`ResourceDetailView.vue`, `SearchView.vue`,
list views, summary cards).

**Steps:**
1. Wrap the awaited `auth.login()` / `auth.register()` (which re-throw) in
   try/catch in `LoginView`/`RegisterView`; rely on `auth.errorMessage` for UI but
   prevent unhandled rejections.
2. Add `.catch` / try-catch + a visible error state (use `StatusMessage`) to the
   `onMounted` loaders in `MediaUploadView.loadLocations()` and
   `ProfileView.loadStates()` so a failed lookup shows an error instead of a
   silent broken `<select>`.
3. Guard async `watchEffect` against stale responses: capture a local request
   token / use an `AbortController` (or a monotonically increasing request id) and
   ignore results when a newer request started. Apply to the listed sites.
4. `MapView`: debounce `moveend`/`zoomend` (≈300ms) and drop overlapping in-flight
   `/map` requests; ensure `onUnmounted` removes listeners and the Leaflet map.
5. `CommentSection`: the per-comment social-summary `Promise.all` is an N+1 on
   every `items` change. Guard it (only fetch for newly added comment ids; cancel
   on unmount). If a batch endpoint is unavailable, at least dedupe and avoid
   refetching unchanged ids.

**Acceptance:** no unhandled promise rejections on failed login/register/loader;
fast navigation cannot apply stale data; map does not spam requests; web gate
passes; add/adjust tests where practical.

## R2-W4 — Fallback / contract debt (Wave B)

**Files:** `src/views/public/ResourceDetailView.vue`,
`src/services/api/media.api.ts`, `src/components/common/RollingStockSummaryCard.vue`,
`src/components/common/RouteSectionLocationSummaryCard.vue`,
`src/views/public/RouteSectionDetailView.vue`, `src/views/account/ProfileView.vue`,
`src/views/public/AlbumListView.vue`, `src/stores/auth.store.ts`,
`src/services/feed.service.ts`.

**Steps (apply the surface-not-swallow rule):**
1. `ResourceDetailView.loadInformationVoteSummary`: when `GET /information/:id/summary`
   fails, the current-user vote must still be derived from `listInformationVotes`
   instead of being forced to `null`. Fix so `currentUserVote` reflects reality on
   the fallback path; `console.warn` the primary failure.
2. `loadRelationWithFallback`: distinguish a real error on the PRIMARY key
   (surface/log it) from an expected "this key does not apply" miss. Do not let a
   500/404 on the primary path look identical to "no data".
3. `media.api.ts` thumbnail helpers: the raw-URL helper currently reuses
   `thumbnail_filemgr_uuid` as both file id and download id (a documented guess).
   Align with the real FileMgr/`media` contract (coordinate with `R2-B1`/backend
   docs); if the contract is genuinely uncertain, keep the fallback but log when
   the primary URL 404s rather than silently swapping to the logo.
4. Summary cards + route-section detail: same surface-not-swallow treatment for
   the summary→`getResource` fallbacks; keep the id fallback only as the last
   resort and log intermediate failures.
5. `ProfileView.loadCitiesForState`, `AlbumListView` cover fetch, `auth.store`
   token extraction, `feed.service` author/mock: keep tolerant parsing but add a
   single `console.warn` on the unexpected-shape path so contract drift is
   observable. Document `VITE_INFOTREM_USE_MOCK_FEED` (handled in R2-W5).

**Acceptance:** vote read-back correct on fallback; primary failures are logged,
not hidden; web gate passes.

## R2-W5 — Polish, standards & bundle (Wave C)

**Files:** loading states across views, `src/components/feed/*` + `TheCard.vue`,
`src/components/common/CommentSection.vue` + `ReviewSection.vue`,
`src/services/api/entity-routing.ts`, `src/views/account/ProfileView.vue`,
`src/App.vue` + `src/components/layout/TheHeader.vue`, `src/services/menu.service.ts`,
`.env.template`, `vite.config.ts`, `src/router/index.ts`, plus token cleanups.

**Steps:**
1. Adopt `AppSkeleton` in at least the list/detail loading states (it is currently
   only unit-tested, never used in a view). Replace the remaining ad-hoc `<p>`
   loading/empty states in `CommentSection`/`ReviewSection` with
   `StatusMessage`/`EmptyState`.
2. Consolidate cards: migrate `FeedItem`/feed usage from `TheCard.vue` to the
   shared `AppCard` primitive, then remove `TheCard.vue` (or document why it must
   stay).
3. Translate entity-type labels in `entity-routing.ts` to Portuguese (UI copy is
   pt-BR); the search/map group headings currently show English.
4. `ProfileView`: render Portuguese field labels instead of raw API keys
   (`name`, `cpf`, `birth_date`, …) — finishes FE-G8.
5. Replace the hardcoded breakpoint JS literals (`largeBreakpointPx = 1080` in
   `App.vue`, `mediumBreakpointPx = 720` in `TheHeader.vue`) with values exported
   from the SCSS breakpoint tokens (or a single shared TS constant module that is
   the documented source of truth). Replace remaining magic-number paddings in
   `FeedItem`, summary cards, and `SearchView` with spacing/type tokens.
6. Navigation: filter auth-only links (account, password, upload, admin) out of
   the menu when logged out (currently shown; guards redirect, but the links
   should be hidden). Admin links already gate on staff/admin — keep that.
7. `.env.template`: document `VITE_INFOTREM_USE_MOCK_FEED` (dev-only feed mock
   flag) so the contract is discoverable.
8. Bundle (FE-U16): add `build.rollupOptions.output.manualChunks` for the vendor
   split in `vite.config.ts` and make `HomeView`/`FeedView` lazy in
   `router/index.ts` (consistent with the other routes). Keep it lightweight.

**Acceptance:** skeletons/StatusMessage used in views; `TheCard` removed or
justified; pt-BR labels; tokens instead of magic numbers; logged-out menu hides
auth-only links; `VITE_INFOTREM_USE_MOCK_FEED` documented; vendor chunking in
place; web gate passes.

---

# API workstreams (`infotrem-api`)

## R2-B3 — Fix stale schema-gen tooling (Wave A)

**Files:** `cmd/gencoreschema/main.go`, `Makefile` (gen-schema target),
`internal/seed/schema_infer.go` (comment).

**Steps:**
1. `cmd/gencoreschema/main.go`: its default `-up`/`-down` point at
   `migrations/000002_core_schema.{up,down}.sql`, which now COLLIDES with the real
   `000002_search_and_fk_indexes`. Repoint defaults to a non-migration path
   (decision: `migrations/_generated/core_schema.{up,down}.sql`) and update the
   command doc comment. Optionally refuse to overwrite an existing numbered
   migration.
2. Update the `Makefile` `gen-schema` target comment/paths to match.
3. Fix the stale `000002_core_schema.up.sql` reference in
   `internal/seed/schema_infer.go` comments.

**Acceptance:** running `make gen-schema` cannot clobber a real migration; no
source/Makefile reference to `000002_core_schema` remains; api gate passes.

## R2-B4 — Finish ignored-error cleanup (Wave A)

**Files:** `internal/controllers/routes/domain_register.go`,
`internal/controllers/routes/domain_album_comments.go`,
`internal/controllers/routes/domain_media_comments.go`, `lib/db.go`,
`internal/store/crud.go`.

**Steps:**
1. Finish BE-7: check the `io.ReadAll(c.Request.Body)` errors still ignored in
   `domain_register.go`, `domain_album_comments.go`, and `domain_media_comments.go`
   (return 400 on read failure, like the handlers already fixed in Wave 0).
2. BE-9 where sensible: in `lib/db.go`, prefer returning the open error up the Fx
   wiring instead of `panic`; check ignored `RowsAffected()` in `crud.go`. If a
   change is too invasive for this pass, leave it and note it explicitly.
3. Update the stale `BE-8` note in `backend-improvements.md` (it is already fixed:
   `ParsePagination` uses `strconv.Atoi` with error checking).

**Acceptance:** body-read failures surface as 400; remaining ignored errors fixed
or explicitly noted; api gate passes.

## R2-B1 — Aggregate-read hardening (Wave B)

**Files:** `internal/services/aggregate_read_service.go`,
`internal/store/aggregate_read_querier.go`,
`internal/controllers/routes/domain_aggregate.go`, `internal/store/rows.go`.

**Steps:**
1. Fix the `GetRouteTree` N+1 (`aggregate_read_service.go` ~L123–160): instead of
   per-section then per-location queries, fetch sections for the route, then fetch
   all section-locations and section-paths for those section ids in set-based
   queries (`WHERE … IN (…)` or a join), and all kilometers for those location ids
   in one query; assemble the tree in memory. No per-row query loops.
2. Add a sane `LIMIT` (and optionally offset) to `ListRowsByParent`
   (`aggregate_read_querier.go` ~L38–55) so nested arrays are bounded; expose a
   cap (e.g. reuse the CRUD max). Document the cap in the response if truncated.
3. Robust UUID handling: make `normalizeSQLValue` (`internal/store/rows.go` ~L41)
   or the route-tree id extraction tolerate non-`string` id shapes (uuid/[16]byte)
   so a driver shape change does not 500.
4. `respondAggregate` (`domain_aggregate.go` ~L58–67): do not return raw
   `err.Error()` on 500; log the detail and return a generic message, consistent
   with other handlers.
5. Minor: dedupe the duplicated `map_latitude`/`map_longitude` in
   `GetLocationSummary`; either remove `CountRowsByParent` (unused) or use it for
   the truncation metadata; keep child-array keys consistent (note plural vs
   singular decision in the response doc).

**Acceptance:** route tree uses bounded set-based queries (no N+1); nested arrays
are limited; non-string ids do not 500; 500s no longer leak SQL detail; api gate
passes; add tests (see R2-B5).

## R2-B2 — Consolidate index migrations into the baseline (Wave B)

**Decision (no deployed DB):** merge migrations instead of stacking. There is no
database to migrate, so fold all index DDL into the baseline and remove `000002`.

**Files:** `migrations/000001_initial_schema.up.sql`,
`migrations/000001_initial_schema.down.sql`; delete
`migrations/000002_search_and_fk_indexes.up.sql` and `.down.sql`.

**Steps:**
1. Move the full contents of `000002_search_and_fk_indexes.up.sql` (the
   `CREATE EXTENSION pg_trgm`, the trigram GIN indexes, and the parent-FK btree
   indexes) into `000001_initial_schema.up.sql` (after the table definitions, in
   a sensible order). Mirror the drops into `000001_initial_schema.down.sql`.
2. ADD the round-2 missing trigram (`gin_trgm_ops`) indexes for the text-searched
   columns not covered by `000002`: `rolling_stock.sigo_number` (searched in
   `internal/store/search_query.go` ~L313), and
   `sigo_series_information.sigo_start_number` / `.sigo_end_number` (searched
   ~L276). Verify exact column expressions against `search_query.go` /
   `search_text.go`.
3. Delete the two `000002_search_and_fk_indexes.*.sql` files.
4. Update anything that referenced `000002` as a migration: the
   `migration_integration_test` / `search_integration_test` replay helpers (they
   replay `000001` — confirm they now also get the indexes and still pass),
   `internal/store/migrations_test.go` (version expectations), and any comment.
   (The `gencoreschema`/`000002_core_schema` tooling is handled in R2-B3.)
5. Ensure the baseline applies cleanly to an empty DB (`migrate:up`) and the down
   reverts it. Index names must be unique.

**Acceptance:** a single `000001` baseline contains all tables + all indexes
(including the round-2 ones); no `000002` files remain; replay/migration tests
pass; api gate passes (live `migrate:up` smoke optional — report if
`TEST_DATABASE_URL` is unset).

## R2-B5 — Aggregate & migration test coverage (Wave B)

**Files:** add `internal/services/aggregate_read_service_test.go`,
`internal/store/aggregate_read_querier_test.go`; extend
`internal/services/health_service_test.go`, `internal/authn/gin_test.go`,
`internal/store/migration_integration_test.go` / `search_integration_test.go`.

**Steps:**
1. Add real behavior tests for the aggregate service/querier: route-tree assembly
   (with the new set-based queries, using stubbed querier rows), vote aggregate
   shape + `current_user_vote` wiring, missing-parent 404, and visibility
   (staff vs anonymous) — stub the narrow Querier; no live DB required for units.
2. Add a `/health` test for the DB-down case (HTTP 200 + `db:"down"`).
3. Add an optional-auth test for expired/invalid token → anonymous (no 401) on the
   optional middleware.
4. Where the integration smokes exist, extend them to apply `000002`/`000003`
   (guarded by `TEST_DATABASE_URL`); they may skip without a DB — that is fine.

**Acceptance:** aggregate layer has meaningful tests; health down-path tested;
api gate passes (DB-dependent integration may skip).

## R2-B6 — BE-19 detail endpoints (Wave C, optional)

**Files:** extend `domain_aggregate.go` / `aggregate_read_service.go` /
`aggregate_read_querier.go`; mount in `domain_mount.go`.

**Steps:** add `GET /media/:id/detail` and `GET /albums/:id/detail` returning the
composite shapes from `backend-improvements.md` (images/videos/documents/
rolling-stock tags/comment counts), following the same aggregate pattern and the
bounded/N+1-safe approach from R2-B1. Add handler + service tests. Then wire the
frontend media/album views to prefer these (a small follow-up web task).

**Acceptance:** endpoints return the composite shape in one call; missing parent
404; tests added; api gate passes. If skipped, report it as deferred.

---

# Copy-paste Codex dispatch briefs

Dispatch one web + one api subagent per wave, in parallel, model `gpt-5.3-codex`.

### Wave A — web (R2-W1 → R2-W2)
> Model gpt-5.3-codex. Edit ONLY `/home/fconstantino/dev/infotrem/infotrem-web`.
> Read `_docs/engineering/followup-plan.md` ("How to run with Codex subagents",
> "Global pre-made decisions", and sections R2-W1 + R2-W2) and
> `_docs/engineering/standards.md`; follow them literally. Implement R2-W1 then
> R2-W2. Node 26 is unavailable, so prefix every yarn command with
> `YARN_IGNORE_ENGINES=1 corepack yarn …`. Cypress headless cannot run here
> (missing `libnspr4.so`) — ensure specs type-check instead. Do NOT git
> commit/push. Run the web acceptance gate; fix what you break. Report files
> changed, R2-W tags done, commands + pass/fail, blockers.

### Wave A — api (R2-B3 → R2-B4)
> Model gpt-5.3-codex. Edit ONLY `/home/fconstantino/dev/infotrem/infotrem-api`.
> Read the followup-plan sections R2-B3 + R2-B4 and `standards.md`; follow
> literally. Implement R2-B3 then R2-B4. Do NOT git commit/push. Run the api
> acceptance gate (`go build`, `go vet`, `go test ./...`, `gofmt -l .`); note
> DB-dependent skips. Report files changed, BE/R2-B tags done, commands +
> pass/fail, blockers.

### Wave B — web (R2-W3 → R2-W4)  /  api (R2-B1 → R2-B2 → R2-B5)
> Same shape; web points at R2-W3 + R2-W4 (apply the surface-not-swallow rule),
> api at R2-B1 + R2-B2 + R2-B5. The api subagent should land R2-B1 (aggregate
> shapes) so the web R2-W4 contract fixes are accurate; if shapes are uncertain,
> web keeps tolerant parsing but logs primary failures.

### Wave C — web (R2-W5)  /  api (R2-B6 optional)
> Same shape; web at R2-W5, api at R2-B6 (optional — skip-and-report if
> time-boxed).

## Sequencing summary

1. Wave A: web `R2-W1→R2-W2` ∥ api `R2-B3→R2-B4`.
2. Wave B: web `R2-W3→R2-W4` ∥ api `R2-B1→R2-B2→R2-B5`.
3. Wave C: web `R2-W5` ∥ api `R2-B6` (optional).

After each wave, update the status banners in `frontend-gaps.md` /
`backend-improvements.md` and this file so the next agent sees accurate state.
