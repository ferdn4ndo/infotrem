# Frontend Gaps (`infotrem-web`)

Verified against source. All API service modules are wired to the real backend;
the gaps below were **product depth, UX, responsiveness, and hygiene**, not
missing endpoint access. Items are tagged (`FE-G#` functional, `FE-U#` UI/UX,
`FE-H#` hygiene).

## Status — DELIVERED (kept as the audit record)

These gaps were implemented across Waves 0–3 (see
[`implementation-plan.md`](./implementation-plan.md)). The tables below are
retained as the original audit; current state:

- **Done:** `FE-H1`–`FE-H8` (hygiene); `FE-U1`–`FE-U15` (responsive shell +
  navigation, design tokens, dark-mode toggle, shared primitives, consistent
  loading/empty/error states, accessibility, pagination); `FE-G1`–`FE-G11`
  (map widget, media/album previews, threaded comments, vote read-back, domain
  depth + name resolution, nested resource configs, profile/upload pickers,
  feed dates).
- **Intentionally deferred / carried by other work:** `FE-H9` (the unused
  `information.api.ts` helpers are now consumed by the vote read-back, closing
  the item).
- **Partial (environment-limited):** `FE-G12` — Vitest unit/contract coverage
  and deterministic Cypress intercept specs for the new flows were added, but
  the Cypress **headless run** could not execute in the build environment
  (missing system lib `libnspr4.so`). Run `corepack yarn test:e2e` in an
  environment with the Cypress system dependencies to exercise them.
- Verification at delivery: `type-check`, `lint`, `test` (67 passing), and
  `build` all green.

**Round 2:** a follow-up audit found leftovers and polish items (dead PWA icon
refs in `manifest.json`/`browserconfig.xml`, a stale `map-submit` Cypress
assertion, async race / unhandled-rejection patterns, fallbacks that mask
contract failures, unused `AppSkeleton`, English entity labels, raw profile
labels, bundle splitting). These are planned as `R2-W#` in
[`followup-plan.md`](./followup-plan.md).

## A. Hygiene / dead code (`FE-H`)

| ID | Item | Location |
| --- | --- | --- |
| FE-H1 | Vue starter leftovers, unused in the app shell | `components/HelloWorld.vue`, `TheWelcome.vue`, `WelcomeItem.vue`, `components/icons/Icon*.vue`, `components/__tests__/HelloWorld.spec.ts` |
| FE-H2 | Unused Pinia starter store | `stores/counter.ts` |
| FE-H3 | `AboutView.vue` is starter stub text ("This is an about page") | `views/AboutView.vue`, route `/about` |
| FE-H4 | Orphan, unrouted feed duplicate without loading/error states | `views/MediaView.vue` |
| FE-H5 | `console.log` debug + placeholder `msg="Foo"` prop in shell | `App.vue` (L18, L22, L29), `layout/TheHeader.vue` (L28, L33), `layout/SideMenu.vue` (L12, L16–17) |
| FE-H6 | Unused FontAwesome packages installed (`free-brands`, `free-regular`) — never imported | `package.json` L30–31 |
| FE-H7 | Missing `public/` assets: manifest/favicon/browserconfig reference many `.png`/`.ico` files that do not exist → 404s; manifest `name` is generic `"App"`; stray `vuetify-logo.svg` | `index.html` L12–26, `public/manifest.json`, `public/` |
| FE-H8 | `CenterMessage.vue` unused, with commented-out `HelloWorld` import; references undefined `var(--section-gap)` | `components/layout/CenterMessage.vue` |
| FE-H9 | Unused service helpers (`listInformationVotes`, `listInformationEffects` not consumed by views) | `services/api/information.api.ts` |

## B. Functional gaps (`FE-G`)

| ID | Item | Location / detail |
| --- | --- | --- |
| FE-G1 | **Map has no map widget** — `/map` only renders a lat/lng form + card list; hardcoded `width:1280,height:720`; not viewport-aware | `views/public/MapView.vue` L29–95 |
| FE-G2 | **No media/album visual previews** — list and detail render text `EntityCard`s; `thumbnail_filemgr_uuid` and raw URL not used for inline image/video/cover | `MediaListView.vue`, `MediaDetailView.vue` L256–377, `AlbumListView.vue`, `AlbumDetailView.vue` |
| FE-G3 | **Flat comments, not threaded** — replies show `Em resposta a {id}` text instead of nested visual threads | `components/CommentSection.vue` L247–249 |
| FE-G4 | **Information votes have no read-back** — votes can be created but totals / current-user vote are never shown (`listInformationVotes` unused) | `views/public/ResourceDetailView.vue` L221–235 |
| FE-G5 | **No dedicated/rich domain pages** for rolling stock, route sections, path points, location histories; rendered as generic detail + summary cards. No "history" UI anywhere | `RouteSectionDetailView.vue`, `components/common/*SummaryCard.vue` |
| FE-G6 | **IDs shown instead of names** in summary cards and feed author | `RollingStockSummaryCard.vue` L34–38, `RouteSectionLocationSummaryCard.vue` L29–30, `feed.service.ts` L87 |
| FE-G7 | **Generic resource detail missing nested configs** for locomotives, freight/passenger/non-revenue cars, sigo-regionals; `/resources/media|albums/:id` is shallow (no `CommentSection`, likes are create-only with no counts/unlike) | `ResourceDetailView.vue` L268–281 |
| FE-G8 | **Profile uses raw UUID fields** (`city_id`, `state_id`) as text inputs with raw field-key labels; no pickers | `views/account/ProfileView.vue` L67–69; `MediaUploadView.vue` L138–140 (`location_id` raw text) |
| FE-G9 | **No pagination UI** on any list view; hardcoded `limit` 50/100 | `ResourceListView.vue`, `MediaListView.vue`, etc. |
| FE-G10 | **Incomplete navigation** — side menu lacks links to rolling stock, routes, locations, admin, upload, account/password; "Material Rodante" parent has `path: null` (no-op); menu search only `console.log`s | `services/menu.service.ts` L22–32, `layout/SideMenu.vue` L11–12; header search-icon click may not fire search (`TheHeader.vue` L69–78 vs `TextInput`/`ButtonFlat`) |
| FE-G11 | **Feed date hardcoded** as `'há 12 horas'`; `// ToDo: process date` | `components/feed/FeedItem.vue` L11–12 |
| FE-G12 | No live-integration Cypress layer; no frontend-registry-vs-backend contract test (only entity-routing spec) | `cypress/e2e/*` |

## C. UI / UX / responsiveness gaps (`FE-U`)

Overall judgment: **lightweight: strong**; **modern: partial**; **responsive:
weak**. Only 11 of 49 `.vue` files use any `@media` rule.

### Responsive shell

| ID | Item | Location |
| --- | --- | --- |
| FE-U1 | Header not responsive — search uses `flex:1; margin:0 50px`, no breakpoints; hamburger/logo/search/profile crowd a 60px row on phones | `layout/TheHeader.vue` L90–140 |
| FE-U2 | Drawer has no dismiss UX (no backdrop, outside-click, route-change close, or Escape); same overlay behavior at all sizes; full `100vw` on mobile | `App.vue` L8/L16–18/L36–38, `SideMenu.vue` L80–94 |
| FE-U3 | Profile panel positioned `left: calc(100% - 250px)` with no width/right/breakpoint — overflow risk on narrow viewports | `App.vue` L91–96 |
| FE-U4 | Fixed header offsets (`margin-top:60px`, `top:60px`) not responsive | `App.vue` L84–95 |
| FE-U5 | Hardcoded z-index (`999`, `99`) bypasses tokens | `TheHeader.vue` L106, `SideMenu.vue` L90 |
| FE-U6 | No breakpoint handling in essentially all views (public/auth/account/admin) and most shared components | see audit list; e.g. `Search/Map/Media*/Album*/Resource*/Contact/Login/Register/Profile/Password/Upload` |

### Design system / theming

| ID | Item | Location |
| --- | --- | --- |
| FE-U7 | No spacing scale; ad-hoc paddings/margins everywhere | project-wide |
| FE-U8 | No typography scale; font sizes 10–20px scattered | project-wide |
| FE-U9 | Breakpoint inconsistency — some files use `1024px` while tokens are `720`/`1080` | `main.scss` L55, starter views |
| FE-U10 | Dark mode follows OS only; no in-app toggle / `data-theme` | `colors.scss` L82–111, `TheHeader.vue` L37–43 |
| FE-U11 | Font mismatch — body prefers Inter but only Ubuntu 700 is loaded | `index.html` L27–29 vs `main.scss` L15–27 |
| FE-U12 | Legacy Vue-green link color, not token-based; commented-out `box-sizing` reset; undefined `--section-gap` | `main.scss` L42–52, `colors.scss` L113–119 |

### Consistency / a11y / states

| ID | Item | Location |
| --- | --- | --- |
| FE-U13 | Duplicated profile + card chrome styles; no shared card primitive | `ProfileToolbar.vue` / `ProfileCollapseCard.vue`, multiple `*Card.vue` |
| FE-U14 | No `aria-label`s anywhere; clickable `<div>` profile toggle; `<a>` without `href` in menus; no `:focus-visible` (except `TextInput`); `lang="en"` with PT copy; remount anti-pattern `:key="new Date().getTime()"` | `ProfileToolbar.vue` L31/L49, `SideMenu.vue` L49–71, `index.html` L2 |
| FE-U15 | No spinner/skeleton/shared status component; loading/empty/error are ad-hoc `<p>` strings and missing entirely in `AdminResourceView`, `OperationsView` (manual health), `RegisterView`, `MediaView`, upload progress | `AdminResourceView.vue` L53–63, `OperationsView.vue` L35–39, etc. |

### Bundle / build

| ID | Item | Location |
| --- | --- | --- |
| FE-U16 | No `manualChunks`, compression, or bundle analysis; `HomeView`/`FeedView` eagerly imported | `vite.config.ts`, `router/index.ts` L2–3 |

## Priority read

- **Foundational (unblocks the rest):** design tokens + shared primitives
  (FE-U7/U8/U9/U10/U11/U12/U13/U15), responsive shell (FE-U1–U5), hygiene
  (FE-H*).
- **High product value:** map widget (FE-G1), media/album previews (FE-G2),
  threaded comments (FE-G3), navigation (FE-G10), pagination (FE-G9).
- **Domain depth:** FE-G4/G5/G6/G7/G8.
