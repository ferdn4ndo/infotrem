# Standards

These standards are derived from the existing code and the submodule
`AGENTS.md` files. Follow them so the work in
[`implementation-plan.md`](./implementation-plan.md) stays consistent.

## Frontend (`infotrem-web`)

### Stack & runtime

- Vue 3 `<script setup lang="ts">` SFCs. Pinia for state, Vue Router for routing.
- Node `>=26 <27`. CI uses Node 26.x. Local verification can fail on older Node.
- Lean dependency policy: runtime deps today are Vue, Pinia, Router, FontAwesome
  only. Adding a dependency must be justified (a map library is the one expected
  new runtime dep — prefer a lightweight one such as Leaflet/MapLibre).

### Imports & structure

- Use `@/` (or `~/`) for `src` imports; avoid long relative paths across feature
  folders.
- Views in `src/views/{public,auth,account,admin}`. Reusable UI in
  `src/components/{layout,common,feed,input,table}`. Services in
  `src/services/{http,api}`. Shared types in `src/types/{api,domain}` exported
  with `export type`.
- Components call **services**, never `fetch` or mock data directly. Keep service
  calls async even for static data so swapping to HTTP is non-disruptive.

### Styling

- SCSS, scoped per component unless intentionally global.
- BEM-like naming: `ComponentName-Element`, `ComponentName--modifier`.
- Use the design tokens in `src/styles/`:
  - `colors.scss`: palette SCSS vars + semantic `--color-*` CSS vars with a
    `prefers-color-scheme: dark` block.
  - `variables.scss`: breakpoints (`$breakpoint-medium: 720px`,
    `$breakpoint-large: 1080px`) and z-index tokens (`$z-index-a`..`$z-index-e`).
  - `main.scss`: global base type/body.
- **Token rule (new):** do not hardcode spacing, font sizes, breakpoints, or
  z-index. Use scale tokens. (The spacing/type scale is introduced in workstream
  W2; until then, reuse existing tokens and avoid inventing magic numbers.)
- FontAwesome: register each icon individually in
  `src/plugins/font-awesome.plugin.ts` before use. Do not pull whole icon sets.

### Accessibility

- Interactive elements are `<button>`/`<a href>`, not clickable `<div>`s.
- Icon-only controls need `aria-label`. Provide `:focus-visible` styling.
- Keep `alt` on meaningful images; decorative icons get `aria-hidden`.
- Document `lang` should match UI copy (UI copy is Portuguese).

### Async UX

- Every data view shows consistent loading, empty, and error states. Prefer a
  shared status/skeleton component over ad-hoc `<p>` strings (introduced in W2).

### Testing

- Vitest unit tests mock the HTTP client at the service boundary; cover mappers,
  store transitions, route guards, and component behavior.
- Cypress default suite uses `cy.intercept` fixtures (deterministic CI). Live
  seeded specs are an optional layer.
- Run `type-check`, `lint`, `test`, `build` for logic/dependency changes.

## Backend (`infotrem-api`)

### Stack & structure

- Go + Gin, module `github.com/ferdn4ndo/infotrem-api`. Fx wiring, Cobra commands
  (`app:serve`, `migrate:up|down`, `fixtures:load`), zap logging, Sentry.
- Domain ports in `internal/domain/ports`; implementations in
  `internal/services`; store in `internal/store` with narrow `Querier`
  interfaces (mockable). Routes in `internal/controllers/routes`.

### Conventions

- Add new routes to `domain_mount.go`; new writable tables/columns go through the
  allowlists in `domain_allowlists.go` → `table_policy.go`.
- Always propagate `context.Context` into DB calls (use `…Context` sqlx methods).
- Do not ignore errors from `io.ReadAll`, `RowsAffected`, type assertions, or
  post-write reads. Surface them.
- SQL identifiers go through `validateTable` / `QuoteIdent`; dynamic `ORDER BY`
  must stay allowlisted; ILIKE fragments escape via `internal/sqllike`.
- Redact sensitive columns via `table_policy.go` (`RedactRow`).
- Tables are `snake_case`; fixture YAML `model:` is the table name.

### Testing

- `go test ./...` (`make -C infotrem-api unit-test`). Keep services testable via
  the narrow `Querier` interfaces; add handler/service tests alongside new code.
- Destructive migration/fixture/search smoke tests run against
  `TEST_DATABASE_URL` in a separate CI job.

### Migrations

- Single baseline `000001_initial_schema` applies to an empty DB. New schema
  changes are additive migrations (`000002_*`, …) with matching `down`.

### Ops hygiene

- Never commit generated artifacts: `node_modules`, `dist`, `coverage`, Go build
  outputs, `unit.out`, local `.env`, Cypress screenshots/videos.
- Keep `.env.template` in sync with what `lib/env.go` (viper) actually binds.
- Do not create temp files inside the repo; use the OS temp dir.

## Git / PR workflow

- Web changes land in `infotrem-web`; API changes in `infotrem-api`; root changes
  (docs, orchestration) in the root repo. Keep commits per submodule separate.
- Per workstream: branch, implement, run the workstream's verification, open a PR
  in the owning submodule. Do not commit unless asked.
