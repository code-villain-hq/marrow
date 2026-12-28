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
blood run -- migrate             # also: migrate:status, migrate:rollback, db:seed
blood run -- migrate:fresh --force   # delete every table and migrate again
blood run -- queue:work          # or queue:drain
blood run -- schedule:run        # from cron, once a minute
marrow make:resource comment author:string body:text rating:integer
```

Settings come from the environment or `.env`: `APP_KEY`, `APP_PORT`, `APP_HTTPS`, `DB_PATH`, `LOG_REQUESTS`, and the [server settings](#serving).

Form fields are trimmed of leading and trailing whitespace, except `password`, `password_confirmation` and `current_password`. JSON bodies are yours to trim. (This changed: earlier versions kept the spaces.)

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
- Middleware runs on `/api/` routes too, after the token is checked and the request counted. It sees the token's account as signed in, and a refusal is 401 or 403 as JSON. The session it is given there is thrown away, so `flash` and `put` do nothing lasting.

### Webhooks and other writes without a CSRF token

```blood
r.post("hooks.payments", "/hooks/payments", PAYMENTS)
r.without_csrf("hooks.payments")
```

Only the routes named opt out; a misspelt name opts nothing out. Such a route has no session: the cookie is neither read nor written, so nobody is signed in there and a forged request can act for nobody. A route that needs `auth` therefore refuses every request once it opts out. **Anyone can call it**, so check the sender yourself, for example by verifying the signature it sends over `req.body_bytes()`.

### `_method`

HTML forms send only GET and POST. Add `marrow.method_field("DELETE")` (or `"PUT"`, `"PATCH"`) to a POST form to reach that method's route. Nothing else can be asked for, the CSRF token is still needed, and a method the path does not take gets 405. Resources also still answer the plain POST paths.

### Redirects

- `marrow.redirect_back(req, "/posts")` returns to the page the browser came from, when its `Referer` is on this site, and to the fallback otherwise.
- A guest refused by `auth`, `admin` or `verified` on a GET is returned to that page after signing in or registering. In your own handlers use `session.intend(marrow.current_path(req))` and `marrow.redirect(session.take_intended("/"))`.
- Both follow only paths on this site: one leading `/`, no backslash, space or control character. `marrow.local_path` is that check, for any address you take from a request.
- Sign-in's own paths (`/login`, `/register`, `/logout`) are fixed and not in the table.

**Apps made earlier** get none of the following until edited, as in `starter/`: the middleware loop with `marrow.token_session(user)` in `api.blood` (**without it, route middleware is silently not applied to `/api/`**), and `marrow.spoof_method` and the `csrf_exempt` branch in `app.blood` (without them `_method` and `without_csrf` do nothing).

## Errors and validation

A handler stops with a status by failing: give it `fails { sql.Error, marrow.Abort }` and write `marrow.abort(403)?`, `marrow.abort_if(condition, 409, "Already published")?` or `marrow.abort_unless(..)?`. The page shows the message; `http/errors.blood` still replaces the 403, 404 and 500 pages with yours.

`errors.check()?` ends a request with 422 and every field's errors. `marrow.invalid(errors)` is the same JSON as a response:

```json
{"message":"The given data was invalid.","errors":{"email":["is not an email address"]}}
```

A client wants JSON when the path starts with `/api/`, the first type in `Accept` is JSON, or an `XMLHttpRequest` accepts anything. It gets error pages as `{"message": ..}`, `marrow.back` as the 422 above, and refusals by middleware as 401 or 403 instead of a redirect. Writes still need the CSRF token outside `/api/`, except on routes that opted out.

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

## Serving

One process serves on several threads (on 12 CPUs, 60), so one slow request does not hold up the rest.

| Setting | Default | |
|---|---|---|
| `WEB_THREADS` | 5 per CPU, from 16 to 64 | threads serving requests, up to 128 |
| `DB_READERS` | one per CPU | read-only connections shared by the threads; writes queue on one more |
| `WEB_MAX_CONNECTIONS` | 10000 | shared out between the threads; more wait to be accepted |
| `WEB_REQUEST_SECONDS` | 30 | time for a request to arrive, and for an idle connection to live |
| `WEB_STALL_SECONDS` | 10 | longest silence while a request arrives |
| `WEB_DRAIN_SECONDS` | 10 | time to finish open requests after Ctrl-C or SIGTERM |
| `LOG_REQUESTS` | `true` | `false` stops the line written to stderr for each request |

A handler runs on the thread that read its request and keeps it until it answers. Password hashing and slow queries therefore occupy threads; hand longer work to the queue with `marrow.dispatch`. A connection already held by a busy thread waits for it.

A write that returns rows (`INSERT .. RETURNING`) must use `returning_one`, `returning_opt` or `returning_all`. `scalar`, `query_one` and the like now go to a read-only connection, where a write fails with `sql.Error.Transaction`.

To run work beside each other, use `std.tasks` (`all`, `race`, `scope`, `with_timeout`) or `marrow.together(count, limit, |i| ..)`, which keeps the results in order. Add `std.tasks.Tasks` to the `needs`; tests use `provide { std.tasks.Tasks.Deterministic }`. They only run in parallel while there are threads to spare. Cancelling is cooperative: `with_timeout` stops `std.tasks.sleep`, not a query or a computation.

Apps made earlier copy `main.blood` from `starter/`, and add `log_requests` to `SessionConfig` if they want the setting.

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

- `blood run -- migrate:rollback` undoes the highest-numbered migration and **deletes what it holds**. It can reverse creating a table or index, adding a column and renaming; a migration that drops or changes anything else is left for you.
- `blood run -- migrate:fresh --force` **drops every table and view, with all their data**, and runs every migration again. Without `--force` it refuses and exits with a failure. Apps made earlier copy that branch, and `Unconfirmed`, from `starter/main.blood`.
- `marrow make:migration <name> [column...]` adds a numbered file to `database/migrations/` and lists it. `create_tags name:string:unique` makes a table; `add_slug_to_posts slug:string:nullable:unique` adds columns, each of which must be nullable or have a default. Without columns, any other name gives a blank file whose line in `database/migrations.blood` is commented out until you have written it. It does not change your models: add the fields yourself.
- `queue:failed` lists jobs that used up their tries; `queue:retry` queues them again.

Needs Blood 0.0.26 (`blood toolchain install 0.0.26`, then `blood toolchain default 0.0.26`).

See [DEPLOY.md](DEPLOY.md) to put an app online.

## Schema and workflows

```blood
marrow.create_table("notes").id().string("title").date("due").nullable().boolean("done").timestamps().build()
marrow.alter_table("notes").string("state").default_text("open").rename_column("title", "heading").index("due").build()
```

- Columns: `id`, `string`, `text`, `integer`, `boolean` (`false` unless told otherwise), `date`, `timestamp`, `references`, and `timestamps` for `created_at` and `updated_at`.
- Change the column just added with `nullable`, `default_text`, `default_int`, `default_bool` or `default_now`. A nullable reference is emptied, not deleted, when its parent goes.
- Table: `unique`, `index`, `drop_index`, `rename_column`, `drop_column`, `rename`. Indexes are named `<table>_<columns>_index` or `_unique`. Drop a column's index before the column.
- On an existing table an added column must be `nullable` or have a default (`default_now` is refused by SQLite there), and `timestamps` adds two nullable columns. SQLite cannot change a column's type.
- Do not edit a migration once it has run. `marrow.nullable(name, kind)` is gone: use `.string(name).nullable()`.

- `marrow.step_result` and `marrow.finish_step` let a retried job skip finished steps. Needs `marrow.workflow_migrations(n)`.

## Account page and styles

- `/account` changes name, email and password.
- `public/app.css` is loaded by every page.

## Generated resources

```bash
marrow make:resource event title:string venue:references:nullable done:boolean due:date starts:timestamp seats:integer:nullable:default=10 timestamps
```

- A column is `name:type` (`string`, `text`, `integer`, `boolean`, `date`, `timestamp`) or `other:references`, followed by `:nullable`, `:unique` and, last, `:default=value`. `timestamps` adds `created_at` and `updated_at`.
- Forms use number, checkbox, date and date-and-time inputs, and each value is validated. Nullable columns are `Option` fields in the model, and may be left blank. A default fills the new-record form and the database column.
- Times are UTC, stored as `YYYY-MM-DD HH:MM:SS`; the form says so and does not convert from the visitor's time zone.
- With `timestamps`, save changes with the model's `revise`, which moves `updated_at`. The derived `update` writes both fields as the struct holds them.
- A boolean cannot be nullable or unique, and SQL keywords such as `order` or `on` cannot name columns. A default may not contain quotes, backslashes, `$`, braces, `;`, `?` or `__`.

`marrow make:pivot post tag` links two resources many-to-many: `post.attach_tag(id)`, `post.detach_tag(id)`, `post.tags()` and `tag.posts()`. Forms for choosing are yours to write.

Lists can be searched, `name:string:unique` forbids repeats, and `blood run -- db:seed` adds ten sample records per resource.

## Sessions and CSRF

- Sessions live in a cookie signed with `APP_KEY` (at least 32 bytes). Without it the app uses a temporary key and sessions end on restart. The cookie is signed, not encrypted: never put a secret in it.
- `session.flash("Saved.")` shows a message on the next page that calls `session.take_notice()`.
- `session.put("cart", "3")` keeps a value; `get`, `pull` and `forget` read and remove it. `session.flash_value("status", "sent")` keeps one until `session.take_flash("status")` reads it (it does not expire after one request, as Laravel's does).
- Values are text, the visitor can read them, and the whole session must stay under 1.8 KB: `put` and `flash_value` return false, and keep nothing new, when there is no room. Signing out forgets them, as does signing in as a different account.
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
