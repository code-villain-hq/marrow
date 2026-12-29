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
| Configuration | Partial | environment and `.env`, read into typed structs in `configuration/` with checked readers; no config files (TOML) |
| Development | Partial | `blood run`, `blood test`; no watcher |
| Request lifecycle | Partial | one application layer, `app.blood` |
| Service container | Blood | `provide` and `needs` |
| Deployment, Upgrading | Partial | [DEPLOY.md](DEPLOY.md); no release tooling |
| Context, The prelude | Blood | `provide` and `needs`; namespaces need no imports |

## The basics

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Routing | Partial | named resource and plain routes, partial, nested and shallow resources, redirect and fallback routes, groups, `_method` spoofing, `route:list`; `patch`, `options` and `any` routes (writes still need the CSRF token); parameter constraints (`constrain`, `where_number` and the rest, `where_in`; no global patterns); a terminal `*name` wildcard; optional `{name?}` parameters at the end; route model binding by generated code: `make:resource` handlers are given the record (by id only, no custom route keys), and answer 404 for one under another parent; hand-written routes call `viewable`, `changeable` or `deletable` and `marrow.child_of`; no generated nested routes or views, no single resources, redirects do not carry the query |
| Handlers | Partial | plain functions; arguments are not injected |
| Middleware | Partial | per-route and per-group, on web and `/api/` routes, run before the handler and again on the response before it is sent, with text parameters (`role:admin`); `without_middleware` to leave one off a route, and a global stack that runs on every request before routing; no typed parameters, groups or priority; CSRF, security headers and log are fixed |
| Requests | Partial | urlencoded and multipart forms, trimmed except passwords, one or several files per field; query string and typed JSON bodies; `Params.optional` and `Option` fields of `marrow.Input` read an empty field as no value (nothing converts JSON strings); no content negotiation beyond asking for JSON, no typed input structs |
| Validation | Partial | presence, length, email, url, date, alpha-dash, accepted, confirmed, same, different, one of, integer, boolean, timestamp, numeric bounds, between, field comparisons, date order, digits, letter case, prefixes, ip, json, uuid, exists, required if/unless/with/without, prohibited, unique with ignore and a condition, date formats (numeric directives), date_equals, timezone, multiple_of, decimal places, doesnt_start_with/end_with, contains/doesnt_contain, required_with_all/without_all/if_accepted/declined, the prohibited, accepted_if/declined, present and missing families, password strength (no breached list), current_password, `regex` and `not_regex` (never backtracks; no backreferences or lookaround beyond `(?!X)`); custom messages; written as calls; arrays and nested input by dot path (`min_items`, `max_items`, `distinct`, `allowed_keys`, `required_keys`, `within`); reusable `ValidationRule` types, `bail` and stop-on-first-failure; `@derive(marrow.Input)` reads a struct of `str`, `i64`, `bool`, optional, nested and list fields, with `min`, `max`, `email` and `url` on a field; `FormRequest` with `authorize`, `prepare` and `rules` through `validated` / `validated_with` (database rules go in the closure); no breached-password list, no `sometimes` method (use `Params.has`), no `after` hooks or wildcard rule paths |
| Responses | Partial | pages, redirects (back and to the intended page), error pages, JSON under `/api/` and for clients that ask, `created` and `no_content`; downloads of files and generated content; CORS as Laravel (any origin on `/api/`, without cookies); no streamed responses, inline file responses from disks only; `Host` limited to `APP_URL` and its subdomains; per-route body limits, no per-route timeouts; one trusted-proxy switch, no proxy address list |
| URL generation | Partial | `routes.url(name, args)` and `url_with` for a query string, `absolute_url`; `signed_url`, `temporary_signed_url` and `signed` middleware; typed URL functions for generated resources only, other names are checked at run time; `current_name` and `is_current` with `*` |
| Session | Partial | encrypted cookie (AES-256-GCM, about 1.8 KB) with text and JSON values, flash, `reflash`, `keep_flash` and `regenerate`; sign-ins are recorded on the server and can be ended at `/sessions` |
| Cookies | Blood | `http.Cookie` |
| CSRF | Done | token and same-origin check; a route can opt out, and then has no session |
| Error handling | Partial | `marrow.abort` with any status, 422 with per-field errors, JSON errors for API clients, your own 403, 404 and 500 pages in `http/errors.blood`; an `APP_DEBUG` page on this machine only, with no stack trace or request data; own error types with their own status, message, body and report text (`marrow.throw`); unhandled errors go to the app's report hook, and `dont_report` covers your own types only; panics and the built-in account routes' own 500s are not reported; no throttled reports |
| Logging | Partial | `std.Log` calls with a level setting and the request's or job's ID, one line per request with `X-Request-Id`, stderr and daily files, text or JSON; no other channels (syslog, Slack), no per-channel levels; app code adds text context to log lines (not the request summary line), carried to jobs only when asked |
| Tracing | Blood | `pkg/otel` |

## Frontend

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Views, Templates | Partial | `html"..."` functions, escaped; `public/app.css` restyles every page; the built-in auth, account, token, two-factor and notification pages take your own markup (`session.use_screens`), with CSRF fields added for you |
| Head metadata | Partial | title, description, canonical, Open Graph, Twitter cards, robots and JSON-LD on `Meta` and `PublicPage`; prefetch and preload hints are added by themselves; no site-wide defaults, title template, icons, feeds or resolving of relative image paths |
| Cache headers middleware | Done | `cache_headers` per route with ETag; stricter than Laravel: never for a request with a session cookie or token |
| Islands (not in Laravel Rust) | Partial | `marrow make:island`, Blood compiled to WebAssembly |
| Inertia | No | skipped: needs your decision on a JavaScript framework and build tool |

## Digging deeper

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Console | Partial | your own commands in `console/commands.blood`, arguments typed through `marrow.Input`, and a `marrow.signature` that writes a command's help and refuses unknown options (no short or repeated options), `list`, `help <command>` and `--help` for built-ins, progress bars, calling one command from another (in a process of its own), `ask`, `confirm`, `choice` and hidden `secret` prompts, text tables, `key:generate` (prints only), `make:command`, `make:job`, `make:mail`, `make:policy` (a named ability), `make:middleware`, `make:test` and `make:seeder`; no multiselect or search prompts, colours, verbosity, spinners, isolatable commands or signal traps; `marrow make:resource` (with `api` for JSON API routes) |
| Cache | Partial | database driver: put, get, add, pull, has, touch, forget, increment, decrement, many, put_many, flush, key-prefix handles, `cache:clear` (keeps locks) and `cache:prune`, typed JSON values and `remember` (its closure cannot fail), owner locks with refresh and hand-over, `cache_flexible` (the refreshing caller waits), a per-request memo and `once` values, a `CacheStore` service with database and memory layers, your own drivers and a memory failover (the `cache_*` functions, locks and limits stay on the database); no Redis store, app-wide prefix setting or automatic pruning; an in-memory page cache for public routes, used by the home page and generated resources and warmed at startup |
| Queues | Partial | database queue, tries and backoff per job, unique jobs, chains, batches, sent only after commit, `queue:failed`, `queue:retry` (all or by id), `queue:forget`, `queue:flush` and `queue:prune-failed`; graceful stop on SIGINT and SIGTERM, `queue:restart`, `--max-jobs` and `--max-time`, named queues in priority order (`--queue=high,default`), timeouts per job or per worker (a limited job runs in its own process and is killed there); release, delete and fail from inside a job, rate-limit and without-overlapping middleware, `retry_for`, `max_exceptions`, a hook after each run (none for jobs failed without running), `queue:prune-batches`; one handler file, one connection, no custom middleware types, a cancelled batch's jobs still run |
| Task scheduling | Partial | `schedule:run` from cron or `schedule:work`, `schedule:list`; cron expressions, sub-minute repeats, named time zones with daylight saving or a fixed offset, time windows, skip conditions, environments, overlap locks, `on_one_server`, before and after hooks, output to a file, pings, declared jobs, commands and programs; repeats run one after another, and there is no emailed output, `schedule:test` or `schedule:interrupt` |
| Rate limiting | Partial | `throttle:<max>[,<minutes>[,<bucket>]]` route middleware with `Retry-After` and `X-RateLimit-*` headers, sliding window; guests share one count without a trusted proxy; atomic on SQLite and, under an advisory lock, on PostgreSQL; sign-in by email, API by account, `marrow.too_many` for your own, with remaining and clear; named limiters (`named_throttle`) with several limits per second to per day, by client or key; sign-in, register and forgot by client address behind a trusted proxy only |
| Static files | Done | `public/`, content-fingerprinted links, `ETag` and `304`; `ASSET_URL` moves pages' asset links to another host and `asset_url` builds one |
| File storage | Partial | local disks (put, get, exists, delete, list, download, copy, move, size, last-modified, append, prepend, directories), named disks, a test fake (`std.sys.MemFs` and disk assertions), uploads with your own size limit and types (6 MB a request), types sniffed from content, `image`, `mimes`, `extensions` and `dimensions` rules, `store_as`, public and private disks with URLs, sandboxed inline responses, temporary signed download links; call `marrow.remove_upload` when a record drops its file. No cloud drivers, streaming, per-file visibility or upload URLs |
| HTTP client | Blood | `pkg/http` |
| WebSockets | Blood | `pkg/http` |
| Concurrency and tasks, Processes | Partial | requests are served on several threads with connection and time limits; `std.tasks` and `marrow.together` run work beside each other, only as far as threads are spare; no async, so hashing and queries hold their thread |
| Feature flags | Partial | on or off for everyone (`feature:on`, `feature:off`), and text or on/off values per user or other scope, resolved once and kept (`feature_value`, `activate_feature`, `set_feature_everyone`, `feature:purge`); route middleware (all, any, or redirect) and test fakes; flags are names in calls, not declared, so there is no eager loading or sharing with pages |
| Localization | Partial | `lang/<locale>.txt` or `.json` and `Accept-Language`; placeholders and plural forms; validation errors and flash messages of built-in and generated forms are translated once `SessionConfig.languages` is set, with a fallback language. Built-in auth, account, token, two-factor and notification pages and `abort_page` are translated; sign-in emails and `Languages.t` for the app's own; translated 403, 404 and 500 pages; `.txt` and flat or nested JSON files; `session.set_locale` kept in the session and on the account. No plural objects in JSON, no `lang:publish`, public pages are not translated |
| Events | Partial | variants of an app enum with listeners registered by name (`events/listeners.blood`), run in order or queued with their own delay, tries, backoff and queue; a failure stops the rest; fakes for all, some or all but some events. Listeners are named, as Blood cannot store a function with effects; no discovery, subscribers, `should_queue` hook (leave the listener out of the list instead), queued listener `failed` hook or middleware, and no holding of unqueued listeners until a transaction commits. The sign-in pages record authentication events, which the app passes on itself |
| Workflows | Partial | runs with status, cancel, retry, sleep and signals on the queue; no fakes, child workflows or attributes |
| Broadcasting | Partial | public and `private-` channels over server-sent events (`serve_broadcasting`, `broadcast`, `broadcast_private`), private ones refused unless the app's `marrow.Channels` allows them, checked again per message and ended by signing out; sent after commit, from web and queue workers. No presence channels, WebSockets, Pusher or Echo protocol, broadcastable event classes, `toOthers`, client events, API-token streams or replay of missed messages |
| Package development | Blood | Blood packages; `bootstrap/providers.blood` takes a package's routes and commands, and the app calls its handlers |
| Service providers, ticks, embedded assets | Partial | `register` and `boot` hooks and in-process ticks in `bootstrap/providers.blood`; `embed` compiles `public/` and `lang/` into the binary, which writes them out at start; no `defer` after the response |

## Database and models

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Database | Partial | SQLite (default) and PostgreSQL, picked by `DB_CONNECTION` and `DB_URL`; SQL written for SQLite is rewritten for PostgreSQL, within [limits](README.md#postgresql); no MySQL, one connection per app, no read/write split, fixed pool of 10 |
| Query builder | Partial | `marrow.query` filters, sorts, limits, aggregates, inner, left, right and cross joins (a right join only as the first), bulk `update`, `delete` (soft-deleting where the query knows it) and `force_delete`, `insert_or_ignore`, `value`, `pluck`, `sole`, `when`, selected columns, distinct, union and union all, subqueries (where exists, where in, a query as a table), `chunk` and `chunk_by_id`, row locks on PostgreSQL, group by and having, `increment` and `decrement`, `marrow.upsert`, `first_or_create` and `update_or_create`, grouped conditions (`or_where`, `where_group`), date-part filters and JSON path conditions; column names are checked at run time; no bulk writes through joins, sorts or limits, no JSON contains or length |
| Transactions | Partial | `sql.tx_write` with `sql.InTx`; `marrow.transaction` retries deadlocks, serialization failures and busy databases and runs named work after the commit, `marrow.nested` for savepoints; used by password reset, account changes, two-factor, verification mail and seeding. The body returns a `Result` and after-commit work is named, not a closure (Blood); unqueued event listeners are still not held for the commit |
| Pagination | Partial | numbered (generated lists and child lists, 20 a page) and cursor (`make:resource .. cursor`, `Select.cursor_page` by `id`, `cursor_page_by` other columns); cursors are, as in Laravel, not signed; generated cursor lists go by `id`; generated APIs take a capped `per_page` and answer in Laravel's paginator shapes; web lists stay at 20 |
| Migrations | Partial | SQL strings or builders, `make:migration`, `migrate`, `migrate:status`, `migrate:rollback [--step=N]`, `migrate:reset` and `migrate:refresh [--step=N]` (`--force`) for creates, added columns, named constraints and renames (no hand-written `down`), `migrate:fresh --force` |
| Seeding | Partial | named seeders, `db:seed [name]`, in one transaction; with `APP_ENV=production` it, `migrate:rollback` and `queue:flush` ask or need `--force`; no calling one seeder from another once per run |
| Schema builder | Partial | create and alter tables; string, text, integer, big integer, float, binary, boolean, date, time, year, timestamp, decimal, JSON, UUID, ULID and enum; nullable, default, indexes, rename, drop, `change`; add and drop foreign keys (with delete and update actions), checks, unique and primary keys; `has_table`, `columns`, `indexes`, `foreign_keys`; no comments, collations or generated columns; `make:resource` takes `uuid` and `ulid` keys but no decimal, JSON or enum |
| Redis | Blood | `pkg/redis`; needs a Redis server, not tried |
| Models | Partial | structs with generated `find`, `find_or_fail` (404), `find_many`, `create`, `create_many`, `update`, `change` (partial update of the columns that differ, with `dirty`), `fresh`, `refresh`, `delete`; `saving`, `creating`, `created`, `updating`, `updated`, `saved`, `deleting`, `deleted` hooks (`creating` and `saving` cannot refuse), which stand for observers; `prunable` and `prune`, with no `model:prune` command; `uuid` and `ulid` columns filled on create, but generated resources keep integer primary keys; soft deletes with `restore` (with hooks), `force_delete`, `with_trashed` and `only_trashed`; local scopes are functions given to `Select.scope`; global scopes and soft deletes apply to every `Model.query()`, not to `marrow.query` or your own SQL; no model events, muting or soft-delete routes |
| Relationships | Partial | `post:references` gives a cascading foreign key, a parent accessor, has-many (has-one when `:unique`), a list on the parent page and a drop-down of parents in forms (every record, named by its first column that is not a reference); index pages load parents and child counts in one query each; `marrow make:pivot` gives many-to-many with attach, detach, sync and toggle, and extra pivot columns (nullable or defaulted) with update and read, and `sync_..._with` to set them while syncing (untyped column and value pairs; `attach` takes them typed). constrained eager loading (`load_by`, a limit per parent); generated `x_relation()` declarations and `load_xs` loaders, nested to any depth with `load_below`, one query per level; `where_pivot`/`order_by_pivot`; `references:touch` moves parents' `updated_at`; relationship values (`has_many`, `belongs_to`, `belongs_to_many`, `has_one_through`, `latest_of_many`, ...) give `has`/`where_has`/`has_count`, `with_count`/`sum`/`min`/`max`/`avg`/`exists` and eager loads, built from the related model's scoped query; generated `save_x`/`save_xs`/`associate_x`/`dissociate_x`, and `touch` on a query; no custom pivot models, pivot forms, `morph` relations, dotted `with("a.b")` names (each level is a call), and touching does not follow pivot links or bulk writes |
| Search | Partial | generated lists search their text columns |
| Factories | Partial | generated `Model.factory(count, owner)` and `factory_with(.., state)`, parents made for required references; sequences (`factory_each`), `has_<children>` on parents and a `factory_created` hook; no fake-data library, after-making hooks or pivot factories |

## Security

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Authentication | Partial | register, sign in, sign out, remember me, `password.confirm` middleware, return to the intended page after sign-in and verification, `/account` to change name, email and password, and account deletion behind the password |
| Hashing | Done | Argon2id; a weaker hash is replaced at sign-in |
| Authorization | Partial | policies per model (view, create, change, delete) that allow, deny with a message or answer 404, and filter shared pages; app-defined roles (one per account) with `role:` middleware; named abilities with `can:` middleware and a `before` hook, which model policies use only when they call it; no database-backed roles or permissions |
| API authentication | Partial | `token` route middleware for bearer tokens with optional expiry, 60 requests a minute; `scope:` middleware (all or any of) and `has_scope`, asked by generated API routes; a `/tokens` page to make, list and revoke with last use; `POST /api/tokens` for mobile apps, with two-factor; pruning of expired tokens. Apps revoke their own with `DELETE /api/tokens/current`; optional expiry on the page and for apps; `token_prefix` setting. No token checksum |
| Password reset | Partial | one-hour link, ends other sessions and API tokens, and turns two-factor off for a never-verified address; a dead link shows no form |
| Email verification | Partial | signed one-day link that only the signed-in account can use, resend once a minute, `verified` middleware; a changed address is verified again |
| Two-factor | Partial | authenticator app codes, a QR code drawn locally, and eight recovery codes that can be regenerated; secrets encrypted with AES-256-GCM under a key derived from `APP_KEY`; re-keyed as used when `APP_KEY` is replaced |
| Social login | No | skipped: needs accounts with the providers |
| Encryption | Partial | `encrypter()` for columns (AES-256-GCM, bound to a context); `APP_PREVIOUS_KEYS`; no encrypted column type or re-encrypt command |

## Communication, AI, utilities, testing

| Laravel Rust | Marrow | Notes |
|---|---|---|
| Mail and queue fakes | Partial | `assert_pushed*`, `assert_chained`, `assert_batched` and `assert_mail_queued*` check what waits in the test's database; `assert_notified*` check stored and queued notifications; `assert_mail_sent*` read unqueued mail from captured stderr (no HTML), and there are no faked job handlers |
| Mail | Partial | queued and sent by `queue:work` over SMTP, plain to a local server or STARTTLS / implicit TLS with certificate checks and `AUTH PLAIN`/`LOGIN`; queued payloads encrypted with the app key, `Date` and a stable `Message-ID`, 5xx failing at once and 4xx retried, ASCII addresses checked before queueing; plain text, HTML in a built-in layout or the app's own `html"..."` templates with button, panel and table pieces and a generated text part, attachments and inline images from bytes, a disk or an app file, several recipients, display names, cc, bcc, reply-to, custom headers and tags (`X-Tag`), a preview route on a developer's machine. TLS 1.3 only (Blood). No HTTP provider transports, other sign-in methods, several mailers, or URL attachments |
| Notifications | Partial | stored per user with a `/notifications` page, unread count and mark one or all read; `queue_notification` sends the stored and mail channels as one delayable job each. No notification types or per-notifiable channel method, no immediate send over both channels, no custom channels or locale; Slack and SMS skipped. (The stored channel is Marrow's own: Laravel Rust has mail, SMS, Slack and package channels) |
| Slack, SMS, AI SDK | No | skipped: need outside accounts |
| Dates and time, Strings | Blood | `std.time`, `std.text` |
| Lottery | Done | `marrow.lottery(wins, out_of)` |
| Testing | Partial | `client()` request builder (form, JSON, attachments, headers, cookies, session, following redirects); `take_job`/`record_job` for one job; command output, argument and prompt assertions; `tested(response)` with status, redirect, header, cookie, page, session, validation and JSON-path assertions; database assertions with counts in the failure. No view-data assertions or time travel helpers; a failure names the framework's line, not the test's |

## Before putting an app online

- Blood is pre-alpha and its cryptography (including the Argon2 and cookie signing used here) is unaudited.
- Serving was load tested on macOS only; Linux is untested.
- Serve it behind an HTTPS proxy and set `APP_HTTPS=true`; the server itself listens on localhost.
- The sign-in limit is per email, so someone can lock another person out for a minute. Set `APP_TRUST_PROXY=true` behind your proxy to limit each client address too; without it many emails can still be tried. An IPv6 client with many addresses is counted separately for each.
