# Parity with Laravel Rust

Marrow follows [Laravel Rust](https://laravel.com/rust/docs/) (beta). This lists every page of its documentation and where Marrow stands. **Marrow is not at parity**: it covers the core of a server-rendered CRUD app.

- **Done**: works and is tested (narrower than Laravel's).
- **Partial**: the basic case only; the gap is named.
- **Blood**: use Blood or its packages directly; Marrow adds nothing.
- **No**: not there.

The behaviour was compared from Laravel's documentation, much of it from page summaries, not from its source. The model and relationship pages would not load.

## Getting started and architecture

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Installation | Done | `marrow new` |
| Directory structure | Done | same folders |
| Configuration | Partial | environment and `.env`; no config files |
| Development | Partial | `blood run`, `blood test`; no watcher |
| Request lifecycle | Partial | one application layer, `app.blood` |
| Service container | Blood | `provide` and `needs` |
| Context, The prelude, Upgrading, Deployment | No | |

## The basics

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Routing | Partial | resource and plain routes; no groups or named routes |
| Handlers | Partial | plain functions; arguments are not injected |
| Middleware | Partial | fixed: CSRF, sign-in routes, security headers, log; no per-route list |
| Requests | Partial | urlencoded and multipart forms; one file per field |
| Validation | Partial | presence, length, email, confirmed, one of, integer; written as calls |
| Responses | Partial | pages, redirects, 404/500; JSON comes from `pkg/http` |
| URL generation | No | paths are written by hand |
| Session | Partial | signed cookie only: readable, about 1.8 KB, cannot be revoked on the server |
| Cookies | Blood | `http.Cookie` |
| CSRF | Done | |
| Error handling | Partial | 404, 403, 429, 500 pages; no custom handler |
| Logging | Partial | one line per request on stderr |
| Tracing | Blood | `pkg/otel` |

## Frontend

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Views, Templates | Partial | `html"..."` functions, escaped; no template files |
| Head metadata | No | title only |
| Inertia | No | |

## Digging deeper

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Console | Partial | fixed commands; no user-defined ones; `marrow make:resource` |
| Cache | Partial | database driver only |
| Queues | Partial | database queue, three tries, one handler file; no batches or chains |
| Task scheduling | Partial | `schedule:run` from cron, every-N-minutes |
| Rate limiting | Partial | sign-in only, by email |
| Static files | Done | `public/` |
| File storage | Partial | local disk uploads up to 5 MB, fixed types; call `marrow.remove_upload` when a record drops its file |
| HTTP client | Blood | `pkg/http` |
| WebSockets | Blood | `pkg/http` |
| Concurrency and tasks, Processes | Blood | |
| Broadcasting, Events, Feature flags, Localization, Package development, Workflows | No | |

## Database and models

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Database | Partial | SQLite only |
| Query builder | Partial | `sql"..."` and `sql.Table`; no fluent builder |
| Pagination | Partial | `marrow.paging`; generated pages do not use it yet |
| Migrations | Partial | forward only, SQL strings, `migrate`, `migrate:status` |
| Seeding | Partial | `db:seed` |
| Schema builder, Redis | No | `pkg/redis` exists |
| Models | Partial | structs with `find`, `update`, `delete` |
| Relationships | Partial | `post:references` gives a checked foreign key that cascades; has-many queries are written by hand |
| Factories, Search | No | |

## Security

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Authentication | Partial | register, sign in, sign out; no remember-me |
| Hashing | Done | Argon2id |
| Authorization | Partial | only a record's owner may change it; no roles or policies |
| Two-factor, API authentication, Email verification, Password reset, Social login | No | |
| Encryption | Blood | `std.crypto` |

## Communication, AI, utilities, testing

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Mail | Partial | written to stderr; nothing is delivered |
| Notifications, Slack, SMS, AI SDK | No | |
| Dates and time, Strings | Blood | `std.time`, `std.text` |
| Lottery | No | |
| Testing | Partial | `guest_headers`, `acting_as`, `headers_after`, `body_text` |

## Before putting an app online

- Blood is pre-alpha and its cryptography (including the Argon2 and cookie signing used here) is unaudited.
- Serve it behind an HTTPS proxy and set `APP_HTTPS=true`; the server itself listens on localhost.
- The sign-in limit is per email, so someone can lock another person out for a minute, and many emails can still be tried.
