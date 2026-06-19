# Implementation Plan (subagent-driven, prescriptive)

## STATUS — DELIVERED

All four waves were executed by subagents and verified. Kept as the build record
and as the template for future plans.

| Wave | Web | API | Result |
| --- | --- | --- | --- |
| 0 | W1 hygiene, W2 design system | B1 correctness/security, B4 ops | done, green |
| 1 | W3 responsive shell+nav, W4 views+async states | B2 indexes+search, B3 aggregates, B5 tests | done, green |
| 2 | W5 media previews, W6 Leaflet map, W7 domain depth | — | done, green |
| 3 | W8 test depth | — | done, green |

Delivery verification: web `type-check` + `lint` + `test` (67 passing) + `build`
all pass; api `go build` + `go vet` + `go test ./...` all pass. Carry-over items:
`BE-19` (deferred), migration `000002` not yet applied to a live DB, and the
Cypress **headless** run blocked by a missing system lib in the build
environment (specs type-check; run them where Cypress deps exist). Per-tag status
is in [`frontend-gaps.md`](./frontend-gaps.md) and
[`backend-improvements.md`](./backend-improvements.md).

---

This plan turns [`frontend-gaps.md`](./frontend-gaps.md) and
[`backend-improvements.md`](./backend-improvements.md) into discrete workstreams
that a **fast/cheap model** can execute with minimal reasoning. Every open
decision is pre-made here. Each workstream lists exact files, ordered steps,
acceptance criteria, and verification commands.

Design goal for all web work: **responsive, modern, lightweight**. No new heavy
runtime dependencies (only `leaflet` for W6, justified).

## How to run this (orchestration)

- Ownership: `W*` workstreams change only `infotrem-web`; `B*` change only
  `infotrem-api`. Each submodule is a separate git repo.
- Parallelism: run **one web subagent and one api subagent at a time**
  (across-submodule parallelism). Never run two subagents that edit the **same**
  submodule working tree at once — they will corrupt each other's edits.
- Cascade by wave; within a submodule, do the wave's workstreams in the listed
  order. A web subagent and an api subagent in the same wave run in parallel.

```
WAVE 0   web: W1 -> W2          ||  api: B1 -> B4
WAVE 1   web: W3 -> W4          ||  api: B2 -> B3 -> B5
WAVE 2   web: W5 -> W6 -> W7    ||  (api: none)
WAVE 3   web: W8                ||  (api: none)
```

Critical path: `W2 -> W3/W4 -> W7`; `B1 -> B3` feeds the data side of `W7`.

## Rules for the executing (cheap) model — read first

1. Do exactly what the workstream says. Do not redesign, rename, or expand scope.
2. Touch only the files listed (plus their direct imports/tests). If you must
   touch another file, keep the change minimal and note it in your report.
3. Follow the conventions in [`standards.md`](./standards.md): Vue 3
   `<script setup lang="ts">`, `@/` imports, BEM-like SCSS, design tokens, Go
   context propagation, no ignored errors, allowlisted SQL.
4. Use the decisions already made in this doc. Do not invent alternatives.
5. **Do NOT `git commit`, `git push`, or change git config.** Leave all changes
   in the working tree.
6. Run the workstream's verification commands. Fix anything you broke.
7. Report: files added/changed/removed, which tag IDs are done, exact commands
   run + pass/fail, and anything blocked (with the reason). Be honest about
   failures; do not fake results or stub over a failing test.

## Global pre-made decisions (apply everywhere)

- **Fonts (FE-U11):** drop the Inter mismatch. Set the body font stack to a
  system stack: `system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, sans-serif`.
  Keep the already-loaded Ubuntu 700 only for the logo/wordmark and `h1`–`h3`.
  Do not add a new web font.
- **Dark mode (FE-U10):** mechanism = `data-theme` attribute on
  `document.documentElement`, values `"light" | "dark"`. Default = follow
  `prefers-color-scheme` when no stored value. Persist to `localStorage` key
  `infotrem-theme`. Implement as composable `src/composables/useTheme.ts`. Toggle
  button lives in `TheHeader`.
- **Spacing scale (FE-U7):** CSS vars on `:root` + SCSS map. Values:
  `--space-1:4px --space-2:8px --space-3:12px --space-4:16px --space-5:24px
  --space-6:32px --space-8:48px --space-10:64px`.
- **Typography scale (FE-U8):** `--font-size-xs:12px --font-size-sm:13px
  --font-size-md:15px --font-size-lg:18px --font-size-xl:24px --font-size-2xl:32px`
  with `--line-height-tight:1.25 --line-height-base:1.6`.
- **Breakpoints (FE-U9):** single source of truth in `variables.scss`:
  `$breakpoint-small:480px`, `$breakpoint-medium:720px`, `$breakpoint-large:1080px`.
  Replace any `1024px` literals with `$breakpoint-large`.
- **Shared primitives location:** `src/components/common/`. Names: `AppCard.vue`,
  `AppButton.vue`, `StatusMessage.vue`, `AppSpinner.vue`, `AppSkeleton.vue`,
  `EmptyState.vue`, `AppPagination.vue`.
- **Map library (W6):** `leaflet` (npm). Lazy-load in `MapView` only.
- **API base for contact decision (BE-1):** require authentication; derive the
  user id from the auth token; never accept `user_id` from the request body.
- **Postgres version (BE-22):** standardize on 18 (match CI).

## Acceptance criteria common to all web workstreams

From `infotrem-web`, all of these pass (use Node 26; if the engine check
complains, prefix yarn with `YARN_IGNORE_ENGINES=1`):

```sh
corepack yarn install        # only if package.json changed
corepack yarn type-check
corepack yarn lint
corepack yarn test
corepack yarn build
```

## Acceptance criteria common to all api workstreams

From `infotrem-api`:

```sh
go build ./...
go test ./...    # some tests need TEST_DATABASE_URL; report DB-dependent skips, do not fake a DB
gofmt -l .       # should print nothing; run gofmt -w on files you changed
go vet ./...
```

---

# Frontend workstreams

## W1 — Hygiene & cleanup  (FE-H1..FE-H9)

**Goal:** remove dead Vue-starter code and debug leftovers; fix `public/` assets.

**Files to remove:**
- `src/components/HelloWorld.vue`, `src/components/TheWelcome.vue`,
  `src/components/WelcomeItem.vue`
- `src/components/icons/IconCommunity.vue`, `IconDocumentation.vue`,
  `IconEcosystem.vue`, `IconSupport.vue`, `IconTooling.vue` (the whole
  `src/components/icons/` folder)
- `src/components/__tests__/HelloWorld.spec.ts`
- `src/stores/counter.ts` (and `src/stores/__tests__/counter.spec.ts` if present)
- `src/views/MediaView.vue` (orphan, not in router)
- `public/vuetify-logo.svg`

**Steps (in order):**
1. Delete the files above. Then grep for any remaining imports of them
   (`HelloWorld`, `TheWelcome`, `WelcomeItem`, `Icon`, `counter`, `MediaView`)
   under `src/` and remove those import lines / usages. The app must still build.
2. Replace the `/about` starter stub: rewrite `src/views/AboutView.vue` as a
   small real page — an `<h1>InfoTrem</h1>`, a 2–3 sentence Portuguese
   description of the railroads media/information app, and router-link buttons to
   `/feed`, `/map`, `/search`. Use scoped SCSS and existing tokens. No starter
   text, no external links to Vue docs.
3. Remove every `console.log` and the `msg="Foo"` prop from `src/App.vue`,
   `src/components/layout/TheHeader.vue`, `src/components/layout/SideMenu.vue`.
   Remove the now-unused `msg` prop declaration in `TheHeader.vue` if it exists.
4. In `package.json`, delete the dependencies `@fortawesome/free-brands-svg-icons`
   and `@fortawesome/free-regular-svg-icons`. Run `corepack yarn install` to
   update `yarn.lock`. Confirm nothing under `src/` imports them (grep first).
5. `public/manifest.json`: set `"name": "InfoTrem"` and `"short_name": "InfoTrem"`.
6. `index.html`: remove `<link>`/`<meta>` tags that reference non-existent
   `*.png` / `*.ico` favicon/apple/android assets. Keep references that resolve
   to existing files in `public/` (the `logo-*.svg`). Do NOT create binary
   assets. If a favicon is needed, point it at an existing svg logo.
7. Leave `src/services/api/information.api.ts` untouched (its `listInformationVotes`
   / `listInformationEffects` helpers are used in W7).

**Acceptance criteria:**
- No file under `src/` imports any removed module; `grep -r "HelloWorld\|TheWelcome\|WelcomeItem\|stores/counter\|views/MediaView" src` returns nothing.
- `index.html` references only assets that exist in `public/`.
- All web verification commands pass.

**Verify:** the common web commands above.

---

## W2 — Design-system foundation  (FE-U7..U13, U15 primitives)

**Goal:** real token scales, fixed theming, dark-mode toggle, shared primitives.

**Files to edit:** `src/styles/variables.scss`, `src/styles/colors.scss`,
`src/styles/main.scss`, `index.html`, `src/components/layout/TheHeader.vue`,
`src/plugins/font-awesome.plugin.ts` (register a moon/sun icon if used for the
toggle).
**Files to add:** `src/composables/useTheme.ts`, and under
`src/components/common/`: `AppCard.vue`, `AppButton.vue`, `StatusMessage.vue`,
`AppSpinner.vue`, `AppSkeleton.vue`, `EmptyState.vue`, plus `__tests__` for each.
You may repurpose `src/components/layout/CenterMessage.vue` into `StatusMessage.vue`
(then remove `CenterMessage.vue` and update imports).

**Steps (in order):**
1. `variables.scss`: add the spacing scale, typography scale, and the three
   breakpoints from "Global pre-made decisions". Export both SCSS variables/maps
   and `:root` CSS custom properties (the SCSS `additionalData` already injects
   this file globally — keep it valid SCSS).
2. `colors.scss`: keep the existing `@media (prefers-color-scheme: dark)` block as
   the default, AND add explicit overrides `:root[data-theme="dark"] { ... }` and
   `:root[data-theme="light"] { ... }` that set the same `--color-*` vars so an
   explicit choice wins over the OS. Remove the commented-out `box-sizing` block;
   add a real global reset `*, *::before, *::after { box-sizing: border-box; }`.
   Define `--section-gap: var(--space-6);` (or remove all `var(--section-gap)`
   usages — grep first).
3. `main.scss`: set the body font stack to the system stack from the decisions;
   keep Ubuntu only for the logo/wordmark and `h1`–`h3`. Replace the Vue-green
   global link color with `--color-primary` tokens. Replace any `1024px` literal
   with the `$breakpoint-large` token.
4. `index.html`: ensure the loaded Google Font (Ubuntu) matches step 3; do not
   add Inter.
5. Add `src/composables/useTheme.ts` implementing the `data-theme` mechanism
   (read `localStorage` `infotrem-theme`; fall back to `matchMedia`; expose
   `theme`, `toggleTheme()`, and an init that sets the attribute on load). Call
   the init in `src/main.ts`.
6. Add a theme-toggle button to `TheHeader.vue` (icon button, `aria-label`,
   `:focus-visible`). Register any new FontAwesome icon in the plugin first.
7. Build the primitives, each tiny, scoped, token-driven, typed props:
   - `AppCard.vue`: slot-based card chrome (border/radius/background/padding from
     tokens). Use it as the shared replacement for duplicated card styling.
   - `AppButton.vue`: variants `primary | secondary | ghost | danger`, `:disabled`,
     `:focus-visible` outline. (May wrap/replace `input/ButtonFlat.vue`; if you
     keep `ButtonFlat`, at least add `:focus-visible`.)
   - `StatusMessage.vue`: props `state: 'loading' | 'empty' | 'error'`,
     `message?`, optional retry slot/emit; shows `AppSpinner` when loading.
   - `AppSpinner.vue`, `AppSkeleton.vue`: pure CSS, no deps.
   - `EmptyState.vue`: icon + title + optional action slot.
8. Add Vitest unit tests for each primitive (render + prop variants).

**Acceptance criteria:**
- `data-theme` toggling visibly switches colors and persists across reload.
- No `var(--section-gap)` or `1024px` literal remains undefined/inconsistent.
- New primitives exist with tests; all web verification commands pass.

**Verify:** the common web commands above.

---

## W3 — Responsive app shell + navigation  (FE-U1..U6, FE-U14, FE-G10) — needs W2

**Goal:** responsive header/drawer/profile, complete role-aware nav, a11y.

**Files to edit:** `src/App.vue`, `src/components/layout/TheHeader.vue`,
`src/components/layout/SideMenu.vue`, `src/components/layout/ProfileToolbar.vue`,
`src/components/layout/ProfileCollapseCard.vue`, `src/services/menu.service.ts`,
`src/components/input/TextInput.vue` (search-icon wiring if needed).

**Steps (in order):**
1. Header (`TheHeader.vue`): make it responsive. Below `$breakpoint-medium`,
   collapse the search into an icon that opens a search field (inline expand or a
   simple row below the bar). Use spacing/z-index tokens (replace the hardcoded
   `999` with `$z-index-d`, remove the `margin:0 50px`). Ensure the magnifying-
   glass control actually triggers the same search as Enter (wire the
   `ButtonFlat`/`TextInput` click to the submit handler).
2. Drawer (`SideMenu.vue` + `App.vue`): add a semi-transparent backdrop behind
   the open drawer; clicking the backdrop, pressing Escape, or navigating to a new
   route closes it (`watch` the route, add a `keydown.esc` listener). Use z-index
   tokens. At `>= $breakpoint-large` you may keep it as a persistent left sidebar;
   otherwise it is an overlay. Remove the `100vw` full-bleed on mobile in favor of
   a max-width drawer (e.g. `min(85vw, 320px)`).
3. Profile panel (`App.vue` / `ProfileCollapseCard.vue`): replace
   `left: calc(100% - 250px)` with a right-anchored, width-constrained panel that
   fits small screens (`right:0; width:min(90vw,300px)`); make header offsets
   token-based, not hardcoded `60px` (define `--header-height` and reuse).
4. Navigation (`menu.service.ts` + `SideMenu.vue`): add links to Feed, Media,
   Albums, Map, Search, Companies, Manufacturers, Locations, Routes, Rolling
   stock, Upload media, Account (`/me`), Change password (`/me/password`). Add
   admin links (`/admin/resources/...`, `/admin/operations`) shown only when the
   auth store reports staff/admin. Fix the "Material Rodante" parent that has
   `path: null` (give it a real target or make it a non-clickable group header).
   Wire the menu search to filter the menu items locally, or remove the search
   input entirely (pick removal if filtering is non-trivial).
5. Accessibility pass on shell components: convert clickable `<div>`s (e.g. the
   profile toggle) to `<button>`; give icon-only controls `aria-label`; menu/
   profile `<a>` entries use `<router-link>`/`href`; add `:focus-visible` styles;
   remove the `:key="new Date().getTime()"` remount anti-pattern in
   `ProfileToolbar.vue`. Set `<html lang="pt-BR">` in `index.html`.

**Acceptance criteria:**
- At 360px, 720px, and 1280px widths the header, drawer, and profile panel are
  usable and do not overflow (verify by reading CSS; Cypress optional).
- Drawer closes via backdrop, Escape, and route change.
- Nav shows the listed links; admin links only for staff/admin.
- All web verification commands pass; add/adjust component tests for drawer close
  behavior and role-gated nav.

**Verify:** the common web commands above.

---

## W4 — Responsive views + consistent async states  (FE-U6, FE-U15, FE-G9) — needs W2

**Goal:** every data view uses the shared primitives for loading/empty/error and
is responsive; add pagination.

**Files to edit:** all views under `src/views/` (public, auth, account, admin),
shared cards under `src/components/common/`. **Add:** `src/components/common/AppPagination.vue`.

**Steps (in order):**
1. Replace ad-hoc `<p>Loading…</p>` / error / empty strings in each data view
   with `StatusMessage` / `EmptyState` / `AppSpinner` from W2. Cover the views
   currently missing states: `AdminResourceView.vue` (add an `isLoading` around
   `loadItems`), `OperationsView.vue` (fetch health on mount, show spinner),
   `RegisterView.vue` (loading message), `MediaUploadView.vue` (upload progress
   message), and the feed/list/detail views.
2. Add responsive layout to views: wrap page content in a centered container with
   `max-width` and fluid padding using spacing tokens; make form widths fluid with
   a `max-width` cap; allow the search row (`SearchView.vue`) to wrap. Use
   `AppCard` for card chrome. Add `@media` rules at the standard breakpoints where
   a single-column layout needs adjusting (grids → 1 column on small screens).
3. Add `AppPagination.vue` (props `limit`, `offset`, `count`; emits page changes)
   and wire it into list views that currently hardcode `limit` (`ResourceListView`,
   `MediaListView`, `AlbumListView`, and any other list). Default page size 24.

**Acceptance criteria:**
- No data view renders a blank screen during fetch; each has loading + empty +
  error handling via the shared primitives.
- List views paginate via `AppPagination`.
- All web verification commands pass.

**Verify:** the common web commands above.

---

## W5 — Media & album visual experience  (FE-G2, FE-G6, FE-G11) — Wave 2

**Goal:** show real thumbnails/previews and human author/date text.

**Files to edit:** `src/views/public/MediaListView.vue`,
`src/views/public/MediaDetailView.vue`, `src/views/public/AlbumListView.vue`,
`src/views/public/AlbumDetailView.vue`, `src/components/feed/FeedItem.vue`,
`src/services/feed.service.ts`, `src/services/api/media.api.ts` (URL helpers).

**Steps (in order):**
1. Add a thumbnail/preview helper that builds an image URL from
   `thumbnail_filemgr_uuid` or the media raw/download route (reuse the existing
   raw-URL helper in `media.api.ts`). Handle missing/processing derivatives with a
   placeholder (the existing svg logo) and an `@error` fallback on `<img>`.
2. Media list + album list: render a thumbnail (with `alt`) alongside the existing
   text. Album list shows a cover (first media thumbnail if available).
3. Media detail: render an inline preview — `<img>` for images, `<video controls>`
   for videos — above the existing relation/comments sections. If
   `GET /media/:id/detail` (BE-19) exists, use it; otherwise use current relations.
4. Feed (`FeedItem.vue` + `feed.service.ts`): fix the hardcoded `'há 12 horas'` —
   format `created_at` with `Intl.RelativeTimeFormat`/`Intl.DateTimeFormat` (pt-BR).
   Resolve author display: if the row has an author name field use it, else show a
   neutral label (not a raw UUID).

**Acceptance criteria:**
- Lists and detail pages show images/video with graceful fallback for missing
  files; no raw UUIDs shown as author; feed dates are real formatted dates.
- All web verification commands pass; add a component test for the image-fallback
  behavior.

**Verify:** the common web commands above.

---

## W6 — Map visualization  (FE-G1) — Wave 2

**Goal:** render `/map` results on an actual interactive map.

**Files:** `src/views/public/MapView.vue`; add `leaflet` to `package.json`.

**Steps (in order):**
1. `corepack yarn add leaflet` and `corepack yarn add -D @types/leaflet`. Import
   Leaflet CSS in the view or `main.ts`. Lazy-load the map code so it is not in the
   initial bundle (dynamic `import('leaflet')` inside `onMounted`, or a route-level
   async chunk).
2. Replace the lat/lng form + card list with a Leaflet map: initialize a map,
   compute `width`/`height` from the container (viewport-aware, not hardcoded
   1280×720), and fetch `/map` for the current viewport bounds. On `moveend`/`zoomend`,
   refetch with the new bounds.
3. Add markers for returned items; clicking a marker navigates to the entity using
   the existing entity-routing helper (`src/services/.../entity-routing.ts`). Keep
   a small list/legend for accessibility.
4. Keep the bundle lightweight: only import the Leaflet pieces you use.

**Acceptance criteria:**
- `/map` shows an interactive map with markers; panning/zooming refetches; marker
  click routes to the entity.
- `leaflet` is lazy-loaded (not in the main entry chunk — verify in build output).
- All web verification commands pass; add a Cypress intercept smoke for map render
  + marker navigation.

**Verify:** the common web commands above.

---

## W7 — Domain depth + threaded comments  (FE-G3, G4, G5, G6, G7, G8) — Wave 2, consumes B3

**Goal:** nested comment threads, vote read-back, richer domain pages, name
resolution, missing nested configs, lookup pickers.

**Files to edit:** `src/components/CommentSection.vue`,
`src/views/public/ResourceDetailView.vue`,
`src/views/public/RouteSectionDetailView.vue`, the `*SummaryCard.vue` components,
`src/views/account/ProfileView.vue`, `src/views/account/MediaUploadView.vue`,
`src/services/api/information.api.ts` (consume the unused helpers).

**Steps (in order):**
1. Threaded comments (`CommentSection.vue`): render replies as nested visual
   threads (indent children under parents using the `replies_to_id` relationship)
   instead of the `Em resposta a {id}` text. Limit nesting depth (e.g. 3) and
   collapse deeper replies.
2. Information votes read-back: in `ResourceDetailView.vue`, call
   `listInformationVotes` (or `GET /information/:id/summary` from BE-18 if present)
   to show vote totals and the current user's vote; reflect create/remove.
3. Name resolution (FE-G6): in `RollingStockSummaryCard.vue`,
   `RouteSectionLocationSummaryCard.vue`, etc., resolve referenced IDs to names.
   Prefer the BE-14..BE-17 summary endpoints when available; otherwise fetch the
   referenced row by id and show its name with a graceful fallback to the id.
4. Richer domain views: improve `RouteSectionDetailView.vue` and add real
   nested-section config (in `ResourceDetailView`'s relation config) for
   locomotives, freight cars, passenger cars, non-revenue cars, and
   sigo-regionals. Reconcile the shallow `/resources/media|albums/:id` path with
   the rich `/media/:id` and `/albums/:id` pages (redirect the generic resource
   route for `media`/`albums` to the dedicated pages, or render the same rich
   component).
5. Lookup pickers (FE-G8): in `ProfileView.vue` replace raw `city_id`/`state_id`
   text inputs with select/typeahead pickers backed by the states/cities resource
   endpoints; in `MediaUploadView.vue` replace the raw `location_id` text input
   with a location picker. Show human labels, submit ids.

**Acceptance criteria:**
- Replies render as indented threads; vote totals + current user's vote are
  visible and update on action; summary cards show names not bare UUIDs; the
  listed resource types have nested config; profile/upload use pickers.
- All web verification commands pass; add component/unit tests for threading,
  vote read-back, and id→name resolution.

**Verify:** the common web commands above. If a BE-3 summary endpoint is not yet
available, compose existing nested calls and note the fallback in your report.

---

## W8 — Web test depth + live E2E layer  (FE-G12) — Wave 3

**Goal:** cover the new flows; optional live-integration layer; contract check.

**Files:** `cypress/e2e/*`, `src/**/__tests__/*`, optionally a small contract test.

**Steps (in order):**
1. Add Cypress intercept specs for the W5 (media previews), W6 (map), and W7
   (threaded comments, votes) flows, matching the existing intercept-fixture style.
2. Add an OPTIONAL live-integration spec set (guarded by an env flag) that runs
   against a seeded local/userver API; keep the default suite intercept-based and
   deterministic.
3. Add a lightweight contract check comparing the frontend resource registry
   against the backend route/doc inventory where stable (extend the existing
   entity-routing spec rather than building a whole framework).

**Acceptance criteria:**
- New flows have intercept specs; default suite stays deterministic; all web
  verification commands pass (`test:unit`); Cypress specs compile.

**Verify:** the common web commands above, plus `corepack yarn cypress run` if the
environment supports it (report if it cannot run headless).

---

# Backend workstreams

## B1 — Correctness & security  (BE-1..BE-10) — Wave 0

**Goal:** fix the high/medium correctness and security issues; add tests.

**Files (per tag):**
- BE-1: `internal/controllers/routes/domain_contact.go`,
  `internal/services/contact_service.go`,
  `internal/controllers/routes/domain_mount.go`
- BE-2: `internal/controllers/routes/domain_social_summary.go`
- BE-3: `internal/services/me_service.go`
- BE-4: `internal/infrastructure/repositories/user_repo.go`
- BE-5: `internal/authn/gin.go`
- BE-7/8/9: `crud_handlers.go`, `domain_me.go`,
  `domain_information_effects.go`, `domain_information_votes.go`,
  `auth_controller.go`, `internal/store/rows.go`, `internal/store/crud.go`,
  `lib/db.go`, `lib/logger.go`, `internal/services/auth_service.go`
- BE-10: `internal/controllers/routes/domain_information_effects.go` (comment only)

**Steps (in order):**
1. **BE-1 (decided: require auth).** Move `POST /contact` behind the same
   required-auth middleware used by other authenticated routes in
   `domain_mount.go`. In the handler, read the user id from the authenticated
   context (the same source other authed handlers use), ignore/forbid any
   `user_id` in the body, and pass the context user id to the service. Update
   `contact_service.go` so it no longer trusts a client-supplied id. Add a test
   asserting (a) anonymous → 401 and (b) the stored message is attributed to the
   token's user, not a body-supplied id.
2. **BE-2.** In `domain_social_summary.go`, before computing counts, verify the
   parent row (album/comment/media) exists and is visible using the existing
   store/visibility helpers; return 404 when it does not (mirror sibling CRUD's
   `requireParentRow` behavior). Add a test for the 404 path.
3. **BE-3.** In `me_service.go`, stop discarding the post-`PatchProfile` read
   error; return it (wrapped) so a failed read surfaces instead of an empty
   profile. Add/adjust a test.
4. **BE-4.** In `user_repo.go`, change `ExistsByEmail`/`EnsureByEmail` to accept
   and use `ctx` via the `*Context` sqlx methods (`GetContext`, `ExecContext`,
   etc.). Update callers if signatures change.
5. **BE-5 (decided behavior).** In `authn/gin.go` `OptionalTokenMiddleware`: if
   resolving a present token hits a DB error, do NOT abort the whole request with
   503. Instead treat the request as unauthenticated and continue (optional-auth
   routes proceed anonymously). Routes that strictly require auth must still fail
   via the required-auth middleware (which can 401/503 appropriately). Add a test
   that a DB error on optional auth does not 503 a public GET.
6. **BE-7/8/9.** Stop ignoring errors where it hides failures: check
   `io.ReadAll(c.Request.Body)` and return 400 on read error; check
   `RowsAffected()`; check the zap `config.Build()` error; handle the auth/email
   type assertions defensively. Do not change behavior beyond surfacing errors.
   For `lib/db.go`'s `panic` on `sqlx.Open` failure, prefer returning an error up
   the Fx wiring if feasible; if that is too invasive, leave it and note it.
7. **BE-10.** Fix the inaccurate comment near the information-effect delete
   handler (it does call `enforceOwnerOrStaff`).

**Acceptance criteria:** all api verification commands pass; new tests for
BE-1/BE-2/BE-3/BE-5 exist and pass; no behavior change beyond the described
fixes. Do NOT do BE-11/BE-12 (indexes) here.

**Verify:** the common api commands above.

---

## B4 — Ops / config cleanup  (BE-20..BE-24) — Wave 0

**Files:** `internal/services/health_service.go`,
`internal/controllers/routes/health_controller.go`, `.env.template`,
`lib/env.go`, `docker-compose.yml`, `lib/sentry.go`,
`internal/controllers/middlewares/sentry.go`, `.gitignore`.

**Steps (in order):**
1. **BE-20.** Add a Postgres ping to `/health`: inject the DB handle into the
   health service, `PingContext` with a short timeout, and add a `database`/`db`
   status field to the JSON. Keep existing fields (timestamp) for backward
   compatibility; return 200 when healthy. (Decide whether DB-down → 503 or 200
   with `db:"down"`; choose **200 with a `db` status field** to avoid breaking the
   container healthcheck contract, and note it.)
2. **BE-21.** Make `.env.template` and `lib/env.go` consistent: bind
   `USERVER_AUTH_SYSTEM_CREATION_TOKEN`, `USERVER_AUTH_USER`,
   `USERVER_AUTH_PASSWORD`, and `FIXTURES_DIR` in `NewEnv()` (viper) since
   setup/fixtures need them; keep the template documenting them. If a value is
   intentionally script-only (not read by the Go binary), move it to a clearly
   labeled section in the template instead of binding it.
3. **BE-22 (decided: Postgres 18).** Update `docker-compose.yml` to the same
   Postgres major version as CI (18).
4. **BE-23.** Register the Gin Sentry middleware only when Sentry is actually
   initialized (i.e. not on `ENVIRONMENT=local`). Guard the middleware
   registration with the same condition `lib/sentry.go` uses to skip `Init`.
5. **BE-24.** Confirm `unit.out` is covered by `.gitignore` (it is); do not commit
   it. No code change unless the ignore rule is missing.

**Acceptance criteria:** all api verification commands pass; `/health` reflects DB
reachability; no `.env.template`↔viper drift; compose uses PG 18.

**Verify:** the common api commands above, plus (optional)
`make -C ../ integration-smoke` from root if services are running.

---

## B2 — Search scalability + indexes  (BE-6, BE-11, BE-12) — Wave 1

**Files:** add migration pair `migrations/000002_search_and_fk_indexes.up.sql` +
`.down.sql`; `internal/services/search_service.go` and/or `lib/db.go` for the pool.

**Steps (in order):**
1. New additive migration `000002_*`:
   - `CREATE EXTENSION IF NOT EXISTS pg_trgm;`
   - Add GIN trigram indexes (`USING gin (col gin_trgm_ops)`) on the text columns
     used by the global ILIKE search (see `internal/store/search_text.go` /
     `search_query.go` for the exact columns per entity).
   - Add the missing parent-FK btree indexes listed in BE-12
     (`location_information.location_id`, `company_information.company_id`,
     `manufacturer_information.manufacturer_id`, `information_effect.information_id`,
     `information_vote.information_id`, `sigo_series_information.information_id`,
     `album_comment.album_id`, `locomotive.rolling_stock_id`,
     `locomotive.design_id`, `company_paint_scheme.company_id`).
   - `.down.sql` drops exactly what `.up.sql` created (extension drop optional).
2. **BE-6.** Reconcile search fan-out vs pool: either bound the parallel search
   concurrency (e.g. an `errgroup` with `SetLimit`) to ≤ pool size, or raise
   `SetMaxOpenConns` in `lib/db.go` above the number of parallel search queries.
   Choose **bounding the errgroup** (safer for the DB) and note the limit.
3. Verify the migration applies cleanly to an empty DB and the down reverts it
   (run against `TEST_DATABASE_URL` if available; otherwise report it was not run).

**Acceptance criteria:** migration up/down are valid SQL and additive; search
concurrency no longer exceeds the pool; api verification commands pass.

**Verify:** the common api commands above, plus the migration smoke if a test DB
is available.

---

## B3 — Aggregate-read endpoints  (BE-14..BE-19) — Wave 1, unblocks W7 data

**Goal:** add summary/tree endpoints to remove frontend N+1; public vote aggregate.

**Pattern to follow (match existing aggregates like map/search):** define a port
interface in `internal/domain/ports`, an implementation in `internal/services`,
a narrow `Querier` in `internal/store`, a handler in
`internal/controllers/routes/`, and mount it in `domain_mount.go` with
`authn.LoggedInOrReadOnly()` (same as other read routes). Reuse table policies /
redaction. Add tests using the narrow `Querier` interface.

**Endpoints to add:**
- BE-14 `GET /locations/:id/summary` — location + information + track-gauges +
  paths (+ map coords).
- BE-15 `GET /companies/:id/summary` — company + information + paint-schemes.
- BE-16 `GET /rolling-stock/:id/summary` — rolling stock + typed car row + information + media links.
- BE-17 `GET /routes/:id/tree` — sections + section locations + km markers + paths in one response.
- BE-18 `GET /information/:id/summary` — effects list + **public** vote aggregate
  (sum/count, and current user's vote when authenticated). This is the one W7
  consumes for FE-G4.
- BE-19 `GET /media/:id/detail` and `GET /albums/:id/detail` — images/videos/
  documents/rolling-stock tags/comment counts (beyond social-summary).

**Steps:** implement smallest-first (BE-18 first since W7 needs it), each with a
handler test. Keep responses snake_case and consistent with existing row shapes
(return nested arrays keyed by relation name). Add OpenAPI/route coverage if the
docs generation requires registration.

**Acceptance criteria:** each endpoint returns the documented composite shape with
a single request; missing parent → 404; api verification commands pass; tests
added. If time-boxed, prioritize BE-18, BE-14, BE-16, BE-17 (the ones W7 uses).

**Verify:** the common api commands above.

---

## B5 — Test coverage  (Wave 1, paired)

**Goal:** add the missing unit/handler/store tests; prioritize code touched by
B1/B2/B3.

**Targets (from backend-improvements.md §D):** services `contact_service.go`,
`email_validation_service.go`, `me_service.go`; handlers `domain_album.go`,
`domain_album_comments.go`, `domain_media_comments.go`,
`domain_information_effects.go`, `domain_social_summary.go`, `auth_controller.go`;
store `album_comment.go`, `entity.go`, `table_policy.go`; infra `user_repo.go`;
authn `resolver.go`, `gin.go`; seed `schema_infer.go`.

**Steps:** follow the existing test style (stub the narrow `Querier`/service
interfaces). Cover happy path + at least one error/edge path per target. Do not
require a live DB for unit tests.

**Acceptance criteria:** new `_test.go` files compile and pass under
`go test ./...`; meaningful coverage added for the listed targets.

**Verify:** the common api commands above; report the coverage delta if easy.

---

# Subagent dispatch briefs (copy-paste, self-contained)

Dispatch one web subagent and one api subagent per wave, in parallel. Use the
matching brief below; it is self-contained so a fast/cheap model can execute it.

### Wave 0 — web (W1 → W2)
> Repo: edit ONLY `/home/fconstantino/dev/infotrem/infotrem-web`. Read
> `_docs/engineering/standards.md`, `_docs/engineering/frontend-gaps.md`, and the
> W1+W2 sections of `_docs/engineering/implementation-plan.md`; follow them
> exactly, including the "Rules for the executing model" and "Global pre-made
> decisions". Implement W1 then W2. Do NOT git commit/push. Run the common web
> verification commands and fix what you break. Report files changed, tags done,
> commands + pass/fail, and blockers.

### Wave 0 — api (B1 → B4)
> Repo: edit ONLY `/home/fconstantino/dev/infotrem/infotrem-api`. Read
> `_docs/engineering/standards.md`, `_docs/engineering/backend-improvements.md`,
> and the B1+B4 sections of the plan; follow them exactly. Implement B1 then B4.
> Do NOT git commit/push. Run the common api verification commands. Report files
> changed, BE-* tags done, commands + pass/fail (note DB-dependent skips), and
> blockers.

### Wave 1 — web (W3 → W4)  /  api (B2 → B3 → B5)
Same shape, pointing at the W3+W4 (web) and B2+B3+B5 (api) sections.

### Wave 2 — web (W5 → W6 → W7)
Same shape, pointing at the W5+W6+W7 sections. Note: W7 prefers the B3 summary
endpoints; if absent, compose nested calls and say so.

### Wave 3 — web (W8)
Same shape, pointing at the W8 section.

## Sequencing summary

1. Wave 0: web `W1→W2` ∥ api `B1→B4`.
2. Wave 1: web `W3→W4` ∥ api `B2→B3→B5`.
3. Wave 2: web `W5→W6→W7`.
4. Wave 3: web `W8`.

Keep changes in the working tree (no commits). After each wave, update the tag
tables in `frontend-gaps.md` / `backend-improvements.md` so the next agent sees an
accurate picture.
