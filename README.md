# Marrow

A small Rails/Laravel-style web framework written in Blood (first slice).

- `marrow/`: the framework: resource routes, form params, validation, auto-escaped layout and form helpers, responses, signed-cookie sessions and CSRF tokens.
- `cli/` and `starter/`: the `marrow new` command and the files it writes.
- `blog/`: an example app: a `Post` model on SQLite, a controller, views, migrations and tests.

## New project

Build the `marrow` command once, from this folder:

```bash
blood build marrow_cli.main -o ~/.blood/bin/marrow
```

Then, anywhere:

```bash
marrow new shop
```

It creates a standalone app with a home page, sign-in, a health check at `/up`, sessions, CSRF protection, tests, and its own copy of the framework in `vendor/marrow/`. Later framework changes do not reach existing apps.

The command carries the files of `starter/` and `marrow/` in `cli/bundle.blood`. After changing either, rebuild that file, check it, and build the command again:

```bash
blood run marrow_cli.main -- bundle
```

```bash
blood run marrow_cli.main -- bundle --check
```

## Run the example

```bash
blood test
```

```bash
cd blog && blood run
```

The blog listens on http://localhost:3000 and keeps its data in `blog.db` in the directory you run it from. Register at `/register` before writing posts.

## In an app

```bash
blood run                        # serve
blood run -- migrate             # also: migrate:status, db:seed
blood run -- queue:work          # or queue:drain
blood run -- schedule:run        # from cron, once a minute
marrow make:resource comment author:string body:text rating:integer
```

Settings come from the environment or `.env`: `APP_KEY`, `APP_PORT`, `APP_HTTPS`, `DB_PATH`.

Sign-in is at `/register` and `/login`. Guests can read a resource but must sign in to change it. Every record has an owner (`user_id`). The model's `can_change` decides who may edit or delete it: by default the owner or an admin. Make an admin with `blood run -- user:admin ada@example.com`; the `admin` middleware limits a route to admins.

A `references` column also lists the new records on the parent's page. Generated lists show 20 records a page. Edit `http/errors.blood` to change the 403, 404 and 500 pages.

Apps made before roles existed need `marrow.role_migrations(n)` in their migration list.

`marrow make:resource reply comment:references body:text` adds a `comment_id` column that must point at an existing comment, and is deleted with it. Its forms offer a drop-down of comments, named by their first column that is not a reference; `?comment_id=3` on the create page selects one.

For uploads, see the blog: `marrow.upload`, `Errors.file`, `marrow.store_upload`, `marrow.serve_upload` and `marrow.remove_upload`. Pass `true` as the last argument of `marrow.resources` to accept larger requests.

[PARITY.md](PARITY.md) lists what Laravel Rust has and Marrow does not.

## Routing

`routes.table()` names every URL:

```blood
r.get("home", "/", HOME)
r.resource("posts", "/posts", POSTS)        // posts.index, posts.show, ...
r.protect("comments.store", "auth")         // middleware on one route
r.group("/admin", "admin.", ["admin"], inner) // prefixes and shared middleware
```

- `routes.url("posts.show", ["5"])` builds a path. A wrong name or argument count gives `/missing-route/<name>`.
- Middleware `auth` and `guest` are built in. Add your own in `http/middleware/app.blood`. A name nothing handles refuses the request.
- A resource's writes get `auth` automatically.
- Sign-in's own paths (`/login`, `/register`, `/logout`) are fixed and not in the table.

## Caching and public pages

Nothing is cached unless you say so. Every response is `Cache-Control: private, no-store` except files in `public/` and public pages.

**Assets.** `href="/file"` and `src="/file"` links to files in `public/` get `?v=<content hash>`. That address is kept for a year (`immutable`); any other address is revalidated with its `ETag` (`304`).

**Public pages** are opt-in, per route, in `routes/web.blood`:

```blood
r.get("about", "/about", ABOUT)
r.public_fixed("about")              // page comes from fixed_pages
r.get("feed", "/feed", FEED)
r.public_live("feed", ["q"])         // page comes from live_pages, reads ?q=
```

A public page is not a handler that returns a response. It gets a `marrow.Visit` (the path's `{...}` parts and the query values you declared, nothing else) and returns a `marrow.PublicPage` (title, description, canonical, body). It has no session, cookie or headers, so it cannot differ by visitor. `fixed_pages` has no `needs`, so the compiler refuses a database or clock call in it. `live_pages` has `needs { sql.Db }`. This is as strong as your code: a page that `provide`s its own capability, or reads a private table by an id in the address, is still yours to get right. A route with middleware is never public.

The server keeps only that shared part and adds each visitor's account menu and flash message on top, on the server:

| Request | Response |
|---|---|
| no session cookie or `Authorization` | signed-out menu; `public, max-age=0, must-revalidate`, `ETag`, `Vary: Cookie` |
| with a session | their menu, token and message; `private, no-store` |

Pages with anything per visitor in the body, such as the edit and delete buttons on a generated record page, stay private routes. Generated resources are private.

**When a stored page is dropped.** Triggers count every write in the database (table `marrow_versions`), so a write by any thread, server process, `queue:work`, `db:seed` or the SQLite shell is seen on the next request. Creating, altering or dropping a table counts too. Writes to `login_attempts`, `rate_hits`, `user_sessions`, `jobs` and `schema_migrations` do not: a public page that reads those, or whose query depends on the time, can be up to 60 seconds old. The cache is in memory, per worker: 200 pages, 200 KB a page, 8 MB in all, least recently used dropped first. A public page that writes to the database is shown but not kept.

A guest gets no session cookie until there is something to keep: a form with a CSRF token, a message, or a sign-in.

## Prebuild and prefetch

`./app build` writes every `public_fixed` page without `{...}` in its path to `dist/`, as a signed-out visitor sees it, and fails if one holds anything personal. It also compiles `islands/`. The server does not read `dist/`; it is for a proxy or CDN (see [DEPLOY.md](DEPLOY.md)).

A page that links (`<a href="/about">`) to a public route with a fixed address gets `<link rel="prefetch">` for it, five at most. Sign-in pages, private routes and anything that changes data are never prefetched. Stylesheets are also named in a `Link: rel=preload` header.

## Islands

A part of a page can run in the browser as Blood compiled to WebAssembly:

```bash
marrow make:island counter
```

```blood
marrow.island("counter", "5", html"<p>Count: 5</p>")   // name, props, server HTML
```

```bash
BLOOD_WASM_LD=/path/to/wasm-ld ./app build
```

Only a page with an island loads `/islands.js`, preloads the module and allows `'wasm-unsafe-eval'`. The server HTML stays if JavaScript or the module fails. An app without `islands/` needs no `wasm-ld`. The island's `render` sets HTML: escape text of your own. `std.sys.Clock` and `std.sys.Random` do not link for wasm in Blood 0.0.26.

## Errors and validation

A handler stops with a status by failing: give it `fails { sql.Error, marrow.Abort }` and write `marrow.abort(403)?`, `marrow.abort_if(condition, 409, "Already published")?` or `marrow.abort_unless(..)?`. The page shows the message; `http/errors.blood` still replaces the 403, 404 and 500 pages with yours.

`errors.check()?` ends a request with 422 and every field's errors. `marrow.invalid(errors)` is the same JSON as a response:

```json
{"message":"The given data was invalid.","errors":{"email":["is not an email address"]}}
```

A client wants JSON when the path starts with `/api/`, the first type in `Accept` is JSON, or an `XMLHttpRequest` accepts anything. It gets error pages as `{"message": ..}`, `marrow.back` as the 422 above, and refusals by middleware as 401 or 403 instead of a redirect. Writes still need the CSRF token outside `/api/`.

Apps made earlier need these edits, all as in `starter/` (in those apps the files may still be at the top level): add `marrow.Abort` to the `fails` row of `routes.dispatch` and catch it in `app.blood`, send responses through `errors.respond` there, and call `marrow.route_middleware` in `middleware.blood`.

Beyond presence, length, email, url, date, alpha-dash, accepted, confirmed, one of and integer:

```blood
errors.same("email", email, ("backup_email", backup))   // and `different`
errors.numeric("price", price)                          // `at_least`, `at_most` take a bound
errors.uuid("key", key)
errors.required_if("reason", reason, status == "closed")
errors.required_with("city", city, postcode)
errors.exists("team_id", team_id, "teams")?             // or "teams.slug"
```

Rules reject an empty value, so wrap an optional field in `if !value.is_empty()`. Replace a message before the rules run: `errors.message("title.presence", "Give it a title")` for one field, or `errors.message("presence", ":field is needed")` for every field. A message that starts with a capital or the field's name is shown on its own, and any other follows the name.

## Accounts and API

- "Remember me" keeps a visitor signed in for 30 days. Signing out ends that device's sign-in; `/sessions` lists them and signs out the others. A sign-in lasts at most 90 days. Apps made earlier need `marrow.sign_in_migrations(n)`.
- `/forgot` makes a one-hour reset link. Set `APP_URL` to the address visitors use. A reset for an address that was never verified also turns two-factor sign-in off, so whoever registered with someone else's address cannot keep them out. A verified account keeps it. Changing the email makes the account unverified until the new address is verified.
- Registering sends an email verification link. It works only while signed in to that account. Protect a route with the `verified` middleware to require it.
- Addresses are trimmed and lowercased when saved and compared without regard to case. Older accounts keep their spelling and can still sign in.
- **Mail is printed to the terminal** until `MAIL_PORT` names a mail server on the same machine (for example a local relay). Then it is queued, and `blood run -- queue:work` delivers it. `MAIL_FROM` sets the sender. There is no TLS or sign-in, so remote providers go through your relay.
- `routes/api.blood` answers `/api/`. Requests send `Authorization: Bearer <token>`; make one with `blood run -- token:create <email> <name>`. Cookies are ignored there, so no CSRF token is needed.
- Apps made earlier need `marrow.account_migrations(n)` and `marrow.verify_migrations(m)` in their migration list.

## Limits and schedules

- `marrow.too_many(key, max, seconds)` limits anything; the API allows each account 60 requests a minute. Each use is counted in one statement, so requests arriving together cannot pass the limit on SQLite. A password try is counted before the password is checked.
- Behind your own proxy, set `APP_TRUST_PROXY=true` to also limit each client address: 20 sign-ins, 5 registrations and 5 reset requests a minute. The address is the last one in `X-Forwarded-For`, so the proxy must append or set that header. The server cannot see the connection's own address, so without the setting there is no per-client limit. Never set it if visitors can reach the server directly: they would choose their own address. Apps made earlier add `trust_proxy: marrow.setting("APP_TRUST_PROXY", "false") == "true"` to the `SessionConfig` in `main.blood`.
- `token:create <email> <name> <days>` makes a token that expires.
- In `console/schedule.blood`: `marrow.due(n)`, `hourly_at`, `daily_at`, `weekly_on`, all UTC.
- Apps made earlier need `marrow.limit_migrations(n)`.

## Flags, commands, pages and languages

- `marrow.feature_enabled("name")`, switched with `blood run -- feature:on name`. Needs `marrow.feature_migrations(n)`.
- Add your own commands in `console/commands.blood`.
- `marrow.page_with(status, marrow.Meta { title, description, canonical }, body)`.
- `marrow.translate(marrow.preferred_locale(req, ["en", "pl"]), "welcome")` reads `lang/pl.txt` (`welcome=Witaj`).

## Two-factor and notifications

- Signed-in users turn on two-factor sign-in at `/two-factor`. Recovery codes are shown once. Turning it off signs out the account's other sessions.
- Secrets are stored encrypted under a key derived from `APP_KEY`, so set it to something permanent. After it changes, codes from the app are refused (the second step is still asked for): sign in with a recovery code, turn two-factor off and set it up again.
- A secret saved by an earlier version still works and is encrypted the first time it is used.
- `marrow.notify(user_id, message, url)` adds to the user's `/notifications` page.
- Apps made earlier need `marrow.notification_migrations(n)` and `marrow.two_factor_migrations(m)` (four versions).

## Transactions

Writes that belong together go in a function, run in a transaction:

```blood
sql.tx_write(|mut tx: sql.Tx| -> () {
    provide { sql.InTx(tx.id()) } { place_order(draft)? }
})?
```

`place_order` is a `needs { sql.Db }` function of yours. Its writes are all kept when it returns, and all undone when it fails. A transaction inside it, written the same way, is a savepoint.

- Keep the `provide` line. Database calls written straight in the block, without it, fail with `Busy` on SQLite.
- The write lock is held until the end, so hash passwords and call other servers outside.
- `sql.migrate` and `sql.exec_script` do not work inside one.
- Marrow has no `marrow.transaction(..)` shorthand: Blood cannot yet move a closure's database calls into the transaction from inside a helper.

Marrow uses transactions for password reset, account changes, turning two-factor sign-in on or off, verification mail and `db:seed`. Apps made earlier can wrap `database.seed()?` in `main.blood` the same way.

## Queries and scopes

```blood
let posts = marrow.query("posts").where_eq("user_id", id).latest().take(5).all<models.Post>()?
let total = marrow.query("orders").where_eq("status", "paid").sum<i64>("amount")?
let _ = marrow.upsert("features", ["name"], [("name", sql.text("beta")), ("enabled", sql.int(1))])?
```

- Narrow: `where_eq`, `where_in`, and `filter` with any `sql` condition (`sql.gt`, `sql.like`, `sql.is_null`, `sql.or_all`, `sql"..."`). Typed column names work: `.filter(sql.eq(models.Post.c().title, "Hello"))`.
- Sort and cut: `order_by`, `order_by_desc`, `latest`, `take`, `skip`.
- Run: `all`, `first`, `count`, `exists`, `sum`, `min`, `max`, `avg`. Aggregates ignore `take` and `skip`; all but `count` and `exists` are `.None` over no values.
- `marrow.upsert` needs a unique index or primary key on the columns it matches, and every required column in the row.

A scope is a function that narrows a query:

```blood
pub fn Post.by(move q: marrow.Select, user: i64) -> marrow.Select { q.where_eq("user_id", user) }
pub fn Post.titled(move q: marrow.Select) -> marrow.Select { q.filter(sql.ne(models.Post.c().title, "")) }

marrow.query("posts").scope(models.Post.titled).scope({ move q => models.Post.by(q, id) }).count()?
```

Names are checked and quoted and values are bound, so neither can inject SQL; a misspelt column is still found only when the query runs. There are no joins, groups, column lists or bulk updates here (write `sql"..."` or use `sql.Update`), no `where_<column>` methods made up from names, and no scopes applied to every query by themselves.

## Migrations and failed jobs

- `blood run -- migrate:rollback` undoes the highest-numbered migration and **deletes what it holds**.
- `queue:failed` lists jobs that used up their tries; `queue:retry` queues them again.

Needs Blood 0.0.26 (`blood toolchain install 0.0.26`, then `blood toolchain default 0.0.26`).

See [DEPLOY.md](DEPLOY.md) to put an app online.

## Schema and workflows

- `marrow.create_table("notes").id().string("title").references("user_id", "users").build()` writes a migration's `up`.
- `marrow.step_result` and `marrow.finish_step` let a retried job skip finished steps. Needs `marrow.workflow_migrations(n)`.

## Account page and styles

- `/account` changes name, email and password.
- `public/app.css` is loaded by every page.

**Apps made earlier** get the `no-store` default and lazy session cookies by copying in the new `vendor/marrow/`. Asset caching, public pages and islands need these edits, as in `starter/`: in `app.blood` pass served files through `marrow.asset_response`, pages through `marrow.stamped` and `marrow.hinted`, and add `App.Pages`, the page cache and the public branch; add `fixed_pages` and `live_pages` to `routes/web.blood`.

## Generated resources

`marrow make:pivot post tag` links two resources many-to-many: `post.attach_tag(id)`, `post.detach_tag(id)`, `post.tags()` and `tag.posts()`. Forms for choosing are yours to write.

Lists can be searched, `name:string:unique` forbids repeats, and `blood run -- db:seed` adds ten sample records per resource.

## Sessions and CSRF

- Sessions live in a cookie signed with `APP_KEY` (at least 32 bytes). Without it the app uses a temporary key and sessions end on restart. The cookie is signed, not encrypted: never put a secret in it.
- `session.flash("Saved.")` shows a message on the next page that calls `session.take_notice()`.
- After a rejected form, `session.remember(..)` keeps the errors and input and `session.old(..)` brings them back.
- Every write needs the session's token: add `marrow.csrf_field(session.token())` to each form, or send an `X-CSRF-Token` header.
- The blog sends the cookie over plain HTTP for localhost. Set `secure: true` in `SessionConfig` behind HTTPS.

## Layout

A new app follows Laravel Rust's folders:

```text
shop/
  main.blood               starts the server
  app.blood                the application
  routes/web.blood         URL patterns and which handler answers each
  routes/api.blood         the JSON API
  http/handlers/           one module per resource
  http/middleware/         checks that run before a route
  http/errors.blood        error pages
  console/                 your commands and the schedule
  jobs/handle.blood        queued jobs
  models/                  table structs, queries, validation
  database/migrations/     one file per migration, listed in database/migrations.blood
  resources/views/         one module per resource
  public/                  files served as they are
  islands/                 WebAssembly islands, if you add any
  tests/
  vendor/marrow/           the framework
```

The example blog was made before this layout and keeps `api.blood`, `middleware.blood`, `errors.blood`, `commands.blood`, `scheduled.blood` and `jobs.blood` at its top level. Either works: Blood does not tie namespaces to folders, and each file declares its own.

The framework in `marrow/` is grouped into `core`, `database`, `http`, `validation`, `auth`, `cache`, `queue`, `workflow`, `schedule`, `notifications`, `console` and `testing`. It is still one package and one `marrow` namespace.

**Upgrading an app's copy of the framework:** delete its `vendor/marrow/` before copying the new one in. Files have moved, and old ones left beside the new ones would declare everything twice.

## Adding a resource

1. Model in `models/`, migration in `database/migrations/` (add it to `database/migrations.blood`).
2. Views in `resources/views/` under `namespace views.<name>`.
3. Handlers in `http/handlers/` under `namespace <name>`: `index`, `create`, `store`, `show`, `edit`, `update`, `destroy`.
4. In `routes/web.blood`: a route id base, `r.resource(..)` in `table()`, and the `match` over `marrow.Action`.

`marrow make:resource` does all four in apps made by `marrow new`.
