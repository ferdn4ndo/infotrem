# Backend Improvements (`infotrem-api`)

Verified by static analysis of source on `main`. Severities reflect production
impact. Items are tagged (`BE-#`). No SQL-injection path was found (identifiers
go through `validateTable`/`QuoteIdent`; ILIKE escapes via `internal/sqllike`;
`ORDER BY` is allowlisted).

## Status — DELIVERED (kept as the audit record)

Implemented across Waves 0–1 (see
[`implementation-plan.md`](./implementation-plan.md)). Current state:

- **Done:** `BE-1`–`BE-10` (correctness/security: authed `/contact`,
  social-summary 404, surfaced errors, ctx propagation, resilient optional auth);
  `BE-20`–`BE-24` (DB-pinging `/health`, env/viper reconciliation, Postgres 18,
  Sentry middleware gating); `BE-6`/`BE-11`/`BE-12` (bounded search fan-out +
  additive migration `000002_search_and_fk_indexes` adding `pg_trgm` GIN indexes
  and parent-FK btree indexes); `BE-14`/`BE-15`/`BE-16`/`BE-17`/`BE-18`
  (aggregate-read endpoints: `/locations|companies|rolling-stock/:id/summary`,
  `/routes/:id/tree`, `/information/:id/summary` with public vote aggregate);
  `BE-D` test coverage for the touched services/handlers/store/authn.
- **`BE-19` now DONE (Round 2):** `GET /media/:id/detail` and
  `GET /albums/:id/detail` ship as set-based, bounded aggregate endpoints (no
  N+1), with anonymous `album_media` visibility filtering and 404 on missing
  parent. The frontend does not consume them yet (documented follow-up).
- **Migrations consolidated (Round 2):** since there is no deployed DB, the
  `000002_search_and_fk_indexes` DDL plus the missing trigram indexes
  (`rolling_stock.sigo_number`, `sigo_series_information.sigo_start_number`/
  `_end_number`) were merged into the single `000001_initial_schema` baseline and
  the `000002` files deleted, restoring the single-baseline invariant. Live
  `migrate:up` smoke is still gated on `TEST_DATABASE_URL` (skips without a DB).
- Verification at delivery: `go build`, `go vet`, and `go test ./...` all green;
  `gofmt` clean (DB-backed migration/search smoke skipped without a live DB).

**Round 2/3 — DELIVERED:** the follow-up audit findings were all addressed:
`GetRouteTree` N+1 eliminated (set-based), nested aggregate arrays bounded,
`respondAggregate` now logs detail + returns a generic 500 (no raw error leak),
service/store/handler/migration tests added, the missing trigram indexes added
(folded into the baseline), and the `gencoreschema` tool repointed away from the
conflicting `000002_core_schema` path to `migrations/_generated/`. `BE-7`/`BE-9`
ignored-error sites (register + album/media comment body reads, `lib/db.go`
panic → returned error, outbound auth body read) are fixed. `BE-8` was already
fixed (`ParsePagination` uses `strconv.Atoi`). See
[`followup-plan.md`](./followup-plan.md) for the per-item record.

## A. Bugs / correctness & security

| ID | Sev | Item | Location |
| --- | --- | --- | --- |
| BE-1 | **High** | `POST /contact` is unauthenticated and trusts a caller-supplied `user_id` — impersonation/spam attribution. Either require auth and derive the user from the token, or verify ownership. | `services/contact_service.go` L24–40, `routes/domain_contact.go` L16–37, `domain_mount.go` L312 |
| BE-2 | Med | `…/social-summary` returns **200** with zero counts for a non-existent/invisible parent instead of **404** (unlike sibling CRUD). Add a parent-existence/visibility check. | `routes/domain_social_summary.go` L52–84 |
| BE-3 | Med | After `PatchProfile`, the post-update read error is ignored (`row, _ := …`) — a successful PATCH can return an empty/partial profile. | `services/me_service.go` L41–43 |
| BE-4 | Med | `ExistsByEmail` / `EnsureByEmail` drop `ctx` and use non-context sqlx calls — login/register ignore cancellation/timeouts. | `infrastructure/repositories/user_repo.go` L23–57 |
| BE-5 | Med | `OptionalTokenMiddleware` aborts with **503** for *all* routes on any DB error while resolving a non-empty `Authorization`, blocking otherwise-public GETs during transient DB issues. | `authn/gin.go` L14–18 |
| BE-6 | Med | Global search fans out ~30 parallel queries but the pool is `SetMaxOpenConns(20)` — searches queue under load. Bound concurrency or raise the pool. | `services/search_service.go` L67–121, `lib/db.go` L50 |
| BE-7 | Low | Ignored `io.ReadAll(c.Request.Body)` errors across handlers (body read failure looks like empty JSON). | `crud_handlers.go` L253/L284, `domain_me.go` L40, `domain_information_effects.go` L83, `domain_information_votes.go` L149, `auth_controller.go` L51 |
| BE-8 | Resolved | Already fixed in the codebase: `ParsePagination` uses `strconv.Atoi` with proper error handling (bad `limit`/`offset` no longer silently default). No action needed. | `store/rows.go` |
| BE-9 | Low | `RowsAffected()` errors ignored on delete paths; `sqlx.Open` failure `panic`s; zap `config.Build()` error ignored; several auth/email type assertions ignored. | `store/crud.go` L73/L117, `lib/db.go` L44–48, `lib/logger.go` L154, `services/auth_service.go` L124–127 |
| BE-10 | Low | Stale comment: information-effect DELETE says "no owner check" but `handleInformationEffectDelete` does call `enforceOwnerOrStaff`. Fix the comment. | `domain_information_effects.go` L16–20 vs L117–119 |

### Auth notes (verified, not necessarily bugs)

- Resolver accepts both `Token` and `Bearer` (permissive scheme mixing) —
  `authn/resolver.go` L28–29.
- `POST /register` and `GET /email-validation/check/...` are intentionally public
  but unrate-limited; email-check reveals user existence (404 vs success).
- `POST /email-validation/resend` rotates the hash only; the Go service does not
  send mail (`domain_email.go` L53).
- Redaction is limited to `user` (`password`, `email_validation_hash`) and
  `user_token` (`token`) — `store/table_policy.go`.

## B. Schema / migrations / indexes

| ID | Sev | Item | Location |
| --- | --- | --- | --- |
| BE-11 | High (at scale) | No `pg_trgm` / GIN / tsvector indexes on the text columns used by global `ILIKE '%…%'` search — leading-wildcard scans seq-scan per entity type. | `migrations/000001_initial_schema.up.sql` L712–753, `store/search_text.go` L31–37, `search_query.go` |
| BE-12 | Med | Missing parent-FK indexes on heavily joined/listed tables: `location_information.location_id`, `company_information.company_id`, `manufacturer_information.manufacturer_id`, `information_effect.information_id`, `information_vote.information_id`, `sigo_series_information.information_id`, `album_comment.album_id`, `locomotive.rolling_stock_id`/`design_id`, `company_paint_scheme.company_id`. | same migration; map join `map_query.go` L63–64 |
| BE-13 | Low | Geo and social/reaction indexes are present (`location_center_idx`, `path_point_geo_idx`, reaction indexes). | migration L712–753 |

Fixes land as additive migration(s) `000002_*` with matching `down`.

## C. Missing / shallow endpoints & aggregate-read opportunities

Shallow/operational by design today: `mail` (CRUD only, no dispatch), FileMgr
storage discovery (no list endpoint), email resend (hash only), reactions
(per-user rows; summaries only for album/comment/media), `/locomotives` (flat
CRUD, no nested tree), deep railway nesting (each level separate CRUD).

Aggregate-read endpoints that would remove frontend N+1 and enable the rich
domain pages in [`frontend-gaps.md`](./frontend-gaps.md) (FE-G5/G7):

| ID | Endpoint | Why |
| --- | --- | --- |
| BE-14 | `GET /locations/:id/summary` | location + information + track-gauges + paths (+ map coords) |
| BE-15 | `GET /companies/:id/summary` | company + information + paint-schemes |
| BE-16 | `GET /rolling-stock/:id/summary` | rolling stock + typed car row + information + media links |
| BE-17 | `GET /routes/:id/tree` (or `/summary`) | sections + section locations + km markers + paths in one call (currently 4+ nested lists) |
| BE-18 | `GET /information/:id/summary` | effects list + **public vote aggregate** (sum/count); votes list is currently auth-only/per-user — also unblocks FE-G4 |
| BE-19 | `GET /media/:id/detail` / `GET /albums/:id/detail` | images/videos/documents/rolling-stock tags/comment counts (beyond social-summary) |

## D. Test coverage gaps

39 `*_test.go` files exist (strong on search, map, CRUD, register, auth stub,
seed, health). Missing dedicated tests:

- Services: `contact_service.go`, `email_validation_service.go`,
  `me_service.go` (only indirect via stubs).
- Handlers: `domain_album.go`, `domain_album_comments.go`,
  `domain_media_comments.go`, `domain_information_effects.go`,
  `domain_social_summary.go`, `auth_controller.go`.
- Store/infra: `store/album_comment.go`, `entity.go`, `table_policy.go`,
  `infrastructure/repositories/user_repo.go`, `authn/resolver.go`, `authn/gin.go`,
  `seed/schema_infer.go`.
- Integration: only `health_integration_test.go` beyond the DB/migration/search
  smoke job.

Add tests alongside the fixes above (BE-1/BE-2/BE-3 should ship with tests).

## E. Ops / config / cleanup

| ID | Sev | Item | Location |
| --- | --- | --- | --- |
| BE-20 | Med | `GET /health` returns a timestamp only — no Postgres ping; container can report healthy while DB is down. | `services/health_service.go` L15–18, `health_controller.go` L22–23 |
| BE-21 | Med | `.env.template` documents `USERVER_AUTH_SYSTEM_CREATION_TOKEN`/`USERVER_AUTH_USER`/`USERVER_AUTH_PASSWORD` and `FIXTURES_DIR`, but `NewEnv()` (viper) does not bind several of them — config drift. | `.env.template` L33–39 vs `lib/env.go` L40–55 |
| BE-22 | Low | Postgres version skew: `docker-compose.yml` uses 16; CI uses 18. | `docker-compose.yml` L26 |
| BE-23 | Low | Sentry `Init` skipped on `ENVIRONMENT=local`, but the Gin Sentry middleware is always registered with `Repanic: true`. | `lib/sentry.go`, `middlewares/sentry.go` |
| BE-24 | Low | `unit.out` (~170 KB) is local coverage output; correctly `.gitignore`d — ensure it is never committed. | `infotrem-api/unit.out` |

## Performance summary

- Search: ~30 concurrent ILIKE queries vs pool 20, no trigram indexes → worst
  case CPU/IO heavy (BE-6, BE-11). Escaping is correct.
- Map: 4 parallel bounded queries with geo indexes and `LIMIT 500` — reasonable.
- CRUD: default limit 100, max 1000; no max-offset cap.
