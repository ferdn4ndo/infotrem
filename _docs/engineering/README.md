# InfoTrem Engineering Docs

This folder is the agent-facing knowledge base for the InfoTrem product. It came
from a full audit of both submodules (`infotrem-web` and `infotrem-api`), and the
audited gaps have since been implemented across Waves 0–3 (see the status banners
in each doc). It now serves as the current-state reference and the template for
future planning.

Read these in order:

1. [`architecture-and-integration.md`](./architecture-and-integration.md) — How
   the pieces fit together: repos, runtime, auth, FileMgr, web↔api integration,
   and the current delivered state.
2. [`standards.md`](./standards.md) — Coding, styling, and testing standards for
   both submodules (including the design tokens and shared primitives). Read
   before writing code.
3. [`frontend-gaps.md`](./frontend-gaps.md) — The `infotrem-web` audit with a
   DELIVERED status banner; per-tag (`FE-*`) record of what was implemented and
   what is carried over.
4. [`backend-improvements.md`](./backend-improvements.md) — The `infotrem-api`
   audit with a DELIVERED status banner; per-tag (`BE-*`) record plus carry-over
   (deferred `BE-19`, applying migration `000002` to a live DB).
5. [`implementation-plan.md`](./implementation-plan.md) — The build record:
   waves, dependencies, exact per-workstream steps, and the dispatch briefs used.
6. [`followup-plan.md`](./followup-plan.md) — Round-2 (post-delivery) audit
   findings turned into a prescriptive, **Codex-runnable** plan with explicit
   subagent dispatch briefs (tags `R2-W#` / `R2-B#`).
7. [`ui-completion-plan.md`](./ui-completion-plan.md) — Full backend-feature UI
   coverage: upgrade the generic resource framework to first-class CRUD +
   nested-relation management, add bespoke summary-backed pages, and bring full
   test/a11y/responsive coverage (waves `UI-1`…`UI-4`).

A later **security + pairing + a11y hardening round** then locked down
authorization and anonymous data exposure, paired the remaining backend
capabilities to the UI, and polished accessibility/design. Its outcomes are
folded into [`architecture-and-integration.md`](./architecture-and-integration.md)
and the submodule docs rather than a separate plan file.

## Relationship to other docs

- The parent [`_docs/`](../) folder holds the general high-level docs
  (architecture, development, production, integration-testing, data-ingestion).
- Each submodule also has its own `docs/` and `AGENTS.md`; this folder indexes
  the cross-cutting current-state and standards picture.
- The earlier `frontend-backend-parity.md` roadmap was fully implemented and has
  been removed; this folder is its successor.

## Status

Delivered and verified: web `type-check` + `lint` + `test` (~164 passing across
~54 spec files) + `build` + Cypress TS compile; api `go build` + `go vet` +
`go test ./...` + `gofmt` clean. Findings were verified against source; keep
these docs in sync when behavior changes.
