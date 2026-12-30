# Roadmap: database, routes and requests, accounts and API

Compared with Laravel Rust (https://laravel.com/rust/docs/) on 2026-12-28. Work top to bottom. Tick a box only when it is built, tested and documented. "Blood cannot" is a valid result: write why next to the item and move on.

## Settled choices (change here if you disagree)

- PostgreSQL alongside SQLite, tested against a throwaway local database. No MySQL.
- Keep `migrate:rollback`.
- Keep the signed cookie session and the hand-written route table; add to them.
- Validation stays rule calls unless a derive prototype clearly works.
- CSRF stays token based. Password change and reset keep revoking API tokens.
- Breaking changes are fine; say so in README.md.
- Not in scope: Inertia and single-page-app support, streaming, domain routing, social login, MySQL, polymorphic relations, read replicas, full-text and vector search.

## 1. Security
- [x] Email verification requires the matching signed-in user
- [x] Emails are trimmed and lowercased
- [x] Turning two-factor off ends other sessions
- [x] Password reset removes `user_sessions` rows
- [x] Rate limiter and sign-in counter are atomic
- [x] Per-client limits on sign-in, register and forgot (`pkg/http` does not expose the peer address, so these need `APP_TRUST_PROXY=true` behind a proxy)

## 2. Database
- [x] Transactions: documented, used in multi-write paths and seeding
- [x] Column types (boolean, date, timestamps), nullable and default, in schema builder and generator
- [x] PostgreSQL through `sql.pg` (`too_many` and `take_login_attempt` need a lock or serializable transaction there)
- [x] Alter, index and drop in the schema builder; `make:migration`; `migrate:fresh`
- [x] `find_or_fail`, parent accessors (belongs-to), has-one
- [x] Eager loading and `with_count`
- [x] Pivot `sync` and `toggle`, extra pivot columns
- [x] Numbered and cursor pagination, child lists paged
- [x] Factories (states, count, parents), named seeders, database assertions for tests
- [x] Query helpers (where, order, aggregates, upsert), scopes
- [x] Model hooks and soft deletes

## 3. Routes and requests
- [x] Route middleware applies to `/api/` routes; routes can opt out of CSRF (webhooks)
- [x] Session key-value and flash; redirect back and intended; `_method`; trim input
- [x] Errors with a status (`abort`), 422, JSON errors for API clients
- [x] Missing validation rules (exists, same, numeric bounds, uuid, conditional) and custom messages
- [x] Optional and wildcard parameters, route model binding (binding: `viewable`/`changeable`/`deletable` lookups; injecting models into handler arguments -- Blood cannot: no reflection)
- [x] Partial and nested resources, redirect and fallback routes, `route:list`
- [x] After-response middleware and middleware parameters ("after" runs before the response is sent, as in Laravel Rust)
- [x] Absolute URLs, query strings, signed URLs, typed URL functions from the generator
- [x] Request helpers (query, JSON), downloads, cache headers, CORS
- [x] Prototype a typed input derive; adopt it only if it works (adopted: `@derive(marrow.Input)`)

## 4. Accounts and API
- [x] Abilities and policies with deny messages and 404 hiding
- [x] API authentication as route middleware; `Created`, `NoContent`, per-field 422
- [x] Token page: list, revoke one, `last_used_at`, pruning
- [x] Token scopes
- [x] Token sign-in for mobile apps, including two-factor
- [x] Password confirmation; intended redirect after sign-in
- [x] Rate limit middleware with `Retry-After` and `X-RateLimit` headers
- [x] Recovery codes can be regenerated; QR code for two-factor
- [x] Account deletion; rehash passwords on sign-in; check a reset link before showing the form
- [x] Authentication events
- [x] Generator can create API routes for a resource

## 5. Layout and ideas from laravel/rust-framework (MIT, studied at v0.7.0)

Ideas and folder names need no notice. If code is copied or closely adapted, add their MIT notice as `marrow/LICENSE-laravel.md`.

- [x] After the parallel branches are merged, in its own commit: group `marrow/` into core, database, http, validation, auth, cache, queue, workflow, schedule, notifications, console, testing. One package and one namespace, so no code changes.
- [x] Same commit, `starter/`: routes/api, http/middleware/app, http/errors, console/commands, console/schedule, jobs/handle. Update the READMEs; upgrading apps must delete `vendor/marrow/` first.

Take along when building the items above: an `Access` result for policies, one place that renders errors by status, a quota result from the rate limiter, explicit transaction handles, a token `Scopes` enum, typed schema columns per database.

## 6. More missing features found there

- [ ] Trusted proxies and hosts; body size limits and timeouts per route -- trusted hosts and body limits done; per-route timeouts and a proxy address list: Blood cannot (no such route policy, no peer address)
- [x] App key rotation, encrypted columns, encrypted session cookie
- [x] Jobs sent after commit; retries with backoff, unique jobs, chains and batches
- [x] Scheduler overlap protection and cache locks
- [x] Request IDs, structured logging, debug error page, graceful shutdown
- [x] Mail and queue fakes for tests; typed console arguments and prompts
- [x] HTML mail layouts and attachments

## 7. Caching, prebuilding and islands (asked for on 2026-12-28)

**Needs another look (2026-12-28): the current state of islands and caching is not liked. Review it together before ticking anything here or putting it into main.**

Since then the code has a version of most of this (see [Caching and public pages](README.md#caching-and-public-pages), [Prebuild and prefetch](README.md#prebuild-and-prefetch) and [Islands](README.md#islands)). The boxes stay unticked until that review.

What was wrong: the home page and generated pages are not cached, so the first thing a visitor sees can be slow. Required:

- [ ] The home page is served from cache or prebuilt, for guests and signed-in users; name, flash and owner buttons are filled in per request
- [ ] Generated resource pages cache their shared parts (records, counts) the same way, with no hand-written public version
- [ ] Warm at startup and at deploy, so the first visitor after a start does not build the page
- [ ] After a change, rebuild without making a visitor wait where showing the old page briefly is safe; never for a user's own change
- [ ] Measure first-request and repeat-request time for the home page

Rule: cache or prebuild only what is provably the same for every visitor. When in doubt, don't. A response with a session, CSRF token, cookie, flash or signed-in user is never stored.

- [ ] Static assets: fingerprinted file names with long cache headers; ETag and 304 for the rest
- [ ] Page cache for public pages, cleared when the data behind them changes
- [ ] Prebuild static pages at deploy time (`marrow build`)
- [ ] Preload hints and prefetch of likely next pages (never for signed-in or changing requests)
- [ ] Islands: opt-in build step, loader, `'wasm-unsafe-eval'` only where used, one example
- [ ] Keyed list updates and virtual scrolling (not tested yet)

## 8. Concurrency (asked for on 2026-12-28; before any benchmark)

Check how laravel/rust-framework does it first (`src/foundation/connections.rs`, `crates/database/src/db/`). First prove that Blood's server functions behave as their signatures suggest, then measure.

- [x] SQLite: write-ahead mode, busy timeout, `synchronous = NORMAL`
- [x] Several serving threads (`http.serve_sharded_until`, `WEB_THREADS`); scheduler on one thread; page cache and rate limits correct across threads
- [ ] Password hashing and other slow work off the serving threads (`http.WorkerPool`) -- Blood cannot: `sql.Db` is not shareable, so a worker pool cannot serve App routes (from signatures and docs, not compiled). Many serving threads soften the effect.
- [x] Async work inside a request: a small helper over `std.tasks` (scope, all, race, cancellation, `PoolTasks`), deterministic in tests
- [x] Connection limit, header and body time limits, clean shutdown
First run (2026-12-29, provisional, `../bench`): ahead on the database page, level on writes, behind on sign-in (about half), JSON and no keep-alive. Sign-in figures here and below predate the stronger password hash and compare against a lower bcrypt cost: measure again (`../bench/README.md`).

- [x] Cap concurrent password hashes (limits memory; did not raise sign-in throughput)
- [ ] No keep-alive: every thread wakes per accept (confirmed) -- Blood cannot: the accept loop is in `pkg/http`. Tune `WEB_THREADS`.
- [x] Profile the JSON endpoint and write p99 (no cheap fix in Marrow)
- [x] Rerun on mains power (`dd699d3`): ahead on page, database page and responsiveness during sign-ins; level on JSON with several load processes; behind on sign-in (55-60%), writes (~60%) and no keep-alive (~65%)
- [ ] Writes -- Blood cannot (for now): chosen 2026-12-29 to sync like Laravel Rust, but `bsqlite` flushes checkpoints harder and a project cannot override it. Report upstream; durability settings left as they are.
- [ ] Performance target (set 2026-12-28): match or beat Laravel Rust on the same app and data. Benchmark, profile, fix the biggest cost, repeat; where Blood cannot get there, record why and by how much
- [ ] Benchmark against Laravel PHP (needs a go-ahead for the downloads); Laravel Rust is measured in `../bench`

## Choices to check (made while you were away)

- API tokens from the page or mobile sign-in do not expire unless an expiry is chosen; a route without `scope:` accepts any token; a mobile sign-in that names no scopes gets full access.
