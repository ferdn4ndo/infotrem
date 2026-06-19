# UI Completion Plan — full backend feature coverage

Goal: every `infotrem-api` feature is reachable and usable through a **polished,
accessible, responsive, tested** UI in `infotrem-web`. This plan is
**prescriptive and Codex-runnable**: pre-made decisions, exact files, ordered
steps, acceptance criteria, and verification per workstream. It mirrors the
style of [`implementation-plan.md`](./implementation-plan.md) and
[`followup-plan.md`](./followup-plan.md).

Audit basis: the post-Round-3 coverage matrix. Headline gaps it found:
unused `/media|albums/:id/detail` and `/companies/:id/summary` aggregates; no
nested-relation **write** UI anywhere; domain entities only have generic
field-dump detail pages; sigo-series UI absent; rolling-stock detail relation
keys miswired; `AppButton` used in only one view; many views/components have no
tests; feed cards don't link to media detail; map/comment a11y gaps.

## Strategy (two prongs)

1. **Make the generic resource framework first-class.** Instead of hand-building
   ~50 bespoke pages, upgrade `ResourceListView` / `ResourceDetailView` /
   `AdminResourceView` + the registry so EVERY allowlisted entity automatically
   gets: rich read, permission-gated create/edit/delete, and **nested-relation
   management** (list + add + edit + remove, incl. likes/favorites toggle). This
   covers the long tail of reference/domain tables in one shot.
2. **Add bespoke rich pages for headline entities** that benefit from the
   aggregate endpoints (company / location / rolling-stock / route tree),
   sigo-series management, and a staff reviews-moderation queue.

## How to run with Codex subagents

- **Model:** `gpt-5.3-codex`.
- **Frontend is ONE submodule → run web workstreams SEQUENTIALLY** (never two web
  subagents on `infotrem-web` at once). API support tasks (if any) may run in
  parallel with a web wave since they touch a different repo.
- **Cascade by wave.** Finish + verify a wave green before dispatching the next.
- **No commits.** Subagents must NOT `git commit`/`push`/change git config.
- **Environment caveats (state in every web brief):** Node 26 required but env
  has Node 20 → prefix every yarn command with `YARN_IGNORE_ENGINES=1 corepack
  yarn …`. Cypress **headless cannot launch** here (missing `libnspr4.so`) →
  Cypress specs must type-check (`tsc -p cypress/e2e/tsconfig.json --noEmit`) but
  are not executed. CI runs unit tests only.
- **Reporting:** each subagent reports files changed, items done, exact
  verification commands + pass/fail, and any blocker. Be honest about failures.

## Global pre-made decisions

### Design-system primitives (build once in Wave UI-1, reuse everywhere)
- New accessible form primitives in `src/components/common/`:
  - `AppField.vue` — label + control slot + hint + error; wires `for`/`id`,
    `aria-invalid`, `aria-describedby`; required marker.
  - `AppInput.vue`, `AppTextarea.vue`, `AppSelect.vue`, `AppCheckbox.vue` —
    `v-model`, sizing via tokens, focus-visible rings, disabled state.
  - `AppFormActions.vue` — right-aligned button row (submit/cancel) using
    `AppButton`.
  - `EntityPicker.vue` — async FK picker: given an `entityType`/resource, lets
    the user search (debounced, AbortController) and pick a row; emits the id and
    shows the resolved display name. Backed by `listResource`/`search`.
  - `ConfirmDialog.vue` — accessible confirm modal (focus trap, ESC, labelled),
    used for deletes.
- **Buttons:** replace ALL raw `<button>` used as actions with `AppButton`
  (variants already exist). Native `<button>` only inside primitives.
- **Loading/empty/error:** `AppSkeleton` for content placeholders,
  `StatusMessage` for errors, `EmptyState` for empties, `AppPagination` for
  paging. No ad-hoc `<p>Carregando…</p>`.
- **Locale:** all user-visible copy is **pt-BR**.

### Permissions
- Add `src/services/api/permissions.ts` (or extend `resources.ts`):
  `canRead/canCreate/canEdit/canDelete(resource, auth)` derived from
  `ResourceConfig.access` + `auth.isLoggedIn/isStaff/isAdmin` + `OwnerCheck`
  semantics. Write affordances render only when permitted; guards already protect
  routes, but UI must hide actions the user can't perform.

### Relations metadata
- Extend `ResourceConfig` with an optional `relations: RelationConfig[]` where
  `RelationConfig = { key, label, pathSuffix, parentParam, access,
  primaryFields, writeFields?, kind?: 'crud'|'owned-toggle'|'readonly' }`.
  Drive both the read sections and the new relation-management UI from this so
  there is a single source of truth (replaces the ad-hoc relation configs inside
  `ResourceDetailView.vue`).
- Register the MISSING entity types / nested resources so dead-ends disappear:
  `location_city` (under states), `sigo_series_information` (under information),
  `company_paint_scheme` + its information, route nested
  (sections/locations/kilometers/paths/information), location
  (information/track-gauges/paths), manufacturer/company/route information,
  media images/videos/documents/rolling-stock/album_media.

### API base paths (already exist — do not reinvent)
- Generic CRUD: `listResource/getResource/createResource/updateResource/
  deleteResource` in `src/services/api/resources.api.ts`. Nested paths follow the
  backend mount, e.g. `/<resource>/<id>/<suffix>` and
  `/<resource>/<id>/<suffix>/<childId>`.
- Aggregates: `summary.api.ts` (`getCompanySummary` exists but is unused — wire
  it), `information.api.ts` (`/information/:id/summary`),
  `RollingStockSummaryCard`/`RouteSectionLocationSummaryCard` already call
  rolling-stock/location summary, `getRouteTree` for `/routes/:id/tree`.
- **Add** `getMediaDetail`/`getAlbumDetail` to `media.api.ts`/`albums.api.ts`
  hitting `/media/:id/detail` and `/albums/:id/detail`.

### Testing standard
- Every new/changed view & component gets a Vitest spec (mock the api-client /
  feature service; assert loading→data→error, permission gating, and the primary
  user action). Keep the suite deterministic (fake timers for debounce).
- Add/extend intercept-based Cypress specs for the major flows (must type-check;
  not run headless here). Reuse `data-cy` hooks; add new ones as needed.

### Responsive & a11y baseline (applies to every view)
- Fluid grids: `grid-template-columns: repeat(auto-fill, minmax(…, 1fr))`; no
  fixed-`vw` card widths (fix `FeedList` `80vw`). Use spacing/breakpoint tokens
  (`src/styles/tokens.ts` + `variables.scss`), never magic px.
- Every interactive element keyboard-reachable with visible focus; images have
  `alt`; forms use `AppField` labels; the Leaflet map container gets an
  `aria-label` and the result list is the keyboard-accessible navigation path.

---

## Wave UI-1 — Foundation, wiring, quick wins

**Files (new):** `src/components/common/AppField.vue`, `AppInput.vue`,
`AppTextarea.vue`, `AppSelect.vue`, `AppCheckbox.vue`, `AppFormActions.vue`,
`EntityPicker.vue`, `ConfirmDialog.vue`, `src/services/api/permissions.ts`, and
their `__tests__` specs.
**Files (edit):** `media.api.ts`, `albums.api.ts`, `MediaDetailView.vue`,
`AlbumDetailView.vue`, `ResourceDetailView.vue` (rolling-stock relation keys),
`FeedItem.vue`/`FeedList.vue`, plus a focused `AppButton` sweep of action buttons
in auth/account/social/detail views.

**Steps**
1. Build the form primitives + `EntityPicker` + `ConfirmDialog` + `permissions.ts`
   with unit tests. Accessible per the baseline above. No behavior wired yet
   beyond the components themselves.
2. Add `getMediaDetail`/`getAlbumDetail`; refactor `MediaDetailView` and
   `AlbumDetailView` to load the composite `/detail` payload in one call, keeping
   the existing per-relation calls only as a typed fallback (surface-not-swallow:
   warn if the aggregate fails, then fall back). Preserve current behavior/tests.
3. Wire `getCompanySummary` — it will be consumed by the bespoke CompanyDetail in
   UI-3; for now ensure the client is correct and typed (do not leave it dead:
   add a unit test asserting the path/shape).
4. Fix rolling-stock relation keys in `ResourceDetailView.vue` (replace bogus
   `locomotives`/`sigo-regionals` nested keys with the real backend nested paths
   `freight-car`, `passenger-car`, `non-revenue-car`, `media`, `information`).
5. Feed: make `FeedItem` link to `/media/:id` (router-link, keyboard accessible)
   and fix `FeedList` fixed `80vw` cards → fluid responsive grid.
6. `AppButton` sweep: replace raw action `<button>`s in `LoginView`,
   `RegisterView`, `ProfileView`, `PasswordView`, `ContactView`, `CommentSection`,
   `ReviewSection`, `MediaDetailView`, `AlbumDetailView`, `ResourceDetailView`,
   `OperationsView`, `EmailValidationView`. Keep native buttons only inside
   primitives.

**Acceptance:** primitives exist + tested; media/album detail use the aggregate
(with fallback) and existing specs still pass; rolling-stock relations load from
correct paths; feed links to detail and is fluid; no raw action buttons remain in
the listed views. Web gate green.

## Wave UI-2 — Generic framework: full CRUD + nested relations

**Files:** `src/services/api/resources.ts` (extend config + register missing
entities/relations), `resources.api.ts` (nested helpers if needed),
`src/components/common/ResourceForm.vue` (new, metadata-driven create/edit form
using the primitives + `EntityPicker`), `src/components/common/RelationManager.vue`
(new, list+add+edit+remove for a nested relation; owned-toggle mode for
likes/favorites), `ResourceDetailView.vue`, `ResourceListView.vue`,
`AdminResourceView.vue`, `entity-routing.ts`, `menu.service.ts`, plus specs.

**Steps**
1. Extend `ResourceConfig` with `relations` (see Global decisions) and populate
   it for all domain/public entities; register `location_city`,
   `sigo_series_information`, paint-scheme info, route/location/company/
   manufacturer nested resources, and media sub-collections.
2. `ResourceForm.vue`: render inputs from `writeFields` with type inference
   (string/number/boolean/date/enum/FK). FK fields use `EntityPicker`. Validate
   required, show field errors via `AppField`, submit via
   `createResource`/`updateResource`. Accessible + tested.
3. `RelationManager.vue`: given a `RelationConfig` + parent id, list rows
   (paginated), and — when permitted — add (ResourceForm), edit, delete (ConfirmDialog).
   `owned-toggle` kind renders a single like/favorite toggle that creates/deletes
   the current user's row (fixes the create-only bug). Read-only kind = list only.
4. `ResourceDetailView`: drive read sections AND management from `relations`
   metadata; add permission-gated Edit/Delete for the main record (ResourceForm in
   a panel/modal; ConfirmDialog for delete). Keep media/album/route redirects.
5. `ResourceListView`: add a "Novo" (create) affordance when permitted (opens
   ResourceForm), keep pagination; optional simple text filter is a plus.
6. `entity-routing.ts`: remove the "not available yet" dead-ends now that detail
   pages resolve (city → state still ok, but sigo-series and section-information
   should resolve to real detail/section pages).
7. `menu.service.ts`: make domain/admin entities discoverable with role-aware
   menu entries (e.g. a "Gerenciar" / catalog grouping) instead of only
   users/operations.

**Acceptance:** any allowlisted entity can be created/edited/deleted (subject to
permissions) and its nested relations managed from the generic detail page;
likes/favorites toggle correctly; no entity-routing dead-ends; domain catalogs
discoverable from the menu for staff/admin. Web gate green; new specs cover
ResourceForm, RelationManager, and the upgraded detail/list views.

## Wave UI-3 — Bespoke rich pages

**Files (new views):** `src/views/public/CompanyDetailView.vue`,
`LocationDetailView.vue`, `RollingStockDetailView.vue`, `RouteDetailView.vue`,
`src/views/admin/ReviewModerationView.vue`; new components as needed
(`RouteTree.vue`, `SigoSeriesManager.vue`, map-pin display reuse from `MapView`);
router + menu + entity-routing wiring; specs.

**Steps**
1. **CompanyDetailView** — consume `/companies/:id/summary`; show company header,
   information, paint schemes (with nested info), and counts; manage nested
   relations via `RelationManager` when permitted. Route `route_section`-style
   redirect from generic detail for `company`.
2. **LocationDetailView** — consume `/locations/:id/summary`; show a Leaflet pin
   (reuse the lazy Leaflet setup from `MapView`), information, track-gauges,
   paths. Manage relations when permitted.
3. **RollingStockDetailView** — consume `/rolling-stock/:id/summary`; show
   identity, manufacturer/gauge (id→name), freight/passenger/non-revenue subtype,
   linked media, information. Manage relations when permitted.
4. **RouteDetailView** — consume `/routes/:id/tree`; render the full
   sections → locations → kilometers/paths tree (`RouteTree.vue`), each section
   linking to `RouteSectionDetailView`. Add nested write management to
   `RouteSectionDetailView` (locations, kilometers, paths, information).
5. **Sigo-series** — `SigoSeriesManager.vue` under information detail:
   list + CRUD `/information/:id/sigo-series` (staff). Surface on the information
   page; remove the sigo-series routing dead-end.
6. **ReviewModerationView** (staff) — list pending media reviews across media
   (use `media_review` via generic list or a filtered query), approve/reject using
   the existing review decision semantics (`review-decisions.ts`). Add a menu
   entry for staff.
7. Wire new routes in `router/index.ts`, redirect generic `company`/`location`/
   `rolling_stock`/`route` detail to the bespoke pages (like media/album), update
   `entity-routing.ts` + `menu.service.ts`.

**Acceptance:** the four headline entities have rich, summary-backed detail pages;
route tree fully rendered; sigo-series manageable; staff can moderate reviews;
all reachable from menu/search/map. Web gate green; each new view has a spec.

## Wave UI-4 — Tests, a11y, responsive polish

**Steps**
1. Fill unit-test holes: `MediaDetailView`, `AlbumDetailView`,
   `RouteSectionDetailView`, `ResourceListView`, register/password/email-validation
   /operations views, and every component added in UI-1..3 not yet covered.
2. Cypress (intercept-based, must type-check): media detail (aggregate), album
   detail, generic CRUD create/edit/delete + relation add/remove, route tree
   navigation, sigo-series, reviews moderation, feed→detail. Reuse/extend
   `data-cy`.
3. a11y pass: axe-style manual checklist — every form field labelled, every
   action button has discernible text/aria, modals trap focus and restore it, map
   container labelled + list-navigable, color-contrast via tokens, comment thread
   has an "expand replies" control past depth 3.
4. Responsive pass: audit each view at ~360px / ~768px / ~1200px; replace any
   remaining fixed px / `vw` widths with tokens + fluid grids; ensure tables
   scroll or reflow on mobile.

**Acceptance:** Vitest suite covers all views/components; Cypress specs added and
type-check; no unlabeled inputs / iconic-only buttons; no horizontal overflow at
360px. Full web gate green.

## API support (only if needed)

The backend already exposes generic CRUD + relations + aggregates for everything
above, so **no API change should be required**. If a specific new UI needs data
the API can't return (e.g. a cross-media "pending reviews" list, or a count not in
a summary), add it in `infotrem-api` following the aggregate-read pattern
(port + service + narrow querier + handler + mount, set-based/bounded, generic
500, 404 on missing parent, tests) and document it here. Otherwise leave the API
as-is.

## Verification (acceptance gate)

**Web (from `infotrem-web`):**
```sh
YARN_IGNORE_ENGINES=1 corepack yarn type-check
YARN_IGNORE_ENGINES=1 corepack yarn lint
YARN_IGNORE_ENGINES=1 corepack yarn test
YARN_IGNORE_ENGINES=1 corepack yarn build
YARN_IGNORE_ENGINES=1 corepack yarn tsc -p cypress/e2e/tsconfig.json --noEmit
```
**API (from `infotrem-api`, only if touched):**
```sh
go build ./... && go vet ./... && go test ./... && gofmt -l .
```
