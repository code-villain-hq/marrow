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
- [ ] Rate limiter and sign-in counter are atomic
- [ ] Per-client limits on sign-in, register and forgot (first check whether `pkg/http` exposes the peer address)

## 2. Database
- [ ] Transactions: documented, used in multi-write paths and seeding
- [ ] Column types (boolean, date, timestamps), nullable and default, in schema builder and generator
- [ ] PostgreSQL through `sql.pg`
- [ ] Alter, index and drop in the schema builder; `make:migration`; `migrate:fresh`
- [ ] `find_or_fail`, parent accessors (belongs-to), has-one
- [ ] Eager loading and `with_count`
- [ ] Pivot `sync` and `toggle`, extra pivot columns
- [ ] Numbered and cursor pagination, child lists paged
- [ ] Factories (states, count, parents), named seeders, database assertions for tests
- [ ] Query helpers (where, order, aggregates, upsert), scopes
- [ ] Model hooks and soft deletes

## 3. Routes and requests
- [ ] Route middleware applies to `/api/` routes; routes can opt out of CSRF (webhooks)
- [ ] Session key-value and flash; redirect back and intended; `_method`; trim input
- [ ] Errors with a status (`abort`), 422, JSON errors for API clients
- [ ] Missing validation rules (exists, same, numeric bounds, uuid, conditional) and custom messages
- [ ] Optional and wildcard parameters, route model binding
- [ ] Partial and nested resources, redirect and fallback routes, `route:list`
- [ ] After-response middleware and middleware parameters
- [ ] Absolute URLs, query strings, signed URLs, typed URL functions from the generator
- [ ] Request helpers (query, JSON), downloads, cache headers, CORS
- [ ] Prototype a typed input derive; adopt it only if it works

## 4. Accounts and API
- [ ] Abilities and policies with deny messages and 404 hiding
- [ ] API authentication as route middleware; `Created`, `NoContent`, per-field 422
- [ ] Token page: list, revoke one, `last_used_at`, pruning
- [ ] Token scopes
- [ ] Token sign-in for mobile apps, including two-factor
- [ ] Password confirmation; intended redirect after sign-in
- [ ] Rate limit middleware with `Retry-After` and `X-RateLimit` headers
- [ ] Recovery codes can be regenerated; QR code for two-factor
- [ ] Account deletion; rehash passwords on sign-in; check a reset link before showing the form
- [ ] Authentication events
- [ ] Generator can create API routes for a resource
