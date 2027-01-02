# Marrow

A small Rails/Laravel-style web framework written in Blood. It is not at parity with Laravel: [PARITY.md](PARITY.md) lists what Laravel Rust has and Marrow does not. To put an app online, see [DEPLOY.md](DEPLOY.md).

## Contents

- **Start:** [Install](#install) · [Your first app](#your-first-app) · [Commands](#commands) · [`marrow dev`](#developing-with-marrow-dev) · [In an app](#in-an-app) · [Layout](#layout) · [Adding a resource](#adding-a-resource) · [Generators](#generators) · [Command arguments and prompts](#command-arguments-and-prompts)
- **Routes, requests and responses:** [Routing](#routing) · [Query strings and JSON bodies](#query-strings-and-json-bodies) · [Content negotiation](#content-negotiation) · [Redirects with data, old input and form helpers](#redirects-with-data-old-input-and-form-helpers) · [Cookies](#cookies) · [Content-Security-Policy](#content-security-policy) · [Shared view data and fragments](#shared-view-data-and-fragments) · [Components](#components) · [Downloads](#downloads) · [Cache headers](#cache-headers) · [CORS](#cors) · [Trusted hosts](#trusted-hosts) · [Body limits and proxies](#body-limits-and-proxies) · [Errors and validation](#errors-and-validation)
- **Pages:** [Caching and public pages](#caching-and-public-pages) · [Prebuild and prefetch](#prebuild-and-prefetch) · [Instant navigation](#instant-navigation) · [Islands](#islands) · [Your own markup for the built-in pages](#your-own-markup-for-the-built-in-pages) · [Account page and styles](#account-page-and-styles)
- **Database:** [PostgreSQL](#postgresql) · [Generated resources](#generated-resources) · [Pagination](#pagination) · [Models written by hand](#models-written-by-hand) · [Queries and scopes](#queries-and-scopes) · [Transactions](#transactions) · [Writes that arrive at once](#writes-that-arrive-at-once) · [Migrations and failed jobs](#migrations-and-failed-jobs) · [Schema builder](#schema-builder) · [Factories and seeders](#factories-and-seeders)
- **Accounts and security:** [Policies](#policies) · [API](#api) · [Accounts and API](#accounts-and-api) · [Authentication events](#authentication-events) · [Two-factor and notifications](#two-factor-and-notifications) · [Sessions and CSRF](#sessions-and-csrf) · [Encryption and key rotation](#encryption-and-key-rotation)
- **Services:** [File storage](#file-storage) · [Sending mail](#sending-mail) · [Mail extras](#mail-extras) · [Application cache](#application-cache) · [Notifications](#notifications) · [Events](#events) · [Broadcasting](#broadcasting) · [Limits and schedules](#limits-and-schedules) · [Workflows](#workflows) · [Flags, commands, pages and languages](#flags-commands-pages-and-languages) · [Settings, packages, ticks and one binary](#settings-packages-ticks-and-one-binary)
- **Running and testing:** [Logging](#logging) · [Serving](#serving) · [Helpers](#helpers) · [Testing requests, responses, jobs and mail](#testing-requests-responses-jobs-and-mail) · [Database assertions](#database-assertions)
- **Framework:** [Contributing](#contributing)

## Install

Marrow needs Blood 0.0.30. Get `blood` from [its repository](https://github.com/anomalyco/blood), then:

```bash
blood toolchain install 0.0.30
```

Then build the `marrow` command once, from a clone of this repository (its `workspace.blood` selects 0.0.30):

```bash
blood build marrow_cli.main -o ~/.blood/bin/marrow
export PATH="$HOME/.blood/bin:$PATH"   # add to your shell profile too
```

After that, `marrow` is the one command an app needs.

## Your first app

```bash
marrow new shop
cd shop
marrow dev
```

Open http://localhost:3000. `marrow new` also locks the app's packages, which downloads any that Blood does not have yet (`--no-lock` leaves that to the first `dev` or `test`). The first build takes a few minutes; later ones are quicker.

The app is standalone: a home page, sign-in, a health check at `/up`, sessions, CSRF protection, tests, and its own copy of the framework in `vendor/marrow/`. Later framework changes do not reach existing apps; [UPGRADE.md](UPGRADE.md) takes an app made by an earlier Marrow to this one.

`marrow new` also writes `.env` with `APP_ENV=local` and a random `APP_KEY` of the app's own. An unset `APP_ENV` counts as `production`, as in Laravel, and git ignores `.env`, so after cloning the app elsewhere add the line again and run `marrow key:generate`.

Then, in the order most apps need them:

1. A resource, with pages and tests: `marrow make:resource comment body:text` ([Generated resources](#generated-resources)). Sign up at `/register` to add records.
2. Work outside the request: `marrow make:job welcome_email` and `marrow make:mail welcome`, then queue the job from a handler ([Using more in a handler](#using-more-in-a-handler)).
3. A scheduled task: add it in `console/schedule.blood`, and run `marrow schedule:work` beside `dev` ([Limits and schedules](#limits-and-schedules)).
4. `marrow test`, then deploy with [DEPLOY.md](DEPLOY.md).

## Commands

Run these in the app's folder. `marrow help` lists them all, grouped.

| Command | What it does |
|---|---|
| `marrow new <name>` | create an app (run it anywhere); `--no-accounts` for [one nobody signs in to](#apps-without-accounts) |
| `marrow dev` | run the app and queue worker, rebuilding as you edit |
| `marrow test` | run the tests; `marrow test -k register` runs those whose name holds the word |
| `marrow build` | release binary `./app`, islands and public pages; takes several minutes (`--thin` is quicker); see [DEPLOY.md](DEPLOY.md) |
| `marrow migrate` | apply new migrations; also `migrate:status`, `migrate:rollback [--step=N]` |
| `marrow migrate:fresh --force` | delete every table and migrate again; `migrate:refresh --force` undoes each migration first |
| `marrow db:seed [name]` | add the sample data (`--force` in production) |
| `marrow make:resource comment author:string body:text` | add a model, pages, routes and tests; see [Generators](#generators) for the other `make:` commands |
| `marrow install:broadcasting` | let the server push events to open pages ([Broadcasting](#broadcasting)) |
| `marrow list` | every command of this app, yours included |
| `marrow <name> [args]` | run one of them, such as those below |
| `marrow help <name>` | what a command takes |
| `marrow --version` (`-V`) | Marrow's version and the Blood it needs (run it anywhere) |

Some of the app's commands:

| Command | What it does |
|---|---|
| `marrow serve` | the server alone |
| `marrow queue:work` | work the queue (`queue:drain` until empty; `queue:pause mail`, `queue:continue`, `queue:restart`) |
| `marrow schedule:work` | run scheduled tasks as they fall due (`schedule:run` once, `schedule:list`) |
| `marrow route:list` | list the routes |
| `marrow user:admin <email>` | make a user an admin |
| `marrow key:generate` | write a new `APP_KEY` to `.env` (`--show` only prints one; see [Encryption and key rotation](#encryption-and-key-rotation)) |

On a server there is no `marrow`: the binary takes the same names, as `./app migrate`. `marrow <name>` builds the app for development (`blood run --dev`) and runs it, so it needs no step before it. The `blood` commands keep working (`blood test`, `blood run -- migrate`).

## Developing with `marrow dev`

`marrow dev` runs the server and `queue:work`, and watches the `.blood` files, `lang/*.json` and `package.lock` (not hidden folders, `public/`, `storage/`, `dist/` or `target/`). After a change it runs `blood check`, then `blood build --dev --opt 1`, then `migrate` with the new build, and only then restarts both. A server or worker that ends on its own, as after a [panic](#logging), is started again: after 1 second, then 2, 4, 8, 16 and from then on 30, so one that fails as it starts does not loop hot; after a minute of running, or a new build, the count starts over. A change that builds restarts both at once. If one of the three fails, its message is shown and the last good build keeps serving. An error in a test file fails the check too. Ctrl+C stops everything it started. A server or worker still running 10 seconds after being asked to stop is killed, with what it started, such as a job with its own timeout in its `queue:run` process.

`--opt 1` is there for password hashing: in an unoptimised build a sign-in takes seconds (1.5 to 4.4 s measured, by the machine's load), and with it about 0.25 s. The price is paid on the first build, which takes about half as much CPU time again (95 s against 60 s, and more wall-clock time on a busy or small machine); rebuilds after an edit take the same. The hashing cost itself is the same in every build. `marrow serve`, `marrow db:seed` and the other app commands go through `blood run`, which has no `--opt`, so hashing stays slow in those.

Restart `marrow dev` after changing `.env`; a clone, which has no `.env`, needs `marrow key:generate` to stay signed in across restarts. Files in `public/` are read as they are. `marrow dev` also compiles [islands](#islands): at start those with no module or one older than their sources, and after a change those of `islands/<name>/` or `ui/` that changed; an app without `islands/` pays nothing for it. They are built without the size optimisation, so `marrow build` (or `--assets`) still makes the ones you deploy. An island that does not build is reported and the server keeps the module it had. The scheduler still needs `marrow schedule:work`, and the browser a reload by hand.

## In an app

Every command is in [Commands](#commands) and in `marrow help`.

Settings come from the environment or `.env`: `APP_ENV` (unset is `production`; `local` on your machine), `APP_KEY`, `APP_PORT`, `APP_HTTPS`, `DB_PATH` (or [PostgreSQL](#postgresql)'s `DB_CONNECTION` and `DB_URL`), `LOG_REQUESTS`, and the [server settings](#serving). `APP_HTTPS`, `APP_TRUST_PROXY`, `LOG_REQUESTS` and `LOG_QUERIES` take `true`/`false`, `1`/`0`, `yes`/`no` or `on`/`off`, and anything else stops the app. Unset, `APP_HTTPS` is on when `APP_URL` starts with `https://`, as Laravel decides for its session cookie. A process variable that is not empty wins over `.env`. A new app reads `.env` once at start (`provide { marrow.DotEnv }` in `main.blood`), so restart it, and its `queue:work` workers, after an edit (`marrow dev` does so itself).

Form fields are trimmed of leading and trailing whitespace (Unicode spaces too) and NUL bytes, as Laravel's `TrimStrings` does, except `password`, `password_confirmation` and `current_password`, also in a group such as `user[password]`. JSON bodies are yours to trim. (This changed: earlier versions kept the spaces.)

Sign-in is at `/register` and `/login`. **A resource is private unless you say otherwise**, and there are three choices:

| | Who reads | Who changes | Another signed-in user gets |
|---|---|---|---|
| `private` (default) | the owner and admins | the owner and admins | 404; the record is not in their lists or drop-downs |
| `signed_in` | any signed-in user | the owner and admins | the pages, and 403 on a change |
| `public` | anyone | the owner and admins | the same; its pages are built once for everyone |

So `make:resource contact name:string` is each user's own contacts, and `make:resource post title:string public` a blog. Every record has an owner (`user_id`). The model's [policy](#policies) decides who may see, make, edit and delete it. A private model also has `readable_by`, which narrows its list in the database: change it together with `can_view` if you share records some other way. A value of a `:unique` column is unique among everyone's records, so "is already taken" can tell that another user has it. With `ownerless` (as for tags or categories) there is no `user_id`: admins make, change and delete, factories take no owner (`Tag.factory(3)`), and signed-in users read unless you say `public`, or `private` for admins alone. Make an admin with `marrow user:admin ada@example.com`; the `admin` middleware limits a route to admins.

With `anyone`, every visitor reads, creates, changes and deletes, signed in or not: no `user_id`, a policy that allows all of it, and `r.guest_writes("notes")` after the resource's line, which takes `auth` off its routes. Writes still need their CSRF token. (`public ownerless` is different: everyone reads, admins write.)

Neither `public` nor `anyone` gets a guest past `r.require_sign_in`: in such an app they mean every signed-in user, until you list the resource's paths as open, as `r.require_sign_in(["/notes", "/notes/*"])`. `make:resource` says so, and its tests ask the route table which of the two holds.

### Apps without accounts

`marrow new board --no-accounts` makes an app with no sign-up or sign-in. Its routes say `r.without_accounts()`, `web` registers `marrow.broadcast_routes` in place of `marrow.auth_routes`, and pages show no account menu. Add its resources with `anyone`; `make:resource` refuses the rest, and a route that asks for a sign-in refuses the table. To add accounts later, undo those two lines; the users' table is migrated already.

An app is also taken to have no accounts when `web` serves no `GET /login` (`config.for_sign_in(move web)` in `app.blood`). `auth` then answers 500 and says why on standard error, instead of redirecting to a missing page.

**Only some actions.** As Laravel's `only` and `except`, `--only=index,show` or `--except=destroy` (also without `--`) picks among `index`, `create`, `store`, `show`, `edit`, `update` and `destroy`. An action left out gets no route, handler, view, URL function or test, the pages do not link to it, and the routes say so with `r.only` or `r.except`. `create` needs `store`, and `edit` needs `update`. With `api` the same choice applies to the JSON routes. A write whose page was left out returns to the list, or to `/`.

A `references` column also lists the new records on the parent's page. Generated lists and child lists show 20 records a page ([pagination](#pagination)). Edit `http/errors.blood` to change the 403, 404 and 500 pages.

Apps made before roles existed need `marrow.role_migrations(n)` in their migration list.

`make:resource` and `make:pivot` write over nothing: they stop before writing anything when a model, view, handler or migration of that name is there. A test file that is there is kept, and the resource's tests go in `tests/<names>_resource_tests.blood`. A resource may not take the name of one of Marrow's own routes or tables, such as `notification`, `session` or `api_token`.

Resource names are singular, and their plurals are English ones (`person` has the table `people`), the same as a derived `Model`'s, except for words English does not count: `make:resource equipment` still makes `equipments`, since the generated code names one and many apart (a hand-written `Model` named `Equipment` reads `equipment`). A resource made before this (`persons`) keeps its table and files: nothing is renamed, and a later `references` or `make:pivot` finds it by its pages or migration.

`marrow make:resource reply comment:references body:text` adds a `comment_id` column that must point at an existing comment, and is deleted with it. Its forms offer a drop-down of comments, named by their first column that is not a reference; `?comment_id=3` on the create page selects one. A drop-down holds the first 500 by that name that the visitor may see, and the chosen one; for a longer list, replace it with a search in the generated `comment_choices` and views.

For a generated upload, use a [`file` or `image` column](#file-and-image-columns). By hand, see the blog: `marrow.upload`, `Errors.file`, `marrow.store_upload`, `marrow.serve_upload` and `marrow.remove_upload`. `serve_upload(req, name, true)` says anyone may have the file: a shared cache may then keep it and asks again before each use, but only for a request with no session cookie or `Authorization`, on a route with no middleware, in an app without `require_sign_in`. Otherwise it stays `private, no-store`. Generated file routes pass true when a guest may view the record. A route that takes files says so to accept larger requests: `r.resource("posts", "/posts", POSTS, true)`.

## PostgreSQL

SQLite is the default. To use PostgreSQL, create an empty database and set, in the environment or `.env`:

```bash
DB_CONNECTION=pgsql          # sqlite when unset
DB_URL=postgres://user:password@127.0.0.1:5432/shop
```

`serve` and every console command then use it, and `DB_PATH` and `DB_READERS` are ignored. The same migrations, models and generated resources run on both. It has been tried against PostgreSQL 18 on the same machine, over plain TCP (Unix sockets are not supported). A connection uses TLS when the server offers it and then checks the certificate; `?sslmode=disable` turns that off for a local server. Blood's `sql.pg` driver and its TLS are pre-alpha and unaudited.

Marrow rewrites the SQL on its way out: in `CREATE` and `ALTER`, `INTEGER` becomes `BIGINT` (the key an identity column), `REAL` `DOUBLE PRECISION` and `BLOB` `BYTEA`; `CURRENT_TIMESTAMP`, `CURRENT_DATE` and `CURRENT_TIME` give the same UTC text as on SQLite; `LIKE` becomes `ILIKE`; `instr` becomes `strpos`. Text in quotes and comments is left alone. Nothing else is translated, so in your own SQL:

- **A write transaction does not lock the database.** `sql.tx_write` is `READ COMMITTED`, so a check followed by a write can be overtaken. Call `marrow.lock_for_transaction("name")?` first inside it: transactions that take the same name run one at a time (on SQLite it does nothing). Generated `store` and `update` do this.
- **Ids you write yourself do not move the counter.** After inserting an explicit `id`, a later plain insert can collide with it. After a seeder or an import that gives ids, call `marrow.sync_ids("notes")?` (it does nothing on SQLite).
- Names without quotes are folded to lower case, and the query builder and models quote theirs, so a column named `firstName` has to be quoted where it is made, `.string("\"firstName\"")`, and in your own SQL. Lower-case names need none of this. `SUM` of an integer column is `numeric`: write `CAST(SUM(x) AS BIGINT)` to read it as a number (`Select.sum` does). Booleans are stored as 0 and 1, as on SQLite.
- `OR IGNORE`, `OR REPLACE`, scalar `MAX(a, b)`, `sqlite_master` and `PRAGMA` are SQLite's only. `ON CONFLICT .. DO NOTHING` and `DO UPDATE` work on both.
- `ILIKE` ignores the case of any letter, SQLite's `LIKE` only of ASCII ones: `%école%` finds `ÉCOLE` on PostgreSQL alone.
- PostgreSQL text holds no NUL character, so a request with one in its path, query string, form or JSON body is a 400 before anything handles it (after trimming; passwords and uploaded files may hold one, and so may the body of a `without_csrf` route, which `params` reads without such fields). For values your own code makes: a sign-in email with one is no account, and the builder's conditions match no row, but writing one, also through `cache_put`, a cache or lock key, a rate limit key or a job's name or payload, fails with `sql.Error.Decode`; SQLite takes it. Refuse or encode such input first.
- A table can only `REFERENCES` a table that already exists, and a backslash escapes in `LIKE` patterns.

Other differences:

- `migrate:fresh --force` drops every table and view in the connection's current schema.
- The pool holds up to 10 connections for all the threads; there is no setting for it.
- The page cache is emptied through triggers on your tables, as on SQLite, so the database user must own them.
- A column may be added while the app serves. A statement that reads `*` is not kept prepared, because PostgreSQL would fail it once on each connection after the column. Changing the type of a column that a kept statement names still fails that statement once on each connection.

**Tests.** `marrow test` uses SQLite in memory. The framework's PostgreSQL tests are skipped unless `MARROW_TEST_PG` holds the URL of a database for tests; each makes and drops its own schema there. They fail when the server it names does not answer.

**Apps made earlier** first follow [UPGRADE.md](UPGRADE.md). To switch one to PostgreSQL, also add `Dep { name: "sql.pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }` and `Dep { name: "crypto", source: .Blood }` to its `package.blood`, provide `crypto.Unaudited` beside `tls.Unaudited` in `main`, and copy the `marrow.postgres_url()` branches from `starter/main.blood`. Handlers generated earlier lack the lock, so two identical requests can answer 500 to one of them on PostgreSQL: copy `lock_for_transaction` from a newly generated `insert_checked` and `change_checked`.

## Routing

`routes.table()` names every URL. `App.Web` builds it once and passes it to `dispatch` and `api.handle`, so it must list the same routes every time (apps made earlier: see UPGRADE.md, "Build the route table once"):

```blood
r.get("home", "/", HOME)
r.resource("posts", "/posts", POSTS)        // posts.index, posts.show, ...
r.protect("comments.store", "auth")         // middleware on one route
r.group("/admin", "admin.", ["admin"], inner) // prefixes and shared middleware
```

- `routes.url("posts.show", ["5"])` builds a path. A wrong name or argument count, or an empty argument for a required part, gives `/missing-route/<name>`; an empty one for a `{name?}` part at the end leaves it out. The path always starts with one `/`, so no argument can make it lead to another host. A request made with `marrow.client()` fails the test, naming the route, when the path, redirect or page holds such a link (`http.call` does not look), and the server logs a warning when one is followed. `url` itself cannot log: that would put `needs { std.Log }` on every function that builds a link. For a mistyped name that does not compile, use [typed URL functions](#typed-url-functions) or `route:urls`.
- A refused route table (`protect` naming a missing route, two routes for one method and path or with one id) stops the whole app, so a typo cannot leave a route open. It says which name was likely meant: `protect` found no route named searches: `searches` is a resource, so name its routes: `searches.index`, `searches.store`. The server does not start, `./app build` and `marrow build` fail, `marrow dev` keeps the last good build running, and `marrow.call` and `marrow.client()` requests fail the test with the same words. `protect_reads` or `protect_resource` of a resource that is not mounted is refused too. `marrow.route_problem(routes.table())` returns them, or "".
- **Middleware names** are checked the same way once the app says which are its own: `r.own_middleware(middleware.names())` at the end of `routes.table()`, as a new app has. `protect(x, "atuh")`, or such a name in a group or `middleware_group`, then refuses the table and says which name was likely meant. A name with parameters is listed by what comes before its `:`; `make:middleware` adds the name itself. Without the call a mistyped name only refuses the requests of its own route.
- A last segment written `*name` takes the rest of the path: `r.get("docs.show", "/docs/*path", DOCS)` answers `/docs/a/b` with `req.param(0)` being `a/b`, and `/docs/` with an empty one, but not `/docs`. The value is as the visitor sent it, so do not use it as a file name without checking it. Parameters cannot be optional.
- Middleware `auth` and `guest` are built in. Add your own in `http/middleware/app.blood`. A name nothing handles refuses the request.
- A resource's writes get `auth` automatically.
- Middleware runs on `/api/` routes too, where a refusal is 401 or 403 as JSON. The `token` middleware signs the request in (see [API](#api)); the ones after it see that account. The session there is thrown away, so `flash` and `put` do nothing lasting.
- `r.get`, `r.post` and `r.delete` add one route.

### Singletons

A record there is only one of has no id in its path:

```blood
r.singleton("profile", "/profile", PROFILE)            // profile.show, .edit, .update
r.creatable_singleton("posts.image", "/posts/{post}/image", IMAGE)  // and .create, .store, .destroy
r.destroyable_singleton("avatar", "/avatar", AVATAR)   // and .destroy
```

Ids are `base` to `base + 9`, writes get `auth`, and `only`/`except` work. The handler asks `marrow.singleton_action(req, PROFILE)`, which gives a `marrow.ResourceAction`, and **decides itself whose record it is** (usually the signed-in user's). A creatable one stores on POST, so its update takes PUT or PATCH only (`marrow.method_field("PUT")` in the form).

### Middleware groups

`r.middleware_group("staff", ["auth", "verified", "role:editor"])` names a list; `r.protect("reports", "staff")` or `r.group(.., ["staff"], ..)` then runs each in order, once. A group may hold groups, and one named like a middleware adds to it (`"auth", ["auth", "verified"]`). Define each name once. `without_middleware` takes the group's name, not one of its members.

### Precognition

To validate a form while it is being filled in, mark its route with `r.precognitive("signup.store")` and read its input with `marrow.validated` or `validated_with` (the `store` and `update` handlers of `make:resource` already stop before saving or storing a file). A POST, PUT or PATCH with `Precognition: true` (and the CSRF token) then gets 204 with `Precognition-Success: true`, or a 422 of the errors, and the handler goes no further. `Precognition-Validate-Only: email,items.*.name` limits the answer to those fields. A route that is not marked answers such a request 400. **A marked hand-written handler that validates some other way would act on it**, unless it returns `marrow.precognition_answer` first. `marrow.is_precognitive(req)` lets rules skip costly work. Apps made earlier copy the two `precognition_refusal` calls from `starter/app.blood`.

### Middleware parameters and after-middleware

A middleware name may carry parameters. Built in are `role:<names>`, `scope:<name>`, `signed:<names>`, `throttle:<max>` and `password.confirm:<seconds>`; read your own in `http/middleware/app.blood`:

```blood
r.protect("posts.destroy", "role:admin")

pub fn run(name: str, ..) -> Option<http.Response> .. {
    if marrow.parameters(name, "role") is .Some(roles) { .. }   // "role:editor,admin" gives both
    marrow.route_middleware(req, name, mut session)?
}
```

The parameters are text, split at `,`. `parameters` answers `.None` for a bare `role`, which is then refused as an unknown name.

A route's middleware may change what the rest of the request reads before letting it through. In a branch of `run`, which takes `mut req`:

```blood
if name == "lowercase" {
    marrow.set_input(mut req, "email", std.text.lower(marrow.params(req).text("email")))
    marrow.set_header(mut req, "X-Client", "web")
    return .None
}
```

`set_input` and `remove_input` change the field where it was sent, in the body and in the query; a field not sent goes to the query of a GET or HEAD and the body of anything else. `remove_input(req, "user")` also removes `user[..]`, and a nested JSON field is named the same way. A changed body is written anew from what was read of it, so a signature over the body no longer fits. How a body is read does not depend on who reads it: `multipart/form-data` by its header; JSON by a JSON `Content-Type`, or when it starts with `{` or `[` (as `curl -d` sends it); anything else as a form. `params` of a JSON body is empty (use `json_params`), and the JSON readers see nothing of a multipart one. `set_header` and `remove_header` take headers by name, whatever its case. Path, method and route parameters stay, and CSRF and throttling before the middleware saw the request as sent. The changes end with `dispatch`, which calls `marrow.received(req)` and `marrow.restore`, so that the server gets its buffer back. `marrow make:middleware` writes `mut req` when `run` has it.

Apps made earlier give `dispatch` (in `routes/web.blood` and `api.blood`), `run`, `api.handle` and their callers in `app.blood` `mut req: http.Request`, and add the two lines at the top of each `dispatch`, as in `starter/`.

`middleware.after(name, req, mut session, response)` runs once the response is ready, for each of the route's middleware that let the request through, last first; return the response, changed or not. It is still before the response is sent: nothing runs after sending.

- It sees redirects, `abort`s and refusals by later middleware, but not a failed database query (a 500), a CSRF refusal, or anything outside `dispatch`: sign-in routes, public pages and files.
- A name used only on the way out still needs a branch in `run` that returns `.None`.
- It cannot make a response public: `marrow.no_wider_cache` turns that back to `private, no-store`.
- Your error pages in `http/errors.blood` replace the whole response for a 403, 404 or 500 without a message, so headers added to one are lost.

Apps made earlier keep working without it. To add it, copy `after` into your middleware and the new `dispatch` and `answer` from `starter/routes/web.blood` and `api.blood`, keeping your handlers in `answer`.

### Optional parameters

A `?` makes the last segments of a `get`, `post`, `put`, `patch` or `delete` route optional:

```blood
r.get("archive", "/archive/{year?}/{month?}", ARCHIVE)
```

`/archive`, `/archive/2026` and `/archive/2026/10` all reach `ARCHIVE`; `req.param(0)` is `.None` when that part is missing. `routes.url("archive", [])`, `["2026"]` and `["2026", "10"]` build each form. The id must be below 1,000,000. Blood's router gives each pattern its own id, so the shorter ones get an internal id, which `marrow.spoof_method` (web) and `table.fall_back` (`/api/`) turn back before anything reads it; `starter/app.blood` calls both.

### Path parameters and routes by hand

`marrow make:route` adds one route and its handler:

```
marrow make:route posts.archive '/posts/{year:integer}/{slug}'
marrow make:route keys.drop '/keys/{id:uuid}' delete
marrow make:route notes.show '/notes/{id:integer}' --auth
```

With `--auth` the route gets `r.protect("notes.show", "auth")`, and the handler is given the session, `needs { sql.Db }` and the signed-in `user`. Without it a route that changes data is protected too, but its handler has no session; `--auth` is what a `get` of one user's data wants.

It writes the id and the route in `routes/web.blood`, `http/handlers/posts_archive.blood`, and this line in the dispatch, which reads each part by name:

```blood
if req.route_id() == POSTS_ARCHIVE { return posts_archive.handle(built.integer(req, "year")?, built.text(req, "slug")?) }
```

- A type is `integer` (an `i64`), `uuid` (lowercase) or `text`, which is the default. A method other than `get` also gets the `auth` middleware. `integer` and `uuid` parts get `where_number` and `where_uuid`, so `route:urls` types them; `where_number` refuses negative numbers, so remove that line if the route takes them.
- A path that is taken is refused before anything is written: the same method and path as any route of the app (the sign-in ones, resources and packages included), or the same path for another method with other parameter names; so is `GET /_account`, which serves the account menu, and a name that a package of `package.lock` has (such as `schedule` or `regex`). To see them it builds the app and asks its `route:list`, so the app must build. A clash you write by hand stops the server at start-up, and `marrow.test_client` fails on it.
- A parameter cannot be named `http`, `html`, `marrow`, `sql` or `std`, which would hide that namespace in the handler.
- `routes.text`, `integer` and `uuid` work on any route you write yourself. A value that does not parse is a 404. A name the route does not have, or a `{name?}` part left out of the path, is a 500 that the report names. Read an optional part with `optional_text`, `optional_integer` or `optional_uuid`.
- Text is percent-decoded once (`req.param` gives it as sent). Do not use it as a file name without checking it. The server itself refuses an encoded `/` (400).
- `Visit.param`, `marrow.last_param` (route keys), a parent's key, parameter constraints and `key_middleware` see the decoded text too, so a slug that is not ASCII is found. `req.param` alone does not: `marrow.path_text(req.param(0) ?? "")` decodes it.
- The handler has no `needs`. Add to it, and to the dispatch line, what yours uses, such as `session` or a model's `viewable`.

### Route model binding

The handlers `make:resource` writes for one record are given it, for web and API routes: `show(record: models.Comment, ..)`, `edit`, `update`, `destroy` and their `api_` forms. The dispatch in `routes/web.blood` and `api.blood` loads it by id, answers 404 when there is none, asks the policy (403 or 404, as above) and only then calls the handler. So a handler you add beside them that takes a record must be given one the same way.

Blood cannot read a handler's arguments at run time, so a route you write yourself does the loading in its dispatch:

```blood
let comment = models.Comment.viewable(id, user)?     // also changeable, deletable
```

For your own models, `find_or_fail` then `can_view(user).authorize()?` does the same.

To bind by something other than the id, a resource's `:unique`, `uuid` and `ulid` columns also get `find_by_<column>`, `viewable_by_<column>`, `changeable_by_<column>` and `deletable_by_<column>`, for a route of your own such as `/p/{slug}`: `models.Page.viewable_by_slug(req.param(0) ?? "", user)?`. The generated pages still use the id, unless the resource has a route key.

`route_key=<column>` makes the generated web and API routes name records by a column in place of the id:

```
marrow make:resource post title:string slug:string:unique route_key=slug
marrow make:resource doc name:string public:uuid route_key=public api
```

- The column is a `uuid` or `ulid` one, or a `string:unique` that is neither nullable nor hidden and has no default. A string key may hold letters, numbers, `-` and `_`, and not `create`.
- `/posts/{slug}`, the forms, redirects, file addresses and `posts_show_url(key)` use the key; the id answers 404. A changed key changes the address at once, with no redirect from the old one.
- The dispatch turns the key into the id first. The parent check, the policy and the writes are then those of a numbered resource.
- A resource made later with `post:references` links to the post by its key, and only when the viewer may see the post (a shared page: when a guest may).
- The primary key is still the integer `id`: references and pivots hold it, the create form takes `?post_id=3`, and the API sends `id` and `post_id` beside the key. Under a parent in a path, `/posts/{post}/..` still takes the parent's id.
- Give it when the resource is made; an existing resource is not rewritten.

A `@derive` on a handler could generate that line, since Blood lets a deriver read a function's signature and write another function. Marrow has none: you still write the route and its dispatch, so it would only move `viewable` from that line into an attribute.

Apps made earlier keep their handlers as they are. `make:resource` needs the current `vendor/marrow`, and says so if it is older.

### Typed URL functions

`marrow make:resource comment ..` adds `comments_index_url()`, `comments_show_url(id)`, and the same for `create`, `store`, `edit`, `update` and `destroy` to `routes/web.blood`. Call them as `routes.comments_show_url(comment.id)`: a misspelt name or a missing id does not compile. The functions write the path out, so that a link does not build the route table: if you move a resource's path or put it in a group, change them too. A generated test fails when they stop agreeing. An action dropped with `only` or `except` still has its function, for a path nothing answers. With `api` it also adds `comments_api_show_url(id)` and the other four. The generator does this only for resources it makes from now on.

`marrow route:urls` writes `routes/urls.blood`, with a function for every other named route: `post.publish` with `{id}` becomes `post_publish_url(id)`, an `i64` when the part has `where_number` and a `str` otherwise. Its functions also write the path out (those for a `*rest` route still ask the table), and the file has a test that says when one is out of date. Run it again after changing the routes, and delete the file first if the app no longer compiles. An app made earlier needs the `route:urls` branch of `starter/main.blood`.

### Partial and nested resources

```blood
r.resource("invoices", "/invoices", INVOICES)
r.only("invoices", [.Index, .Show])
r.resource("photos", "/photos", PHOTOS)
r.except("photos", [.Create, .Edit])

r.resource("posts.comments", "/posts/{post}/comments", COMMENTS)
r.shallow_resource("posts.likes", "/posts/{post}/likes", LIKES)
```

- **To restrict a whole resource,** call `r.protect_resource("bookings", "admin")` after its routes, instead of `r.protect` on each name. It takes every route of the resource wherever it is mounted, its API routes, and routes named after it such as `bookings.restore`; a route that takes a token keeps its own sign-in, so `"auth"` is left off it. `r.protect_reads` takes only the list and record pages.
- An action left out has no route and no URL. The lines `make:resource` writes after its mount allow for that (`r.protect_reads`, `r.routed`); a `protect` of your own on a removed name stops the app from starting. A name no resource has stops the app from starting, so a typo cannot leave a route open.
- A nested resource takes the parent's parameter in its path, and `url("posts.comments.show", ["4", "9"])` needs both. `marrow.action(req, COMMENTS)` gives the comment's id and `marrow.route_number(req, 0)` the post's.
- `shallow_resource` drops the parent for one existing record: `/likes/{id}`, named `likes.show`, `likes.edit` and so on. There `route_number(req, 0)` is the record itself.
- **A child is reached only under its own parent** by the handlers `make:resource` writes. Mount one as `r.resource("posts.comments", "/posts/{post}/comments", COMMENTS)`, where `post` is a `references` column of the comment (or `{user}`, its owner): `/posts/5/comments/9` answers 404 unless comment 9 is post 5's, before the policy is asked. Any other `{..}` in the path, such as a grandparent or a locale, is refused the same way. The generated list and create handlers answer 404 under a parent, since they would not keep to it, and the generated views link to the flat routes. A visitor who `sees_none` is refused before the record or its parent is read, and the guest block of a resource guests may not see (`r.protect_reads("comments", "auth")`) sends a guest to sign in from its list and record pages wherever they are mounted, when the mount is above it. Unlike Laravel Rust, which scopes a nested binding only when asked to or given a custom key, this is always on.
- In a handler you write, say so, before the policy: `marrow.child_of(comment.post_id, marrow.route_number(req, 0))?`, or for a generated model `models.Comment.placed(id, table().parents(req, true))?`.
- `make:resource` does not generate the nested routes or views themselves. Each mount needs route ids of its own: a nested one given the flat one's constant refuses the table (`route:list --check` names both routes), so either put it in the flat line's place, or give it a constant and a dispatch branch of its own.

### Redirect and fallback routes

```blood
r.redirect("/here", "/there", HERE)                                  // 302
r.permanent_redirect("/posts/{post}", "/articles/{post}", OLD_POST)  // 301
r.fallback("missing", MISSING)                                       // in dispatch: if req.route_id() == MISSING { .. }
```

- A redirect answers every method and drops the query. It is named after its path, so `protect` can add middleware, and writes still need the CSRF token. The destination may use the path's parameters; naming another one, or taking the host from a parameter, stops the app from starting. Give it an id below 30000000.
- A fallback handles a `GET` or `HEAD` that no route and no file in `public/` answers, with its session and middleware. Other methods, and a path that takes other methods, keep their 404 or 405. In a group it covers the group's prefix (the longest wins); under `/api/` only one declared under `/api` applies. It is never cached as a public page. A 404 from it gets your own 404 page unless it came from `abort` with a message.

### PATCH, OPTIONS, any method, constraints and exclusions

```blood
r.patch("posts.rename", "/posts/{id}/name", RENAME)                  // also `options`
r.any("hook", "/hook", HOOK)                                         // GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS
r.where_number("posts.rename", "id")                                 // also where_alpha, where_alpha_numeric, where_uuid, where_ulid
r.where_in("tags.show", "tag", ["a", "b"])                           // and r.constrain("files.show", "name", r"[a-z]+")
r.without_middleware("admin.status", "auth")                         // after the group that added it
```

- `any` and `options` routes need the CSRF token like any other. A request with `OPTIONS` needs it too when it carries a session cookie or `Authorization`; a browser's preflight carries neither. `GET` and `HEAD` need none, so **an `any` handler that changes data writes only when `req.method()` is `POST`, `PUT`, `PATCH` or `DELETE`** (checking for "not `GET`" would let `HEAD` write). An `any` route is never a public page.
- A parameter that breaks a constraint is a 404, which a fallback may take. The pattern must match the whole value, and an unsupported one stops the app starting. `spoof_method`, `fall_back` and `restore` apply constraints, so a hand-written app calls one before reading the route.
- `without_middleware` takes the exact name and fails at startup when the route does not have it. CSRF is not middleware: only `without_csrf` turns it off.

**Global middleware** is in `http/middleware/app.blood`: add names to `global()`, and handle them in `run_global` and, for the response, `after_global`. They run on every request, public pages, the API, sign-in, files and 404s included, but not on CORS preflights under `/api/`, which are answered first. There is no session yet; put anything about who is asking on a route or group. An app made earlier needs `through_global` from `starter/app.blood`.

**Sign-in for the whole app.** Call `r.require_sign_in()` in `table()` of `routes/web.blood`. Everything then needs sign-in, `/_token`, `/_account`, files, `/up` and the 404 page too: a guest is redirected to `/login`, or gets a 401 as JSON when asking for it and under `/api/`. Open are only sign-up, sign-in, password reset, two-factor, `POST /api/tokens`, `/app.css`, `/marrow.js`, `/robots.txt`, `/favicon.ico` and `/build/assets/` (Vite) where a file is served and no route claims the address, and what you name: `r.require_sign_in(["/up", "/docs/*"])`. Name the other files your sign-in pages load, webhooks, signed links and routes behind a guard of your own. Under `/api/`, a route with `token`, `stateful`, `auth.basic`, `auth` or `scope:` judges for itself; any other needs a bearer token. No response of a closed app may be kept by a shared cache. `tests/access_tests.blood` asks for every route as a guest. An app made earlier needs the `sign_in_wall` and `behind_wall` lines of `through_global` in `starter/app.blood`; without them `require_sign_in` does nothing.

### Listing routes

`marrow route:list` prints every route, the sign-in ones, `/_token` and `/_account` included. `-v` adds each route's middleware, `--json` prints JSON, and `--path=`, `--name=` and `--method=` filter. It ends by saying why a refused table is refused; `--check` prints only that. There are no handler names to show. The middleware listed is what the table declares; the sign-in routes check who is asking themselves.

### Absolute and signed URLs

```blood
let path = routes.table().url_with("posts.index", [], [("q", "blood")])   // /posts?q=blood
let link = marrow.absolute_url(config, path)                               // on the host of APP_URL

r.get("unsubscribe", "/unsubscribe/{user}", UNSUBSCRIBE)
r.protect("unsubscribe", "signed")

let path = routes.table().url("unsubscribe", ["5"])
let link = marrow.signed_url(config, path)?                                // works until APP_KEY changes
let soon = marrow.temporary_signed_url(config, path, now + 1800)?          // and until then, in Unix seconds
```

- `marrow.with_query(path, pairs)` adds a query string to any path, percent-encoded.
- The `signed` middleware answers 403 ("Invalid signature.", or "This link has expired.") unless the path and every query parameter are as signed. `signed:utm_source,utm_campaign` lets those parameters be added or changed; do not trust their values. `expires` is always checked.
- The host comes from `APP_URL` alone, never from the `Host` header. The key is derived from `APP_KEY` and is not the one that signs sessions. Changing `APP_KEY` or `APP_URL` ends every link.
- A signed URL can be used any number of times by anyone who has it.
- `signed_url` fails with `marrow.UnsignableUrl` when the path does not start with `/`, has a `#` or already has an `expires` or `signature` parameter.
- Under `/api/`, `signed` needs the configuration: `routes/api.blood` starts from `marrow.api_session(config)`. An app made earlier has `marrow.Session.guest()` there, with which `signed` refuses every request; pass `config` from `app.blood` to `api.handle` to change it.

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
- A guest refused by `auth`, `admin` or `verified` on a GET is returned to that page after signing in or registering. Only a page the browser went to is remembered: not an icon, image or script it loads, a script's request or a prefetch (`session.remember_page(req)`). In your own handlers use `session.intend(marrow.current_path(req))` and `marrow.redirect(session.take_intended("/"))`.
- A guest who opens a mailed verification link signs in, comes back to it, and verifying then returns to the page `verified` had refused.
- Both follow only paths on this site: one leading `/`, no backslash, space or control character. `marrow.local_path` is that check, for any address you take from a request.
- Sign-in's own paths (`/login`, `/register`, `/logout`) are fixed and not in the table.

### The current route

`routes.table().current_name(req)` is the matched route's name, such as `posts.show`, or `.None` for a 404, a file or a sign-in page. `routes.table().is_current(req, "posts.*")` matches it, with `*` for any text.

### Password confirmation

`r.protect("settings", "password.confirm")` asks a signed-in user for their password again before the page, unless they gave it in the last three hours; `password.confirm:900` asks after 15 minutes. A guest is sent to sign in. The form is `/confirm-password` (5 tries a minute), which then returns to the page asked for. A refused form submission is not replayed: it returns to the page it was sent from, when the `Referer` names one on this site, and to `/` otherwise. A client that wants JSON gets 423. Signing in or out forgets the confirmation. It works with `marrow.route_middleware`, and `session.password_confirmed(now, seconds)` asks in your own code.

**Apps made earlier** need these for the routes above, as in `starter/`: `if table().redirected(req) is .Some(answer) { return answer }` after the middleware loop in `dispatch` (and the same in `api.blood`), the two `fall_back` calls in `app.blood`, and the `route:list` branch in `main.blood`. Without them a redirect or fallback answers 404.

**Apps made earlier** get none of the following until edited, as in `starter/`: the middleware loop in `api.blood` (**without it, route middleware is silently not applied to `/api/`**), and `marrow.spoof_method` and the `csrf_exempt` branch in `app.blood` (without them `_method` and `without_csrf` do nothing).

**Drop-downs.** `html"..."` silently leaves markup out of a `<select>` or an `<optgroup>`: `html"<select name=\"city\">$options</select>"` renders an empty list, with no error. (Options written out in the template are kept.) Build the element with `marrow.select_box(name, options)` and `marrow.option_group(label, options)` and put the result where you want it:

```blood
let options: Vec<html.Html> = []
options.push(html"<option value=\"$id\">$name</option>")
let cities: Vec<html.Html> = []
cities.push(marrow.option_group("Sweden", options))
let drop = marrow.select_box("city", cities, marrow.SelectState { required: true })
return marrow.page(200, "Where", html"<label>City$drop</label>")
```

For records, `marrow.select_field` and `select_field_text` do it all, label included.

## Query strings and JSON bodies

`marrow.query_params(req)` reads the query string, trimmed like form fields. It and `marrow.params(req)` share `text`, `text_or`, `optional` (`.None` for a missing or empty field), `has`, `filled`, `number`, `boolean` and `all` (for a repeated field):

```blood
let filters = marrow.query_params(req)
let page = filters.number("page") ?? 1
```

`marrow.json_body<NewNote>(req)?` decodes a JSON body into a `@derive(std.Json)` struct. A body that is not JSON answers 400, and one that does not fit the struct 422, naming the field. It trims nothing. As Laravel does, an empty string is read as `null`, so an `Option` field is `.None`; a field that is not optional keeps the empty text. A body with more than 64 objects and lists inside one another is a 422, for `json_body`, `json_params` and form requests alike.

## Content negotiation

`marrow.prefers(req, ["html", "json"])` gives the listed type the `Accept` header ranks first, `.None` when it takes none or was not sent. `marrow.accepts(req, ["csv"])` says whether any is taken (a request with no header takes anything), and `marrow.acceptable_types(req)` lists what was asked. Full types work too.

## Redirects with data, old input and form helpers

```
return routes.table().redirect_to("posts.create", [])
    .with_input(req, mut session, "/posts/create", errors)
    .with_flash(mut session, "Not saved.")
    .with_fragment("form")
    .response()
```

`marrow.redirect_to(path)` and `redirect_to(name, args)` only lead to this site: anything else becomes `/`. They also take `with_query`, `with_value` and `with_errors`. `with_input` keeps what was submitted except passwords and fields starting with `_`; it does not know a form request's `dont_flash`, so pass `FormRequest.dont_flash<T>()` as its last argument. On the form, `let old = session.old("/posts/create")` then `old.text_field("title", "Title")`, `old.text_area`, `old.check_field` and `old.select_field` fill in the old value and show the field's error (`kind: .Email`, `.Number`, `.Date`, `.Url`, `.Tel` or `.Password` for another kind of box); `marrow.field_error(errors, "title")` is the error alone and `marrow.method_field("PUT")` the `_method` field.

## Cookies

`session.queue_cookie("theme", "dark", .Some(31536000))` sends a cookie with the response, encrypted with `APP_KEY` and tied to its name; `session.read_cookie(req, "theme")` reads it back. It is `HttpOnly`, `SameSite=Lax` and `Secure` as the session cookie is. `queue_plain_cookie` is not encrypted, `forget_cookie` removes one. All need a browser's session: under `/api/` and on routes without CSRF they return false. A cookie of your own does not make a request count as signed in, so do not make a page that reads one `public` in `cache_headers`.

## Content-Security-Policy

Every response gets the built-in policy. To allow more for one:

```
let nonce = session.csp_nonce()
let body = html"""
    <script nonce="$nonce">start()</script>
    """
return marrow.with_csp(marrow.page(200, "Map", body), marrow.Csp { nonce, img: ["https://tiles.example.com"] })
```

The nonce is new for every request and a response given one is `private, no-store`. It only allows scripts: inline styles are already allowed. Calling `with_csp` again adds more. For every page, do it in after-middleware and pass the result through `marrow.secure` again.

**Framing.** No page can be shown in a frame (`X-Frame-Options: DENY`, `frame-ancestors 'none'`) unless it says who may:

```blood
return marrow.with_csp(marrow.page(200, "Widget", body), marrow.Csp { frame_ancestors: ["'self'"] })              // this site
return marrow.with_csp(marrow.page(200, "Widget", body), marrow.Csp { frame_ancestors: ["https://partner.test"] })  // that one
```

`'self'` sends `SAMEORIGIN`; naming another site drops `X-Frame-Options`, which cannot name one. For the whole app, do the same in global after-middleware (`after_global` in `http/middleware`), which every request passes, and pass the result through `marrow.secure` again. Downloads and disk files are never frameable.

## Shared view data and fragments

`session.share("team", name)` in middleware keeps a value for this request only; a view reads `session.shared("team")`. `marrow.page_or_fragment(req, 200, meta, before, list, after)` sends `list` alone to a script (`X-Requested-With: XMLHttpRequest` or `HX-Request: true`) and the whole page otherwise, with `Vary` set.

## Downloads

```blood
marrow.download("users.csv", csv)                                // text made here
marrow.download_bytes("photo.png", bytes)
marrow.download_file(req, "storage/reports", name, "Report.pdf")  // a file on disk
```

Check first that the visitor may have the file. `download_file`'s path may come from a visitor: `..`, a leading `/`, a backslash, control characters, names starting with a dot and symbolic links all answer 404. The download name is safe in the header whatever it holds. Downloads are `private, no-store`. The name's extension picks the content type (documents, spreadsheets, archives, pictures, audio, video, fonts; anything else is `application/octet-stream`). Files a browser could run as your site (JavaScript, CSS, HTML, SVG, XML, WebAssembly) are `application/octet-stream` too and keep their names, so an uploaded file cannot be loaded by `<script>`, `<link>`, `<object>` or a frame. Every download is an `attachment` with `nosniff` and a `sandbox` content policy. To serve a script or stylesheet of your own, put it in `public/`.

A file, or a range of one, over 16 MiB is streamed 64 KiB at a time by `marrow.serve` and `marrow.serve_broadcasting`, without `Content-Length`; this also holds for `response` and `public/`. A file replaced or removed during its download ends the connection, so the browser sees it failed. HTTP/1.0 has no way to show that, so there such a file is a 505 (behind nginx set `proxy_http_version 1.1`, as DEPLOY.md does). The app's answer for such a file has its status (200 or 206) and headers but no body, and a signed `x-marrow-file` mark, so your error handling leaves it alone; under any other server it is an empty 500, and `http.call` in a test shows the unsent answer.

## File storage

`marrow.disk("storage/app")` is a folder of the app's own files. Paths are relative; `..`, `.`, empty segments, absolute paths, backslashes and symbolic links are refused with `BadPath`, for a source and a destination alike. For a bucket, see [S3](#s3).

| | |
|---|---|
| Files | `put`, `get`, `exists`, `delete`, `append`, `prepend`, `size`, `last_modified`, `download` |
| Copy and move | `copy_to(from, to)`, `move_to(from, to)`, `copy_to_disk(other, from, to)`, `move_to_disk(other, from, to)`; an existing destination is replaced |
| Folders | `list`, `all_files`, `directories`, `all_directories`, `make_directory`, `directory_exists`, `delete_directory` |

`size`, `last_modified` and a copy or move of a file that is not there fail with `std.sys.IoError`. `append` and `prepend` rewrite the whole file, so writers at the same moment can lose a line.

`marrow.filesystems()` holds the named disks `local` (`storage/app/private`, private) and `public` (`storage/app/public`, public under `/storage`); `FILESYSTEM_DISK` names the default. Add your own with `add_disk(name, folder)` and pick one with `disk(name)` or `disk()`:

```blood
pub fn filesystems() -> marrow.Filesystems needs { std.sys.Env, std.sys.Fs } {
    let files = marrow.filesystems()
    files.add_disk("reports", "storage/app/reports")
    files
}
```

In a test, `provide { std.sys.MemFs }` fakes every disk: each starts empty and nothing reaches the real files. Check it with `disk.assert_exists(path)`, `assert_missing(path)` and `assert_contents(path, bytes)`.

### Uploads

Neither the browser's content type nor the file name is trusted: types are read from the file's first bytes (`file.mime_type()`, `file.extension()`, `file.dimensions()`).

`errors.file(field, file)` allows png, jpg, gif, webp, pdf and txt up to 5 MB; `marrow.UploadRules { max_bytes, types }` with `errors.file_within(field, file, rules)` sets your own. Both refuse content that does not fit its type, such as a page renamed to `.png`. Further rules: `errors.image`, `errors.mimes(field, file, ["pdf", "image/*"])`, `errors.extensions` (the sender's file name) and `errors.dimensions(field, file, marrow.Dimensions { min_width: 200, ratio_width: 1, ratio_height: 1 })`. The request body limit still applies.

`disk.store(dir, file, rules)` saves under a random name with the sender's extension when it is allowed and the content fits it, otherwise that of the content; `disk.store_as(dir, "${user.id}.png", file, rules)` under a name you choose (one segment, never the sender's).

A public disk has `disk.url(path)`, which percent-encodes the path; a private one fails with `NoPublicUrl`. Nothing is served until a route does it:

```blood
// r.get("storage", "/storage/*path", STORAGE), and in the handler:
return marrow.public_disk().response(req, req.param(0) ?? "")
```

The handler and the functions above it need `std.sys.Fs`. `response`, `download` and `download_file` take the path as the route gives it and decode it once (a `%` in a file's own name is written `%25`). `response` shows images, PDF, plain text, audio and video; everything else, HTML and SVG among it, is downloaded. Each response has `nosniff` and a `sandbox` content policy, which `marrow.secure` keeps (some browsers will not show a sandboxed PDF inside the page). Answer for a private disk only after checking the visitor.

One file of a public disk can be private: `disk.put_private(path, bytes)` or `disk.set_visibility(path, false)`; `disk.file_visibility(path)` says which. `url` then fails with `NoPublicUrl` and `response` answers 404, while `get`, `download` and attachments still read it. Writes, copies and moves keep it private, and copying an unmarked file of a private disk over it leaves it private. The mark is a hidden file beside it (`.<name>.private`), so a web server that reads the folder itself does not know of it.

`disk.read_stream(path) { chunk => ..; true }?` gives a file in pieces of at most 64 KiB until you answer `false`; `disk.write_stream(path, max_bytes) { buffer => .. }?` writes the pieces you put in `buffer` until you leave it empty, replacing the old file only when the new one is whole and within `max_bytes`.

`marrow.temporary_upload_url(config, "/upload", path, expires, max_bytes, content_type)?` lets a client `PUT` one file's bytes without a session. The link writes only that path, until `expires`, up to `max_bytes` (5 MB by default), and can be used again until then. A changed or expired link is a 403, and download links and upload links do not work as each other.

```blood
// r.put("upload", "/upload/*path", UPLOAD), r.without_csrf("upload"), r.max_body("upload", 10_000_000)
// and in the handler, which with the functions above it needs `std.sys.Fs`:
return session.receive_upload(req, marrow.public_disk())
```

`marrow.temporary_download_url(config, "/files", path, expires)` signs a link to a route such as `/files/*path` with the `signed` middleware, whose handler answers `disk.download(req, path)`.

### Using more in a handler

What a handler may do is what `needs` and `fails` say on it and on each function that calls it: a new app's web routes allow the database, the clock, files, randomness (`store_upload`), printing, the environment (`marrow.setting`) and the mailer (`marrow.send_mail`). The compiler reports one missing name at a time, going up the callers. API handlers (`routes/api.blood`) get only the database, the clock and printing.

The environment a handler reads is a copy taken when the server starts, which `main.blood` puts in `config.environment` (the server's threads cannot share `std.sys.Env`). In a test it is empty unless the test sets `config.environment` before `provide { App.Web(config) }`; `std.sys.Env.Test` does not reach a handler. `.env` is read as before. A handler can therefore read every variable of the server, `APP_KEY` and passwords among them.

**Send mail from a job** and nothing else changes: a job from `make:job` may already read the database, the settings and files, and send. `send_mail(mail, false)` sends before it returns; when the mail is not accepted it fails with `marrow.MailNotSent`, so the job is tried again. With `marrow make:job welcome_email` and `marrow make:mail welcome`:

```blood
// jobs/welcome_email.blood, inside the generated function
let _ = marrow.send_mail(mail.welcome(job.payload), false)?
.None

// the handler
pub fn handle() -> http.Response needs { sql.Db, std.sys.Clock } fails { sql.Error } {
    let _ = marrow.dispatch("welcome_email", "ada@example.com", 0)?
    http.Response.text(200, "Sent")
}
```

A handler that now fails is called with `?` in `routes/web.blood`: `return reports.handle()?`.

**To send from the handler itself**, give the handler what `marrow.send_mail` needs, and call it with `?` in `routes/web.blood`:

```blood
pub fn handle() -> http.Response needs { sql.Db, std.sys.Clock, std.sys.Env, std.sys.Fs, std.sys.Stdio, marrow.Mailer } fails { sql.Error, marrow.MailNotSent } {
    marrow.send_mail(mail.welcome("ada@example.com"), false)?
    http.Response.text(200, "Sent")
}
```

The request waits for the mail server, and a `MailNotSent` that is not caught is reported and answered with a 500. With `true` the mail is queued instead and the request does not wait; code that only queues can call `marrow.queue_mail(mail, marrow.JobOptions {})?`, which needs no `marrow.Mailer`.

Apps made earlier give handlers the environment by copying these from `starter/`: in `app.blood`, the `let env` and `let bare` lines of `App.Web` with their two functions, `std.sys.Env.Fixed(env.clone())` in its `provide`, `through_global` taking `bare`, and `std.sys.Env` in the `needs` of `through_global` and `answer`; `std.sys.Env` in the `needs` of `dispatch` and `answer` in `routes/web.blood`; and `environment: std.sys.Env.vars()` in the `marrow.SessionConfig` of `main.blood`. Older rows may also lack `Fs`, `Random` and `Stdio`, with the `IoError` and `Errno` arms in `app.blood`.

### S3

The package `marrow_s3` gives the same file calls over the local disk or an S3 bucket (AWS, or a service that speaks its protocol), chosen by configuration. It is not part of `vendor/marrow/`, so an app that does not add it carries none of it. To add it, copy `s3/` from this repository to `vendor/marrow_s3/`, add `"vendor/marrow_s3"` to `members` in `workspace.blood`, add the line below to `deps` in `package.blood`, and run `blood pkg lock`:

```
Dep { name: "marrow_s3", caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
```

```
let files = marrow_s3.storage()?              // the disk `FILESYSTEM_DISK` names
files.put("invoices/1.pdf", bytes)?
let link = files.temporary_url(config, "/files", "invoices/1.pdf", 300)?
```

| Variable | Meaning |
|---|---|
| `FILESYSTEM_DISK` | `s3` for the bucket; `local` (default), `public` or one of your own for a local disk |
| `AWS_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | required for `s3` |
| `AWS_SESSION_TOKEN` | for temporary keys |
| `AWS_DEFAULT_REGION` | `us-east-1` by default |
| `AWS_ENDPOINT` | another service, such as `https://minio.example.com:9000` |
| `AWS_USE_PATH_STYLE_ENDPOINT` | `true` to put the bucket in the path; MinIO usually needs it |
| `AWS_URL` | where `url` points, such as a CDN |
| `AWS_PREFIX` | a folder of the bucket the disk stays inside |

`marrow_s3.storage("s3")` asks for the bucket by name, `storage_from(filesystems(), name)` knows your own disks, and `marrow_s3.bucket(marrow_s3.S3Config { .. })` is another bucket. Only keys from the settings are used: there is no instance role or credentials file.

**Wiring.** What calls a `Storage` needs `std.sys.Fs`, `http.Client`, `std.sys.Clock` and `crypto.Crypto` (`response` and `download` also `std.sys.Stdio`, `store` also `std.sys.Random`). A new app's web code has all but `crypto.Crypto`: add it to the `needs` of `App.Web` and of the functions up to your handler. `main.blood` already provides it. The client reaches public `https` addresses only; for a service on your own network, such as MinIO on localhost, list its origin in `HTTP_ALLOW`.

**What differs from a local disk.** Paths follow the same rules, and for a bucket may not hold `?` or `#`. Failures are `marrow_s3.StorageFailed` or `marrow.BadPath`.

- No ACL is sent: the bucket's policy says who may read. `put_private`, `set_visibility` and `file_visibility` fail on a bucket, and `url` gives an address whether or not anyone may use it.
- `response` and `download` redirect the browser to a link that works for a minute, rather than sending the bytes through the app. Types and download names are those of a local disk.
- A `temporary_upload_url` of a bucket cannot limit the size of what is sent (`max_bytes` is for local disks).
- `move_to` is a copy and a delete, and `delete_directory` deletes one object at a time. A copy is limited to 5 GB by S3.
- `write_stream` uploads in 8 MiB parts; set a lifecycle rule that removes unfinished multipart uploads. `get` takes at most 256 MiB (`S3Config.max_download`).
- Uploads of generated `file` and `image` columns stay in `storage/uploads` on the local disk.

**Security.** Requests are signed (SigV4) and server certificates and host names are checked. The signing (`s3.sigv4`) and, with `crypto.Unaudited` and `tls.Unaudited` as a new app has them, the HMAC and TLS are Blood's own and **not audited**; `crypto.awslc` and `tls.awslc` use AWS-LC instead. The driver has been tested against a fake server and AWS's published signing examples, not against AWS itself.

## Sending mail

Mail that is not queued (`marrow.send_mail(mail, false)`) is sent by `marrow.Mailer`: `Mailer.Configured`, which `main.blood` provides, sends it to the server the settings name, or prints it when they name none or `MAIL_MAILER=log`. Queued mail is delivered the same way by `queue:work`, or by `serve` itself when it is on the background queue: `marrow.queue_mail(mail, marrow.JobOptions { queue: marrow.BACKGROUND_QUEUE })?`. Mail queued otherwise, `send_mail(mail, true)` and the account mail included, waits for `queue:work`.

| Setting | Meaning |
|---|---|
| `MAIL_MAILER` | `smtp` or `log`. Unset: `smtp` when `MAIL_PORT` is set, else the log. `log` prints every message in full and sends none, wherever the app runs, so links in them reach the log; `smtp` without `MAIL_PORT` means port 587 |
| `MAIL_HOST` | the server, `127.0.0.1` unless set |
| `MAIL_PORT` | 0 (the default, unless `MAIL_MAILER=smtp`) prints mail: in full where `APP_ENV` is `local`, `development` or `testing`, otherwise only the recipient and subject, and `serve` refuses a `MAIL_HOST`, `MAIL_USERNAME` or `MAIL_PASSWORD` without a port. Queued mail is printed by `queue:work` (which `marrow dev` runs); elsewhere than a development machine its job then fails, to be sent by `queue:retry` once a port is set |
| `MAIL_ENCRYPTION` | `starttls`, `tls` or `none`. Unset: `tls` for port 465, `none` for this machine, else `starttls` |
| `MAIL_USERNAME`, `MAIL_PASSWORD` | sign in with `AUTH PLAIN` or `AUTH LOGIN` |
| `MAIL_FROM_ADDRESS` | the sender's address; `MAIL_FROM` is read when it is unset |
| `MAIL_FROM_NAME` | the sender's name, else `APP_NAME` |
| `MAIL_CA_FILE` | a PEM file trusted **instead of** the system's authorities, for a private mail server |

Certificates are always checked. `starttls` fails when the server does not offer it, and a password is never sent unencrypted to another machine. A delivery is given up after 30 seconds. Blood's TLS speaks **TLS 1.3 only**, so a server limited to TLS 1.2 is refused; it is also unaudited. For such a server, or one needing another sign-in method (OAuth, CRAM-MD5), keep a relay on this machine. There is no HTTP provider transport.

With a mail server set, `serve` and `queue:work` need `APP_KEY` and refuse to start on a `MAIL_` setting that cannot work, before any job loses a try. Queued mail and notifications are encrypted with `APP_KEY` in the `jobs` table; keys in `APP_PREVIOUS_KEYS` still open them, and jobs queued before an upgrade are delivered as they are. Without a key they are stored in the clear with a warning.

A message is from `MAIL_FROM_ADDRESS` unless it sets its own `from` (`from: "Billing <billing@example.com>"`), which the server is then told too, so it must be an address your server lets you send as. Never take it from a visitor; put theirs in `reply_to`. `marrow.send_mail(mail, true, 3600)` queues a message to be delivered no sooner than an hour from now. Mail that is not queued ignores the delay. `marrow.queue_mail(mail, marrow.JobOptions { queue: "mail", tries: 5 })` queues one with a named queue, tries, backoff or a timeout of its own.

A 5xx reply fails the job at once (`queue:retry` gives its tries back). A 4xx reply or a network error is tried again after 10 seconds, then 60. Every message has `Date` and a `Message-ID` that is the same on each try.

An address needs an `@`, at most 64 bytes before it and 254 in all, a domain of letters, digits and hyphens, and only ASCII; a subject has no control characters. `send_mail` and `queue_notification` queue nothing that fails this and print why (unqueued, `send_mail` fails with `MailNotSent`); `marrow.mail_fault(mail)` tells you first.

Apps made before this need `marrow.require_mail_settings()?` at the start of `serve` and `queue:work` in `main.blood` (with `marrow.BadMailSettings` in the `fails` lists) for the startup check. `send_mail`, `queue_notification` and `deliver_notification` now need `std.sys.Env` and `std.sys.Fs`; add them where `blood check` asks. For `send_mail` and for background mail see [UPGRADE.md](UPGRADE.md#sending-mail-without-the-queue-and-from-the-background-queue).

## Mail extras

`marrow.Mail` also takes `cc`, `bcc`, `reply_to` and `inline`: `inline: [marrow.attach("logo.png", bytes, "image/png")]` shows as `<img src="cid:logo.png">`. For display names write `Name <address>`, which `marrow.mail_to(name, address)` does, and `and_to: [..]` adds recipients to the `To` header. An address holding spaces, line breaks, commas or angle brackets, or a name holding line breaks or angle brackets, stops the message. So does a line break in the date, or a space, line break or angle bracket in the Message-ID, given to `smtp_message`. A long subject is folded, and plain text with a line over 998 bytes is sent in base64. Connecting, signing in and the commands may take 30 seconds together; the message then gets a second more for each 100 KiB and the server's answer two minutes, within 270 seconds for the whole delivery, attachment downloads included.

**Your own templates.** A template is a function in your app that returns `html.Html`, so every value in it is escaped. `marrow.mail_button(url, label)` (links only `http`, `https` and `mailto`), `marrow.mail_panel(content)` and `marrow.mail_table(headings, rows)` are ready-made pieces.

```blood
// resources/views/mail/shipped.blood
namespace views.mail.shipped

pub fn show(number: str, url: str) -> html.Html {
    let track = marrow.mail_button(url, "Track it")
    html"<p>Order $number is on its way.</p>$track"
}
```

`marrow.mail_view(to, subject, views.mail.shipped.show(number, url), footer)` puts it in `mail_layout` and writes the plain-text `body` from it. For your own frame, set `html` to your page and `body` to `marrow.mail_text` of it.

**Headers and tags.** `headers: [marrow.mail_header("List-Unsubscribe", "<https://..>")]` and `tags: [marrow.mail_tag("kind", "invoice")]`. A header the message's own fields set (`To`, `Subject`, `Content-Type`, ..) or one with a line break is refused. Tags are ASCII letters, digits, `_` and `-`, and travel as `X-Tag: kind=invoice`.

**Files.** `marrow.attach_file(marrow.disk("storage/app"), path)?` reads a file of a disk, which refuses a path that leaves it. `marrow.attach_path("resources/terms.pdf")?` reads a file that ships with the app and refuses absolute paths, `..`, links and dot files; never give it a path a visitor chose. Both read at once, so a queued message carries the bytes. `marrow.attach_url("https://cdn.example.com/brochure.pdf")` is instead downloaded when the mail is delivered (30 seconds a file with its 5 redirects and 120 seconds for all of a message's, so a queued job ends before it is taken again; at most 10 URLs, within the same 25 MiB). The URL must be `https` with no user name or password, and it may come from a visitor: names resolving to local, private or other non-public addresses are refused, at each redirect too. A refused URL, a 4xx answer or too large a file fails the job at once; other failures are retried. Printed mail downloads nothing.

**Preview.** Route a handler to `session.mail_preview(req, mail)` to see a message in the browser (`?part=text`, `?part=source`). It answers only with `APP_DEBUG=true` on a local address, like the debug page, and is a 404 anywhere else.

**Languages.** `config.languages.t(locale, key, values)` and `t_choice` translate a line for any locale, such as one stored on the user; `session.t` uses the visitor's. The sign-in pages' emails follow the visitor (a password-reset link takes the account's saved language when it has one): their keys are `Reset your password`, `Open this link within an hour: :link`, `Verify your email address`, `Open this link within a day: :link`, `Your email address was changed` and `If this was not you, contact the site's owner.`. `mail_view(.., lang: "pl")` sets the page's `lang`.

## Application cache

Needs `marrow.service_migrations(n)`. Every entry has a lifetime in seconds.

```blood
marrow.cache_put("greeting", "Hello", 600)?
let greeting = marrow.cache_get("greeting")?
let total = marrow.cache_remember("posts:total", 3600, || -> i64 { 42 })?
```

Also `cache_add` (only if absent), `cache_pull`, `cache_has`, `cache_touch`, `cache_forget`, `cache_flush`, `cache_increment`, `cache_decrement`, `cache_many` (values in the order of the keys), `cache_put_many` (`(key, value)` pairs, one lifetime; up to 1000 are written as one statement), and `cache_put_json`/`cache_get_json` for types with `@derive(std.Json)`. When making the value can fail, use `cache_try_remember` with `{ => try load() }`: it gives a `Result`, and a failure is not kept. `cache_increment` fails on a value that is not a whole number, or a sum past the ends of an `i64`, and leaves it as it is. As in Laravel, a cache or lock key over 255 bytes is stored under its SHA-256 (after its first bytes, so prefixes still match). A lock's owner token can be passed on, for example in a job's payload: `marrow.refresh_lock(name, owner, seconds)` extends it for whoever holds that token, `lock_owner(name)` says who does, and `release_lock` gives it up. As in Laravel Rust there is no forever and there are no tags.

**Prefixes.** `marrow.prefixed_cache("shop:")` has `put`, `get`, `many`, `decrement`, `remember`, `flush` and the rest, under that prefix; its `flush` removes only its own entries. There is no app-wide prefix setting: each app keeps its cache in its own database.

**Upkeep.** `marrow cache:clear [--prefix=P]` (or `cache_flush`) empties the cache; with `-q` it and `cache:prune` print nothing. Held locks (`lock`, unique jobs, `without_overlapping`, scheduled tasks), what running jobs asked of the queue, a `queue:restart`, paused queues and a `schedule:interrupt` stay; rate limits are in another table and are not touched. Expired entries are never read but stay in the table until `cache:prune` (or `cache_prune`) deletes them: run it from cron, or call `marrow.cache_prune` in a scheduled task. **Apps made earlier** add the two commands by copying the `cache:clear` branch from `starter/main.blood`.

**Stale-while-revalidate.** `marrow.cache_flexible("stats", 60, 600, || -> i64 { count() })` keeps a value for ten minutes and calls it fresh for one. After that, one caller makes it again while the others still get the old one. Unlike Laravel, that caller waits for it: Blood cannot run work after a response. `cache_try_flexible("stats", 60, 600, { => try count() })` takes a `make` that can fail: with nothing kept the failure is returned, and when a stale value cannot be made again that caller gets the old one and the failure is printed (the error type needs `@derive(Show)`).

**Memo and once.** `let memo = marrow.cache_memo()` in a handler or job reads each key from the database once; `memo.put`, `forget`, `increment` and the rest are read back afresh. `let plans: marrow.Once<str> = marrow.once_values()` then `plans.get("team:4", { => load_plan(4) })` makes a value once. Both live in your variable, so nothing carries over to another request.

**Stores.** `marrow.CacheStore` is a service (`get`, `put`, `add`, `increment`, `forget`, `flush`, and `marrow.stored_remember`) with layers you choose: `marrow.DatabaseStore`, `marrow.MemoryStore(10000)` (this process only, at most that many entries, empty after a restart) or one you write for another backend, which reports `marrow.CacheFailed`. `provide { marrow.DatabaseStore, marrow.MemoryFallback(1000) }` answers from memory while the database store fails; `forget` and `flush` still fail then. `marrow.RedisStore` keeps them in [Redis or Valkey](#redis-and-valkey). To use a store in handlers, provide it in `serve_app` around `App.Web` and add `marrow.CacheStore` to the `needs` of what reaches it (tests that provide `App.Web` need a store too; the ones `make:resource`, `make:test` and `make:island --sync` write get it from the layer's `needs`). The `cache_*` functions, locks and rate limits always use the database.

## Redis and Valkey

A cache store and a queue on a Redis or Valkey server, beside the database ones. Nothing uses them unless you say so. The client is Blood's early `redis` package, and its TLS is unaudited.

```blood
let server = marrow.open_redis()?          // REDIS_URL, else redis://127.0.0.1:6379
defer marrow.close_redis(move server)
provide { marrow.RedisStore(server), marrow.MemoryFallback(1000) } { .. }   // the second is optional
```

The address is `redis://[user:password@]host[:port][/database]`; a password belongs in `REDIS_URL`, not in code. `rediss://` uses TLS and checks the certificate against the system's authorities, or against the PEM file named by `REDIS_CA_FILE` (`?tls=verify-full` also refuses an IP address). Connecting gives up after a second and a command after five (`?connect_timeout_ms=`, `read_timeout_ms=`, `write_timeout_ms=`). Connections are opened when needed, kept, checked with a `PING` after a second idle and replaced once the server has closed them. While the server is away each call fails at once or at the time limit, with `marrow.CacheFailed` or `marrow.RedisFailed`; a command is never sent twice. The server needs `tls.Tls` provided, as mail does.

**Cache.** `marrow.RedisStore(server)` is a `marrow.CacheStore`. Keys start with `REDIS_CACHE_PREFIX` (`marrow_cache:`), and `flush` removes only those, unlike Laravel's, which empties the whole database. `cache_*`, locks, rate limits and `cache:clear` still use the app's database.

**Queue.**

```blood
marrow.redis_dispatch(server, "report", "7")?
marrow.redis_dispatch(server, "report", "8", marrow.JobOptions { delay: 60, tries: 5, backoff: [10, 60], queue: "high" })?
let ran = marrow.redis_work(server, { job => jobs.handle(job) }, ["high", "default"])?
```

`redis_work` runs what is ready and returns, so call it in a loop with a pause from a [command of your own](#console-commands). A running job's reservation is renewed, a job whose worker dies comes back after five minutes, and a job is run at least once. Failed jobs stay in Redis: `redis_failed_jobs`, `redis_retry_failed`, `redis_clear_queue` and `redis_queue_size`. Keys start with `REDIS_QUEUE_PREFIX` (`queues:`). Give the server `maxmemory-policy noeviction` and persistence if jobs must not be lost, and keep a cache that may evict on another server.

It does less than the database queue: there are no unique or debounced jobs, chains, batches, job context, timeouts, `retry_for`, `max_exceptions`, pausing or queue events; `release_job`, `delete_job` and `fail_job_now` fail on a Redis job; the `queue:*` commands, `QUEUE_CONNECTION`, mail and notifications stay on the database. A dispatch is not part of a database transaction, so inside one use `work.after_commit`. There is no cluster or Sentinel support.

## Notifications

`marrow.notify(user_id, message, url)` stores one for the `/notifications` page, which links `url` only when it is a path of this site (one leading `/`, no backslash or control character); `unread_count`, `mark_read` and `mark_all_read` go with it. The page shows 50 at a time, with links to older ones (`?page=2`); a screen of your own has them in `screen.newer` and `screen.older`. In your code `marrow.notifications_for(user_id)` is the latest 50, `notifications_for(user_id, page, per_page)` any page, and `notification_page(user_id, asked)` also says whether an older one follows. `delete_notification(user_id, id)`, `delete_read_notifications(user_id)` and `delete_notifications(user_id)` remove them. To queue it, with mail alongside (needs `queue:work`):

```blood
marrow.queue_notification(user.id, marrow.Notice {
    message: "Invoice paid",
    mail: .Some(marrow.Mail { to: user.email.clone(), subject: "Invoice paid", body: "Thank you." }),
})?
```

Apps made before this need the `marrow.NOTIFICATION_JOB` branch in the `queue:work` loop of `main.blood`.

## Events

`events/listeners.blood` names what happens in the app as the variants of an enum, lists each event's listeners and runs a listener by its name. Blood cannot keep a function that reads the database or fails, so a listener is a name in that list and a branch of `listen`.

```blood
@derive(std.Json)
pub enum Event {
    Shipped { order: i64 }
}

fn listeners(event: Event) -> Vec<marrow.Listener> {
    match event {
        .Shipped { .. } => [marrow.listener("thank"), marrow.queued_listener("invoice", marrow.JobOptions { tries: 5 })]
    }
}
```

`marrow make:event Shipped` adds a variant, its empty list and its `event:list` row, and `marrow make:listener thank Shipped` a listener in `events/` that hears it (without an event name, list it yourself).

`events.dispatch(events.Event.Shipped { order })?` takes the listeners in order. One added with `marrow.listener` runs at once, and the first failure stops the rest and comes back to the caller. One added with `marrow.queued_listener` becomes a job of its own, run by `queue:work` with the delay, tries, backoff and queue given (it needs `queue_migrations`). `listeners` receives the event, so it can leave one out for some events.

Inside a transaction, listeners wait for the commit and never hear an event that rolls back, as in Laravel Rust. Inside `marrow.transaction`, dispatch with `events.dispatch_in(mut work, event)` and run what it held in the transaction's last closure:

```blood
{ name, payload => if name == marrow.LISTENER_JOB { events.run_held(payload)? } }
```

A closure that leaves those names out runs nothing for them. The transaction body returns a `Result` made with `try`, which takes one kind of failure, so catch `marrow.Abort` around `dispatch_in` there.

A plain `dispatch` cannot hold a listener: it has no `work` to name it to, and Blood cannot keep the listener in a value. In a transaction whose queries run under `sql.InTx` (`sql.tx_write` too) it fails with `sql.Error.Transaction` before any listener runs, rather than run one early or lose it. With `sql.tx_write`, dispatch after it returns. Outside a transaction listeners run at once.

A listener added with `marrow.at_dispatch_listener` runs at the dispatch even inside a transaction: its writes roll back with it, but anything else it does (printing, calling another server) is not undone. Queued listeners are queued by either `dispatch` and run only if the transaction commits. [UPGRADE.md](UPGRADE.md#listeners-inside-a-transaction) says what an app made earlier changes.

A test keeps events from their listeners with `marrow.Events.Fake`, or `marrow.Events.Only(["Shipped"])` or `marrow.Events.Except([..])` by variant name, and reads them back:

```blood
provide { marrow.Events.Fake } {
    events.dispatch(events.Event.Shipped { order: 7 })?
    assert marrow.faked_events("Shipped").len() == 1
}
```

Code that dispatches lists `marrow.Events` in its `needs`, and so does everything up to it: from a handler that is `routes.answer`, `routes.dispatch`, `App.Web` in `app.blood` and `serve_app` in `main.blood`. `main` already provides `marrow.Events.Live`; a test that dispatches, or that provides `App.Web`, has to provide it or a fake (the tests the generators write from then on do). A listener is a branch of `listen`, so what any listener needs is in the rows of `listen` and `dispatch`, and `run_queued`. Apps made earlier copy `events/listeners.blood` from a new project, provide `marrow.Events.Live` in `main` and add `if job.name == marrow.LISTENER_JOB { return events.run_queued(job) }` to `jobs/handle.blood`.

## Broadcasting

The server can push events to open pages on public, private and presence channels, over [server-sent events](https://developer.mozilla.org/docs/Web/API/EventSource) or WebSockets (presence needs WebSockets). It is off until it is installed:

```bash
marrow install:broadcasting
```

This adds the table to `database/migrations.blood`, writes `channels.blood` with `App.Channels` (each user's own channel, `private-users.<id>`, to start from) and makes `main.blood` serve with `marrow.serve_broadcasting_ticking`, so `bootstrap.ticks()` keep running. Running it again changes nothing. An app whose vendored Marrow has no `serve_broadcasting_ticking` is told to update it first.

By hand, or to see what it did, there are three things:

1. Add the table to `database/migrations.blood`, after the last `marrow.` line: `all.append_move(marrow.broadcast_migrations(36))`. A new app's list leaves 36 for this one. Marrow's numbers stay below 101, where your own start, and `migrate` runs this one even after yours have run.
2. Say who may listen to private channels, and who may join presence channels. `channel` is the name without `private-` or `presence-`, and anything not allowed is refused:

```blood
pub layer App.Channels: marrow.Channels needs { sql.Db } {
    fn allows(user: marrow.User, channel: str) -> bool fails { sql.Error } {
        if marrow.channel_params("orders.{user}", channel) is .Some(found) { return found[0] == "${user.id}" }
        false
    }
}
```

3. In `serve_app` in `main.blood`, replace the `marrow.serve_ticking` line with `provide { bootstrap.Ticking, App.Channels } { marrow.serve_broadcasting_ticking(options, config, bootstrap.ticks(), .Some(signals))? }`. Without ticks it is `marrow.serve_broadcasting(options, config, .Some(signals))`. An app with public channels only provides `marrow.Channels.Refuse`.

Send with `marrow.broadcast("news", "posted", json)?` or `marrow.broadcast_private("orders.7", "shipped", json)?`, from a handler or a queued job. Both `need { sql.Db, std.sys.Clock }`, and so does everything that calls them: add `std.sys.Clock` to the `needs` of a handler that has only `sql.Db`, a generated `store` or `update` included. Both also fail with `marrow.BroadcastRefused` (a channel or event name that is not plain, or data over 16 KiB), which `routes.dispatch` does not take, so turn it into an `Abort` where you send:

```blood
fn announce(channel: str) needs { sql.Db, std.sys.Clock } fails { sql.Error, marrow.Abort } {
    try { marrow.broadcast_private(channel, "changed", "{}")? } catch {
        marrow.BroadcastRefused { .. } => { fail marrow.Abort { status: 500 } }
        e => { fail e }
    }
}
```

Inside a transaction it is sent only if the transaction commits. Listen in the page with `public/channels.js`, loaded before your own script:

```html
<script src="/channels.js" defer></script>
<script src="/app.js" defer></script>
```

```js
Marrow.channel("board")
    .listen("card.moved", (card) => move(card))
    .reload(() => load())
    .error((event) => showOffline());
Marrow.private("orders.7").listen("shipped", (order) => {});
Marrow.leave("board");
```

`data` that is JSON arrives parsed. Messages sent while a page is not connected are not sent again, so `reload` runs each time a channel starts to be heard, after every gap, and once if it is refused: fetch the current state there. A refused or lost stream is retried with growing pauses, and leaving the page under [instant navigation](#instant-navigation) leaves its channels.

**Many tabs.** A browser opens only six HTTP/1.1 connections to one host, so the tabs of one signed-in user share a stream: one of them holds a [Web Lock](https://developer.mozilla.org/docs/Web/API/Web_Locks_API), listens for all, and passes on what it hears over a [BroadcastChannel](https://developer.mozilla.org/docs/Web/API/BroadcastChannel). When it is closed, crashes or stops answering (a phone suspends background tabs), another takes over and every tab's `reload` runs. Tabs may listen to different channels. A private channel is still checked for each channel by the session cookie, one refused does not stop the others, and a page made for one user hears nothing private once the browser is signed in as another. Both APIs need HTTPS or `localhost`; without them, as on `http://192.168.1.5:3000`, each tab holds a stream of its own, and the seventh page will not load while six are open. [Islands](#islands) with `data-subscribe` listen through `channels.js` too.

Without the helper it is an `EventSource` on `/broadcasting?channel=board,private-orders.7`, whose events are `{channel, data}`.

The request's log line shows what was sent: 200 for a stream that opened, or the refusal's status. Apps that only call `marrow.serve` answer 501.

`data` is the text that was sent, so parse it again if it is JSON. If one channel of a stream is refused, the whole stream is (403), and the browser stops trying. Requests from another origin are refused. A private stream needs a signed-in browser session: it is checked before each message and every 5 seconds, and signing out, "sign out everywhere else" or a password change ends it. Every stream ends after an hour and the browser opens a new one. Messages sent while a page is not connected are not sent again. Channel and event names are 1 to 100 letters, digits, `_`, `-`, `.`, `:` or `|`; data is at most 16 KiB.

### WebSockets and Laravel Echo

An app without accounts need not register the sign-in pages to broadcast: register `marrow.broadcast_routes(mut b)?` in place of `marrow.auth_routes`, and in `handle`, after the session and CSRF checks, `if marrow.broadcast_response(req) is .Some(answer)` answers with it. [examples/emoji-grid/app.blood](examples/emoji-grid/app.blood) does this.

`serve_broadcasting` also speaks the Pusher protocol, as Reverb does, so Laravel Echo and pusher-js work. There is no separate server, and the key is always `marrow`:

```js
new Echo({
    broadcaster: "reverb", key: "marrow",
    wsHost: location.hostname, wsPort: location.port || 80, wssPort: location.port || 443,
    wsPath: "/broadcasting", forceTLS: location.protocol === "https:", enabledTransports: ["ws", "wss"],
    auth: { headers: { "X-CSRF-Token": csrfToken } },
});
```

Put the token in the page yourself (`session.token()`); `/broadcasting/auth` refuses a request without it. An event's name is given to Echo with a leading dot: `.listen(".shipped", ...)`.

A presence channel is refused unless the same layer also defines `member`. It answers what the other members see about the user, as JSON:

```blood
    fn member(user: marrow.User, channel: str) -> Option<str> fails { sql.Error } {
        if marrow.channel_params("room.{id}", channel) is .Some(_) { return .Some("{\"name\":${std.json.encode(user.name)}}") }
        .None
    }
```

Send with `marrow.broadcast_presence("room.1", "moved", json)?`. Joining takes the signature from `/broadcasting/auth`, and the connection's own sign-in and your rule are checked again when it joins, before each message and every 5 seconds; a connection that fails is closed. Client events and members coming and going trust a check up to 3 seconds old. Signed-in members of a private or presence channel may whisper (`client-` events) to each other; the server adds the sender's `user_id` on presence channels. The handshake needs this site's `Origin`, with the scheme of `APP_URL`: behind HTTPS, set `APP_URL` to the `https://` address, or browsers are refused (streams that send an `Origin` too).

Limits: 32 channels and 100 messages in 10 seconds per connection, 10 client events a second per user, 10 KiB per message from a client, 100 members per presence channel. Connections count against the same two settings as streams. A connection that does not keep reading is dropped after 10 seconds, or sooner when more than 8 MiB wait for it. Presence is held in one process: behind several, each lists only its own members, though broadcasts reach all. There is no `toOthers`, cache channels, Pusher HTTP API or TLS of its own (put a proxy in front).

### Limits and streams

A stream holds a connection, not a thread, so other requests carry on. `BROADCAST_CONNECTIONS` (1000) bounds the streams in all, never more than half of `WEB_MAX_CONNECTIONS`; guests may fill half of them, and one user `BROADCAST_PER_USER` (10). Past a bound the answer is 503. Blood does not give the client's address, so one visitor can fill the guests' half. A reader more than 64 KiB behind is dropped.

Each serving thread with a stream reads the table four times a second, so a message takes up to about a quarter of a second. Sending does not make cached public pages render again.

## Cache headers

Responses are `private, no-store` unless you say otherwise. Let a route be cached in `routes.table`:

```blood
r.cache_headers("pricing", marrow.CacheHeaders { public: true, max_age: .Some(300), etag: true })
```

The fields are Laravel's directives: `public`, `no_cache`, `no_store`, `must_revalidate`, `immutable`, `max_age`, `s_maxage` and `etag` (a `304` to a browser that has the page). Only a `200` to a `GET` or `HEAD` changes, and a `Cache-Control` the handler sets wins. Unlike Laravel, a request with a session cookie or an `Authorization` header, and a response with a cookie or a CSRF token, stays `private, no-store`; a handler's own `public` is taken back for them too. If your app tells visitors apart some other way (another cookie, their address), do not make those routes `public`.

A `public` response gets `Vary: Cookie, Authorization, Accept-Language`, and a private one with `max_age` gets `Vary: Accept-Language, Cookie`. The app applies them with `table.cached(req, response)` in `app.blood`, after the session is saved. **Apps made before this** need that call to use `cache_headers`; `starter/app.blood` shows where.

## CORS

A new app lets pages on any origin call `/api/`, without cookies, as Laravel does: `main.blood` wraps it in `marrow.CrossOrigin(marrow.Cors {})`, which also answers preflight requests. To narrow it:

```blood
let origins: Vec<str> = ["https://app.example.com", "https://*.example.dev"]
provide { marrow.CrossOrigin(marrow.Cors { origins, max_age: .Some(600) }) } { .. }
```

`paths` are prefixes, `methods` and `headers` allow what is asked when empty, and `exposed` names response headers a script may read. `credentials: true` lets cookies through only for origins you listed or matched with `https://*.domain`, never for `*` (Laravel echoes any origin there; Marrow does not). Paths outside `/api/` use the session cookie, so add them only with care. **Apps made before this** send no CORS headers until they add the wrapper.

## Trusted hosts

**HSTS** (`Strict-Transport-Security`) is off by default. `HSTS_MAX_AGE=300` sends it with every response, and `HSTS_INCLUDE_SUBDOMAINS=true` covers the subdomains too. A browser that has seen it over HTTPS refuses plain HTTP to the host until the time runs out, so start short and raise it (31536000 is a year) once HTTPS works everywhere it covers; `HSTS_MAX_AGE=0` tells browsers to forget. Apps made earlier add `marrow.Hsts(marrow.hsts_setting()?)`, read as `allowed_hosts` is, last in the `provide` of `TrustHosts` in `main.blood`. A proxy that already sends the header needs none of this.

With `APP_URL` set, only requests for its host or a subdomain of it are answered; others get a 400, as Laravel's `TrustHosts` does. Without `APP_URL` any host is served, which stands in for Laravel's `local` environment. Name hosts yourself with `marrow.TrustHosts(["example.com", "*.example.com"])`. `X-Forwarded-Host` is read only as under [Body limits and proxies](#body-limits-and-proxies), so otherwise a proxy must pass `Host` through. **Apps made before this** check nothing until they add the wrapper in `serve_app`.

## Body limits and proxies

`r.max_body("hook", 4096)` sets the largest body, in bytes, a named route takes, instead of 1 MB (6 MB with uploads). A larger one gets a 413 before the application runs. Timeouts are for the whole server (`WEB_REQUEST_SECONDS`, `WEB_STALL_SECONDS`): Blood's `http.RoutePolicy` has no timeout.

No forwarded header is read unless you ask: `APP_TRUST_PROXY=true` reads `X-Forwarded-For`. There is no list of proxy addresses, since Blood's `http.Request` does not carry the peer's; the server listens on `127.0.0.1` only, so the peer is on the same machine.

Behind a proxy that ends HTTPS or sends its own `Host`, `APP_TRUST_FORWARDED=proto,host` names the other headers to believe (none by default). `marrow.request_scheme`, `request_host` and `request_root` take `marrow.trusted_forwarded()` and answer with them; the last value wins, the one your proxy wrote. To check the forwarded host against `APP_URL`, use `marrow.TrustForwardedHosts(marrow.app_hosts(), marrow.trusted_forwarded())` in place of `marrow.TrustHosts(..)` in `main.blood`. With `host` named, the CSRF, origin and `Referer` checks compare with that host too: the starter gives the list to them as `forwarded: marrow.trusted_forwarded()` in its `SessionConfig`, which an app made earlier adds to `main.blood`, and your own calls of `cross_site`, `referer_path` and `redirect_back` take it as their last argument. Turn this on only when your proxy sets these headers on every request. Signed URLs and links in mail still come from `APP_URL`.

## Caching and public pages

Nothing is cached unless you say so. Every response is `Cache-Control: private, no-store` except files in `public/` and public pages.

The home page of a new app and the list and record pages of generated resources are public pages.

**Hidden files.** `marrow.public_file(req)` serves `public/` and answers 404 for any file or folder whose name starts with a dot, such as `.git` or a stray env file; `public/.well-known/` is served. Apps made earlier replace the `http.serve_file(..."public"...)` call in `app.blood` with it.

**Assets.** `href="/file"` and `src="/file"` links to files in `public/` get `?v=<content hash>`. The server remembers each hash and reads a file again only when its size, times or inode change. That address is kept for a year (`immutable`); any other address is revalidated with its `ETag` (`304`).

**Vite.** `marrow.vite_tags(["resources/js/app.js"])` anywhere in a page, public ones too, puts the entry's tags in the head: from `public/build/manifest.json` (its stylesheets, module script and preloads of its imports), or, while `public/hot` names a dev server on this machine, from that server, with hot reload. Configure Vite with `build: { outDir: "public/build", manifest: "manifest.json" }` and have the dev server write its address to `public/hot`, as `laravel-vite-plugin` does. The content security policy allows the dev server only when `APP_DEBUG` is on and `APP_HTTPS` is off (the `marrow.allow_vite` line in `app.blood`; apps made earlier copy it). Inline scripts, such as React's refresh preamble, stay blocked. Files under `public/build/assets/` are named after their content, so they get no `?v=`; they are revalidated, and `ASSET_URL` moves them too. Marrow does not install Node or Vite.

**File hashes in production.** Given `production` (`marrow.in_production()`), `pages.stamped` asks the file system about a linked file at most once a second, so a replaced file in `public/` gets its new address within a second. Elsewhere it asks on every page. Requests for the files themselves are always checked. Apps made earlier add `production: marrow.in_production()` to their `SessionConfig` in `main.blood` and make their cache with `marrow.PageCache.for_server(config)` in `app.blood`.

**Asset host.** Set `ASSET_URL=https://cdn.example.com` (a path may follow) and pages' fingerprinted links point there; the content security policy then allows that host (only the path, when there is one) for styles, scripts, images, fonts, media and manifests. Framed documents stay on the app. The host must serve your `public/`, for example as a CDN that pulls from the app; it needs to send CORS headers for fonts and module scripts, which browsers otherwise refuse from another host. Pages with islands are left on the app's own host. `marrow.asset_url(base, "/logo.png")` builds one address, for example for mail. Apps made earlier add `marrow.AssetHost(marrow.setting("ASSET_URL", ""))` to the `provide` of `TrustHosts` in `main.blood`, and `asset_url: marrow.setting("ASSET_URL", "")` to their `SessionConfig`, so that public pages' `ETag`s change with it.

A page with nothing to fill in is sent as it is, without copying. `marrow.public_response` returns a finished page, so apps made earlier can skip the second pass over it: copy the public branch of `starter/app.blood`.

**Public pages** are opt-in, per route, in `routes/web.blood`:

```blood
r.get("about", "/about", ABOUT)
r.fixed_page("about")                // page comes from fixed_pages
r.get("feed", "/feed", FEED)
r.data_page("feed", .{ reads: ["posts"], vary: ["q"] })   // from data_pages, reads ?q=
```

A public page is not a handler that returns a response. It gets a `marrow.Visit` (the path's `{...}` parts and the query values you declared, nothing else) and returns a `marrow.PublicPage` (title, description, canonical and a body, which is a list of pieces: `.Html(markup)`, or `.Inline(id, args)` for a [part](#parts)). It has no session, cookie or headers, so it cannot differ by visitor. `fixed_pages` has no `needs`, so the compiler refuses a database or clock call in it. `data_pages` has `needs { sql.Db }`. This is as strong as your code: a page that `provide`s its own capability, or reads a private table by an id in the address, is still yours to get right. A route with middleware is never public.

Every guest is given the same copy. A signed-in visitor is given it under their own account menu, made on the server, so it needs no JavaScript and no second request: that response is `private, no-store`, as is one for a message that waits or a page with an inline personal part. `PublicPage.account` is `.Inline` by default. `.Lazy` gives signed-in visitors the shared copy too, with the signed-out menu until `marrow.js` puts their own in its place (without JavaScript it stays), and `.Hidden` leaves the menu out. Reading pages keeps a session alive, a guest's too: a page asked for with a session saved more than a minute ago is sent `private, no-store` with the cookie saved again, not as the shared copy or a `304`. A fetch ahead saves nothing, and a visitor without a session is sent no cookie.

| Request | Response |
|---|---|
| a guest, and a signed-in visitor of a `.Lazy` or `.Hidden` page | the shared copy; `public, max-age=0, must-revalidate`, `ETag` |
| signed in with the menu inline, a message waits, an inline personal part, or a session due to be saved | their own; `private, no-store`, `Vary: Cookie` |

**Generated resources** made `public` keep the list (per page number or cursor; searches are built each time) and each record page, with its child lists (per page of each). `index_page` and `show_page` in the handlers build them and are not told who is asking, so **everyone sees the same records**. To show some records only to some people, remove the `data_page` line or protect the route (`r.protect("stories.show", "auth")`): the page is then built per request through `dispatch`, where `marrow.page_for` takes the same shared page, and you can check the session there. The generated test expects the pages to be public. Sign-in forms and create and edit forms are never kept.

**Warming.** `serve` calls `marrow.warm(routes.table())` after migrating: it asks for every public page without `{...}` in its path as a signed-out visitor, so the home page and resource lists are built before the first visitor arrives. A deploy restarts the server, so it warms too.

**When a stored page is built again.** `data_page` says what the page reads:

```blood
r.data_page("posts.show", .{ reads: ["posts", "comments"], max_age: 3600 })
```

A write to a listed table, by any thread, server process, `queue:work`, `db:seed` or a database shell, makes the next request build the page again, and writes to other tables leave it. **List every table of every join and child list: a table left out leaves the page stale until a listed one changes.** Leave `reads` out and any write rebuilds it, which is slow but not wrong. `serve` refuses to start when a name is not a counted table. For data from elsewhere read `"tag:weather"` and call `marrow.purge("weather")` when it changes. A migration drops every stored page. `login_attempts`, `rate_hits`, `user_sessions`, `jobs`, `api_tokens`, `broadcasts` and the key-value `cache` table are never counted, so visitors and the scheduler cannot empty the cache: purge a tag for a page that shows a value from one. A page that depends on the time needs `max_age` (seconds); there is no time limit otherwise. Triggers do the counting (table `marrow_versions`), so on PostgreSQL the database user must own the tables. The cache is in memory, one for each server process: 200 pages, 200 KB a page, 8 MB in all, least recently used dropped first. A page that writes to the database is shown but not kept. An old page is never shown after a counted write: the next request builds the new one while it waits.

Run migrations with `marrow.migrate`, not `sql.migrate`. Blood refuses `ALTER TABLE ... RENAME` and `DROP COLUMN` while the database holds triggers; `marrow.migrate` and `migrate:rollback` remove them first (`marrow.unwatch`) and the next cached page puts them back.

A guest gets no session cookie until there is something to keep: a form with a CSRF token, a message, or a sign-in.

`r.shared_max_age("posts.index", 60)` lets a CDN or proxy answer for a route on its own for 60 seconds (`s-maxage`): what it gives may be that old, and messages do not show on that page. Without it a CDN may sit in front with no setup and stays correct, because it asks each time. Marrow purges nothing.

### Parts

A part is a piece of a public page that is kept and rebuilt on its own, such as a list of the latest comments on an otherwise unchanging page:

```blood
r.shared_part("latest", "/_part/latest", LATEST, .{ reads: ["comments"] })   // in routes/web.blood
body: [.Html(views.home.index()), .Inline(LATEST, [])]                       // in a page
```

`shared_parts` in `routes/web.blood` makes its markup. Like `data_pages` it has the database and is not told who is asking, so it may show only what everyone may see. The server joins the parts into the page per request, so the page needs no JavaScript and a part is rebuilt when its own `reads` change. `args` are the values of the `{...}` in the part's path; a part cannot hold another part, a route with middleware shows parts with `marrow.page_for_parts` (its handler needs `marrow.Pages`), and a page with one gets no file in `dist/static/`. At its own address a part is a page; asked for with a `Marrow-Part` header it is the bare markup, never indexed.

### Personal parts

What depends on who is asking is a personal part:

```blood
r.personal_part("menu", "/_part/menu", MENU)                          // in routes/web.blood
r.personal_part("compose", "/_part/compose", COMPOSE, .{ form: "/" })
```

`personal_parts(visit, viewer)` there makes its markup. `marrow.Viewer` holds `user` (`.None` for a guest), the CSRF `token` and `old`, reads the session with `viewer.get(key)` and `get_json` (a cart count, say), and only Marrow can make one, so code that takes a `Viewer` cannot run while a shared page is built. A part's markup is never stored. Its route takes no middleware, so check `viewer.user` yourself. Put it into a page in one of two ways:

| In the page | Without JavaScript | The page's response |
|---|---|---|
| `.Html(marrow.lazy(url("menu", []), fallback))` | your fallback stays | the shared copy, the same for everyone |
| `.Inline(MENU, [])` | complete | `private, no-store`, `Vary: Cookie` |

`lazy` fetches only for signed-in browsers (a readable `marrow_signed_in` cookie that nothing trusts), so a guest costs no extra request; pass `true` third to fetch for guests too. The fallback is empty unless you give one; a link to the part's address works without JavaScript, because opened directly a part is a whole page.

A shared page never holds form errors or old input. A part that shows a form names the path it is remembered under (`form`, as given to `back_with_errors`) and gets it in `viewer.old`, once. So after a refused post the redirect returns to the shared page and the fetched part shows the errors. A guest's form needs `lazy`'s third argument.

**Controls on the rows of a shared list.** Either put `.Inline(CONTROLS, ["$id"])` after each row, which works without JavaScript and makes the page private, or keep the page shared: write `marrow.slot("row-$id")` in each row and return `marrow.fill_slot("row-$id", buttons)` for the viewer's rows from one lazy part.

### Head metadata

```blood
let head = marrow.Head { og_type: "article", image: "https://example.com/cover.png", twitter_card: "summary_large_image", json_ld: [std.json.encode(article)] }
.Some(marrow.PublicPage { title: post.title, description: post.summary, canonical: url, head, body: [.Html(body)] })
```

`Meta` (for `marrow.page_with`) and `PublicPage` take the same `head`. Fields are the `og_*` and `twitter_*` tags, `image` and `image_alt`, `robots` and `json_ld`; an empty one writes nothing. Once an Open Graph field or `image` is set, `og:title` and `og:description` default to the page's; once a Twitter field is set, its title, description and image default to the Open Graph ones. Everything is escaped. A JSON-LD document goes in a `<script type="application/ld+json">` with `<`, `>` and `&` written as `\u003c` and the like, so a value cannot end the element; make it with `std.json.encode`, not by joining text. Give addresses in full: paths are not resolved. A public page's head is shared and cached like its body, so put nothing personal there. `title_template` (`"{title} - My Shop"`) builds the `<title>`, `icons` and `feeds` write `<link>` tags and `theme_color` its meta tag. There are no site-wide defaults: put them in a function that returns a `Head`.

## Your own frame around every page

In `app.blood`, return your own markup from `frame()`:

```blood
pub fn frame() -> Option<fn(marrow.Frame) -> html.Html> { .Some(views.shell.frame) }
```

The function gets `title`, `account` (the menu), `flash` (the waiting message) and `body`, and returns what goes in `<body>`, so the menu and message can sit under your header. It goes around public pages, `page_for`, `session.page` (generated create and edit forms use it) and the built-in pages unless `Screens.layout` is set. It is told nothing of the visitor, as shared pages are cached: put what is personal in a `marrow.lazy(url, fallback, true)` [personal part](#personal-parts). Error pages of `http/errors.blood` and `marrow.page` are not framed.

`session.page(status, title, body)` also works without a frame: it is `marrow.page` with the waiting message and a sign-out button, both there without JavaScript. `session.page_or_fragment(req, ..)` is the same for `page_or_fragment`.

## Prebuild and prefetch

`marrow build` (on a server, `./app build`; in development, `marrow build --assets`) renders ahead of time, so that no visitor waits for a first render:

- every `fixed_page`, before any database exists, failing if one holds something personal;
- every data page without `{...}`, and the addresses `page_paths` in `routes/web.blood` lists for one with, when the database is there and migrated. Without one it says what it put off, and `serve` builds those at startup; `build --require-database` fails instead.

It also compiles `islands/`. `serve` reads the pages back from `dist/` (`dist/manifest.json`) and uses a copy only when it was made by this very build (the executable, `APP_URL` and `ASSET_URL`; `marrow.serving_identity` hashes them only when there is a manifest) for this database, its schema and the versions of the tables the page reads. So a page built in CI against another database is rendered again rather than served. To use build-time data pages in production, build against the production database (or the SQLite file you ship), with its settings, and run `build` again after restoring a backup: a restored database repeats old counts. `PAGE_CACHE_PAGES` (200) and `PAGE_CACHE_BYTES` (8000000) limit the pages rendered on demand; built pages are not dropped for those, and what does not fit in memory is read from `dist/`.

`dist/static/` holds the fixed pages as a signed-out visitor sees them, for a proxy or CDN to serve (see [DEPLOY.md](DEPLOY.md)). The rest of `dist/` is for `serve` alone.

Stylesheets are also named in a `Link: rel=preload` header. Without [instant navigation](#instant-navigation), a page with `marrow.js` also lists, in a `meta` tag, which of the pages it links to are public ones with a fixed address; pointing at such a link fetches it. The browser still asks the server before showing it (`max-age=0`), which answers `304` without the page again.

## Instant navigation

`r.instant_navigation()` in `table()` of `routes/web.blood`, on in new apps, makes server-rendered pages feel immediate, with no Node and no build step. Every page gets `public/marrow.js`, which:

- fetches a page when the pointer or keyboard focus reaches its link, signed-in pages too, and shows it at the click without asking again;
- swaps pages in for links and `GET` and `POST` forms (redirects, messages, errors with typed input kept, file uploads, downloads) without loading the document again, with the title, head, scroll position, focus, back and forward, and the title said to a screen reader;
- loads the document as usual for anything it cannot swap: another site, a file, a `_blank` target, a page with another Content-Security-Policy, a newer build of a script or stylesheet, an error without the script, or no connection.

Without JavaScript nothing changes. **Opt out** with `data-no-navigate` on a link, a form or an element around them, and only of fetching ahead with `data-no-prefetch`.

**A fetch ahead** is a `GET` with a `Marrow-Prefetch` header. It sends no cookie back: when the page would have changed the session (a waiting message, typed input, a new CSRF token) the answer is an empty `204` and the page is asked for at the click. What a handler writes to the database on a `GET` it still does: check `marrow.is_prefetch(req)` there, or mark the link `data-no-prefetch`. Signed links and `/logout` are never fetched ahead. A fetch counts against rate limits like any request. Pages fetched ahead are kept in the page's memory only (private ones are `no-store`), for 10 seconds at most, and are dropped by any write, in this tab or another. Back and forward ask the server again.

**Your own scripts.** The document stays while the `<body>` is replaced, so:

- A script in the body runs again on every visit. One that listens on `document` or `window` would then listen twice: give it `data-navigate-once`, and set up what belongs to one page again on `marrow:navigated`. Scripts in the head run once.
- `DOMContentLoaded` and `load` do not fire again. Run your setup when the script runs and again on `marrow:navigated`, which does not fire on the first load.
- Close streams and clear timers of the page being left on `marrow:navigating`.
- `marrow:navigate` fires before a visit (`detail.url`), and cancelling it stops it. `marrow:error` fires when a form got no answer; cancel it to show your own message.
- `window.Marrow.visit(url)` goes to a page the same way. A form your script handles (`preventDefault`) is left alone, and `form.submit()` loads the document as usual.
- Put styles and scripts in files: a page with a CSP nonce is always loaded anew.

A page with [islands](#islands) is swapped only when `public/islands.js` is the current one, and between pages with the same policy; otherwise the document is loaded.

## Islands

Pages are rendered by the server; make an island only of the part that must answer at once, like a list that is dragged or a box that filters as you type. It runs in the browser as Blood compiled to WebAssembly. What it shows is written once, in `ui/`, and called by both the server (for the first HTML) and the browser (after every change); what it does is in `islands/<name>/`.

```bash
marrow make:island counter
```

```blood
let state = ui.Counter { count: 5 }
marrow.island_with("counter", state, ui.counter(state), .{ load: .Visible })   // in a view or page
```

While developing, `marrow dev` compiles them, and again after you change one or `ui/`. On a server the binary does it:

```bash
./app build            # optimised for size
./app build --fast     # quicker to compile, about twice the size
```

`make:island` writes `ui/counter.blood` (the `@derive(std.Json)` props and the render function), `islands/counter/` (the event logic), `public/islands.js` (and `public/channels.js`, through which it hears broadcasts, if it is missing), adds `ui` and the island to `package.blood` and `workspace.blood`, and `/public/islands/`, which is build output, to `.gitignore`. `ui/` is compiled for both sides, so it cannot depend on Marrow or on the app.

**Components in islands.** `make:island` moves the [components](#components) that do not need Marrow (`alert`, `button`, `card`, `dialog`, `table`, those that are there) into `resources/views/components/shared/`, a package of their own that the app and `ui/` both depend on. The namespace stays `components`, so no view changes. It also adds `components.labelled(label, control)` there: `field` and the inputs take `marrow.Errors`, so an island writes its own control. Put a component of your own in `shared/` to use it in an island; it cannot depend on Marrow.

The props are printed into the page: never put a secret there, nor anything about one visitor on a public page. `marrow.island(name, props, fallback)` still passes text. The server HTML stays if JavaScript or the module fails, and only a page with an island loads `/islands.js`, preloads the module and allows `'wasm-unsafe-eval'`. An island inside a lazy part is not started.

**`wasm-ld`.** Building an island needs it; an app without `islands/` does not. It comes with LLVM (`brew install lld`, `apt install lld`), and rustup ships one at `~/.rustup/toolchains/<host>/lib/rustlib/<target>/bin/gcc-ld/wasm-ld`. When it is not on `PATH` and `BLOOD_WASM_LD` is unset, `marrow dev` and `marrow build` use rustup's; `BLOOD_WASM_LD` names another. Marrow downloads nothing. A build that is refused says why on stderr, such as an island that did not compile.

**Options** of `island_with`: `load` (`.Load`, `.Idle` or `.Visible`), `subscribe` and `events` (broadcasting), `resync`, `tick_ms`. `resync` is a path the loader fetches each time the stream opens, the first time too, so that nothing sent while it was closed is missed, and after [optimistic changes](#optimistic-changes). Its answer can arrive after newer events, so number your changes. [examples/emoji-grid](examples/emoji-grid) is a whole app built this way: a grid everyone shares and sees change live.

An app's `public/islands.js` is written once. Older copies hold a connection in every tab for an island with `data-subscribe`, may match elements by position, know no drag or keys, show no drop position, have no optimistic changes, and may not fetch `resync` on the first open: delete the file and write it again with `make:island` (or copy the one in an example) if you have not changed it.

**What the island exports.** `island_mount(island, props) -> handle`; `island_event(island, handle, msg, value)` for a click, typing, a change or a form submit on an element with `data-msg="n"` (`value` is the control's value, the form's fields with the pressed button's, or `data-arg`), and for keys and drops (below); and, when wanted, `island_receive(island, handle, name, data)` for everything that arrives from outside:

| `name` | When |
|---|---|
| `event:<name>` | a broadcast on a subscribed channel; `data` is what was sent |
| `reply:<status>:<path>` | the answer to `send` or `change`, or the state from `resync`; status 0 when it did not arrive |
| `change:<path>` | a change to show: `data` is the body given to `change` |
| `page:visible`, `page:hidden`, `page:leave`, `page:tick` | the page and the clock |
| `stream:open`, `stream:lost` | the broadcast stream connects, and is lost; it is opened again by itself |

**What it can call**, declared as `extern service` functions: `dom_patch(island, html)` changes the island's elements (below); `dom_send(island, flags, method, path, body)` sends a request to this site, form encoded, with the CSRF token unless `flags` is 1 (a route `without_csrf`), and 2 lets it outlive the page; `dom_change(island, path, body)` and `dom_refresh(island)` make [optimistic changes](#optimistic-changes); `dom_now()` is the time in milliseconds. `std.sys.Clock` and `std.sys.Random` did not link for wasm in Blood 0.0.26 (not rechecked on 0.0.28).

#### An island that saves

```bash
marrow make:island counter --sync
```

This is a whole working example to change into your own: `ui/counter.blood`, `islands/counter/`, `http/handlers/counter.blood`, the routes `GET /counter`, `GET /counter/state` and `POST /counter` (signed-in only, in an app with accounts), a migration for its table and a test. Open `/counter`: Add shows at once and is then saved; past 10 the server refuses, and the number goes back with the reason. In short, the island sends the change:

```blood
// islands/counter/island.blood
@export("island_event") pub fn event(island: u32, handle: u64, msg: u32, value: [u8]) -> bool needs { Dom } {
    if msg == 1u32 { Dom.change(island, std.bytes.of_str("/counter").view_of(), std.bytes.of_str("").view_of()) }
    true
}
```

and in `island_receive` answers three names: `change:/counter` (do to the state what the server will), `reply:200:/counter/state` (take the server's value) and any other `reply:` that is not 2xx (say why; the change is already undone). The server saves, refuses or answers with the saved part:

```blood
// http/handlers/counter.blood
pub fn state() -> http.Response needs { sql.Db } fails { sql.Error } {
    http.Response.json(200, ui.CounterSaved { total: total()? })
}

pub fn save() -> http.Response needs { sql.Db } fails { sql.Error, marrow.Abort } {
    // .. make the change, then:
    marrow.abort_unless(changed == 1, 409, "The total stops at $MOST.")?
    marrow.no_content()
}
```

**Give `http.Response.json` the value, never text.** It encodes what it is given, and a `str` is a value too: `http.Response.json(200, std.json.encode(x))` compiles and sends one JSON string with the JSON inside it, which the island cannot decode, so the page silently stays as it was.

#### Optimistic changes

A write that shows at once, before the server has answered. Give the island a `resync` path whose answer is JSON holding the server's part of the state, under the same names as in the props:

```blood
extern service Dom {
    fn patch(island: u32, html: [u8]) = "dom_patch"
    fn change(island: u32, path: [u8], body: [u8]) = "dom_change"   // instead of `send`, for a POST
    fn refresh(island: u32) = "dom_refresh"                          // when a broadcast says something changed
}
```

Then in `island_receive`:

- `change:<path>`: change the state as the server will, and draw. It is also how `change` shows at once, so this is the only place that does it.
- `reply:200:<resync>`: replace the server's part of the state with `data`, and draw. Keep what is the visitor's own, such as drafts.
- `reply:<status>:<path>` with a status outside 2xx: say why. The changes are already undone.

The loader does the rest. Changes are sent one at a time, in the order made. The state is fetched when none waits, after each batch of changes and for `refresh`, so an older answer never covers a newer change. When one is refused or gets no answer (within 20 seconds), it and all made after it are undone, and the server's state is fetched again, every 3 seconds while it does not answer. Closing or reloading the page while a change waits asks first. The server stays the truth: check every change there as for any request. Do not use `send` to fetch the `resync` path yourself: that answer would cover changes still waiting.

An island made before this needs `"dom_change", "dom_refresh"` added to `symbols` in its `package.blood`, and a newer `public/islands.js`.

**Keys and drag and drop.** Both are attributes in the markup, and the value is JSON to decode with `std.json`:

| Markup | `event` gets |
|---|---|
| `data-shortcuts="Alt+ArrowUp Delete" data-onshortcut="4"` | message 4 with `{"key":"Alt+ArrowUp","arg":<data-arg>}`. Modifiers are written `Ctrl+`, `Meta+`, `Alt+`, `Shift+` in that order, the key as `KeyboardEvent.key` (`Space` for the space bar). Keys typed into a field or pressed on a button inside the element are left alone |
| `draggable="true" data-drag="7"` dropped on `data-drop="3"` | message 3 with `{"item":"7","target":<data-arg of the drop>,"after":false}`; `after` is the far half, below the middle, or right of it with `data-axis="x"` |

While an item is dragged it is dimmed, and a line shows where it will land: above or below the item under the pointer, by which half it is over, also from the gaps between items and just past the last one. A drop zone that is not dragged itself, such as a column, passes the drop to the items inside it, and is framed when it holds none. The classes are `marrow-dragging`, `marrow-drop-line` (an element placed over the page) and `marrow-drop-into`; any style of yours wins over the built-in one, and `--marrow-drop-color` sets the colour.

Native drag and drop does not work by touch in every browser and cannot be done with the keyboard, so give a list shortcuts or buttons as well.

**What a redraw keeps.** Give the items of a list `data-key` (or `id`): their elements move with them, with focus, caret and what was typed, and one with a `data-key` no other has in the island is followed into another list too; the rest are matched in order. A control keeps what the visitor made of it until the render says something else than the render before, so to empty a field, hold its text in the state (`data-msg`) and render `""`, or give it a new `data-key`. A control without `data-msg`, which the island never hears of, also keeps it while it has focus. A `<details>` or `<dialog>` stays as the visitor left it until the render changes its `open`.

A page that is shared holds no CSRF token, so the loader asks `/_token` before its first write: it answers only this site's scripts, and gives a guest a session. Live updates need `serve_broadcasting` (see [Broadcasting](#broadcasting)).

**Islands made before** (breaking): the loader and the exports changed. Delete `public/islands.js` and `islands/<name>/`, run `make:island` again and move your logic over; name each island's entry `island_<name>.main`.

## Errors and validation

A struct can be read from the input in one step. `@derive(marrow.Input)` writes `from_params`, which fills each field from the input of the same name and records what is wrong:

```blood
@derive(marrow.Input)
struct SignUp {
    @marrow.Input(max: 100, unique: "users.email", email: true)
    email: str                  // required
    nickname: Option<str>       // may be blank, and is then .None
    @marrow.Input(min: 18)
    age: Option<i64>
    born: std.time.Date
    plan: Plan                  // enum Plan { Free  Paid }
    @marrow.Input(exists: "teams")
    team_id: i64
    news: bool                  // a checkbox
}

let errors = marrow.Errors.new()
let form = SignUp.from_params(marrow.params(req), mut errors)
errors.check_database()?        // only for `unique` and `exists`
errors.check()?
```

The field types are:

- `str`: required text.
- `i64`: a whole number, negative ones too (`min: 0` refuses them). `f64`: a finite number.
- `std.time.Date`: a real date as `YYYY-MM-DD`. For a column held as text, use `str` with `date: true`.
- an enum whose variants hold nothing: the name of a variant, spelled as in the code. For values spelled otherwise, use `str` with `one_of: "draft,live"`.
- `bool`: a checkbox.
- `Option` of any of these but `bool`: may be left out or blank.
- another `Input` struct or an `Option` of one (read from `address[city]`, errors named `address.city`), `Vec<str>` (`tags[]`) and a `Vec` of an `Input` struct (`items[0][name]`).

`@marrow.Input(..)` declares rules. Each is the `errors` method of the same name, so a rule other than `accepted` passes a blank value, and one the field's type cannot take does not compile:

| Fields | Rules |
|---|---|
| text, numbers, lists | `min`, `max`: a text's length, a number's value (signed; whole numbers for `f64` too) or a list's items |
| `str` | `email`, `url`, `alpha`, `alpha_num`, `alpha_dash`, `ascii`, `lowercase`, `uppercase`, `uuid`, `ulid`, `ip`, `ipv4`, `ipv6`, `mac_address`, `hex_color`, `json`, `base64`, `date`, `timestamp`, `datetime`, `confirmed` (with `name_confirmation`), each `: true`; `one_of`, `not_one_of`, `starts_with`, `ends_with` (commas between choices); `regex`, `not_regex`; `digits: 4` |
| `str`, numbers | `multiple_of: "0.5"` |
| `str` | `same`, `different`, naming another field |
| `str`, dates | `after`, `after_or_equal`, `before`, `before_or_equal`, naming another field |
| `bool` | `accepted: true` |
| `str`, `i64` | `unique: "table.column"`, or `"table"` for the column of the field's name |
| `str`, `i64`, `Vec<str>` | `exists: "table.column"`, or `"table"` by its `id`; on a list, of every item |

`unique` and `exists` need the database, which `from_params` does not use: it notes what to look up, and `validated`, `validated_with` or `errors.check_database()?` does the looking. Until then `errors.is_empty()` is false, so after `from_params` of your own call `check_database` before any check that waits for `is_empty`. In a form request's `rules` and in the closure of `validated_with`, which run before the lookups, `is_empty` speaks of the other rules' errors only, and the input is still refused if a lookup then fails. A blank value, or one already wrong, is not looked up. To let an edited record keep its value, call `errors.ignore("email", user.id)` in the closure of `validated_with`, with the id of a record you loaded (`errors.ignore_key(..)` for a text id such as a UUID, and `errors.unique_except(..)` where you call `unique` yourself). A condition (`unique_where`) is written there as a call. As with the calls, two requests can both pass before either writes: keep the unique index. Each item of a list with `exists` is one query, so a list without a `max` is refused past 1,000 items.

Other rules are written as calls on `errors`: the `required_*`, `prohibited*`, `present` and `missing` families, the rules against today, `timezone`, `password`, `current_password`, `date_format`, `decimal` and rules of your own.

### Form requests

A struct that also implements `marrow.FormRequest` says who may submit it and what else must hold:

```blood
impl marrow.FormRequest for NewPost {
    fn authorize(user: Option<marrow.User>) -> bool { user is .Some(_) }   // false is a 403
    fn prepare(mut errors: marrow.Errors) { errors.bail("title") }         // optional
    fn rules(post: NewPost, input: marrow.Params, mut errors: marrow.Errors) {
        errors.different("body", post.body, ("title", post.title.clone()))
    }
}

let checked = marrow.validated_with<NewPost, sql.Error>(req, mut session, "/posts/new") { post: NewPost, mut errors: marrow.Errors =>
    errors.unique("title", post.title, "posts.title")?
}?
let post = match checked {
    .Ok(input) => input
    .Err(response) => return response
}
```

It reads a form or a JSON body (nested objects and lists included). `.Err` sends a browser back to the form with the errors and what it typed, without passwords, and gives an API client a 422. `marrow.validated(req, mut session, form)` is the same without the closure. Trait methods cannot use the database, so rules that do, other than a declared `unique` or `exists`, go in the closure.

A handler stops with a status by failing: give it `fails { sql.Error, marrow.Abort }` and write `marrow.abort(403)?`, `marrow.abort_if(condition, 409, "Already published")?` or `marrow.abort_unless(..)?`. The page shows the message. `http/errors.blood` replaces the 403, 404 and 500 pages with yours, except a page that carries its own message (`marrow.explained(response)`); apps made earlier add that line to show messages.

`errors.check()?` ends a request with 422 and every field's errors. `marrow.invalid(errors)` is the same JSON as a response:

```json
{"message":"The given data was invalid.","errors":{"email":["is not an email address"]}}
```

A client wants JSON when the path starts with `/api/`, the first type in `Accept` is JSON, or an `XMLHttpRequest` accepts anything. It gets error pages as `{"message": ..}`, `marrow.back` as the 422 above, and refusals by middleware as 401 or 403 instead of a redirect. Writes still need the CSRF token outside `/api/`, except on routes that opted out.

Apps made earlier need these edits, all as in `starter/` (in those apps the files may still be at the top level): add `marrow.Abort` to the `fails` row of `routes.dispatch` and catch it in `app.blood`, send responses through `errors.respond` there, and call `marrow.route_middleware` in `middleware.blood`.

### Your own error types

Implement `marrow.Failure` and end a request with `marrow.throw(..)?` from any handler that `fails { marrow.Abort }`:

```blood
@derive(Copy)
struct PaymentFailed { order: i64 }

impl marrow.Failure for PaymentFailed {
    fn status(x: PaymentFailed) -> u16 { 502 }
    fn kind(x: PaymentFailed) -> str { "PaymentFailed" }
    fn message(x: PaymentFailed) -> str { "The payment did not go through." }
    fn detail(x: PaymentFailed) -> str { "gateway refused order ${x.order}" }
}

marrow.throw(PaymentFailed { order: 7 })?
```

The visitor sees `message`, never `detail`. `html` and `json` give a page body or a JSON body of the type's own. Only a 5xx is reported, to the hook below, as `kind: detail`; `dont_report` on the hook leaves a kind out. A queued job still says why it failed by its `.Some(reason)`.

Beyond presence, length, email, url, date, alpha-dash, accepted, confirmed, one of and integer:

```blood
errors.same("email", email, ("backup_email", backup))   // and `different`
errors.numeric("price", price)                          // `at_least`, `at_most` take a bound
errors.uuid("key", key)
errors.required_if("reason", reason, status == "closed")
errors.required_with("city", city, postcode)
errors.exists("team_id", team_id, "teams")?             // or "teams.slug"
errors.alpha("name", name)                              // `alpha_num`, `lowercase`, `uppercase`
errors.starts_with("phone", phone, ["+47"])             // `ends_with`, `not_one_of`
errors.digits("pin", pin, 4)                            // `digits_between`
errors.between("rating", rating, 0.0, 5.0)
errors.gt("max", max, ("min", min))                     // `gte`, `lt`, `lte`
errors.after("ends_on", ends_on, ("starts_on", starts)) // `before`, `after_or_equal`, `before_or_equal`; dates, or RFC 3339 on both sides
errors.required_unless("reason", reason, approved)      // `required_without`
errors.prohibited_if("coupon", coupon, trial)           // `prohibited`
errors.ip("address", address)                           // `json`
errors.password("password", password, marrow.PasswordRule { min: 12, mixed_case: true, numbers: true })
errors.current_password("current_password", given, session.user_id())?
errors.unique("email", email, "users.email", record.id)?  // `unique_where` adds a condition
errors.date_format("day", day, ["%d.%m.%Y"])            // %Y %y %m %d %H %M %S only
errors.multiple_of("price", price, "0.05")
errors.regex("sku", sku, r"^[A-Z]{3}-\d{4}$")           // `not_regex`
errors.decimal("price", price, 2)                       // or 0, 2 for up to two places
errors.doesnt_start_with("slug", slug, ["-"])           // `doesnt_end_with`
errors.date_equals("day", day, ("start", start))
errors.timezone("zone", zone)                           // needs std.sys.Fs and the system's zone files
errors.declined("opt_out", opt_out)                     // `accepted_if`, `declined_if`
errors.required_with_all("end", end, [("start", start), ("day", day)])  // `required_without_all`
errors.required_if_accepted("vat", vat, ("company", company))          // `required_if_declined`
errors.prohibited_unless("note", note, is_admin)        // `prohibited_if_accepted`, `prohibited_if_declined`
errors.prohibits("card", card, [("voucher", voucher)])
errors.present(form, "nickname")                        // `present_if`, `_unless`, `_with`, `_with_all`
errors.missing(form, "role")                            // `missing_if`, `_unless`, `_with`, `_with_all`
errors.contains("tags", tags, ["public"])               // `doesnt_contain`
errors.allowed_keys(form, "prefs", ["theme", "size"])   // `required_keys`
```

These follow Laravel Rust in behaviour and message ("The pin field must have at least 4 digits."):

```blood
errors.ascii("handle", handle)                          // `ulid`, `base64`, `hex_color`
errors.ipv4("address", address)                         // `ipv6`, `mac_address`
errors.min_digits("pin", pin, 4)                        // `max_digits`
errors.datetime("at", at)                               // RFC 3339, with its offset
errors.after_today("day", day)                          // `today_or_after`, `before_today`, `today_or_before`
errors.filled(form, "nickname")                         // sent, so not empty
errors.min_kilobytes("cv", file, 1)                     // `max_kilobytes`
errors.uuid("key", key, 7)                               // version 7 only
```

Unlike the other rules, the new text and date rules **pass a blank value**, as Laravel's do: add `presence` to require the field. Blank means empty or only spaces, tabs, line breaks, NUL or vertical tab, as in Laravel (`marrow.is_blank`); `presence`, the `required_*`, `prohibited*` and `filled` rules, `Params.filled`, optional `Input` fields and `blank_to_none` all use it. A form feed or a Unicode space counts as a value where nothing trimmed it first. Dates are `YYYY-MM-DD` or RFC 3339, and "today" is the day in UTC.

In `exists` and `unique`, text that a number or UUID column cannot read, such as `seven`, matches no row, on PostgreSQL as on SQLite.

`PasswordRule` asks for 8 to 200 characters unless told otherwise, and can ask for `letters`, `mixed_case`, `numbers` and `symbols`; for breached passwords see [below](#breached-passwords). Set `SessionConfig { .., passwords: .. }` for what the register, reset and account pages ask. `current_password` shares the limit of five wrong tries a minute with the account pages. `unique` is for your own handlers: keep the unique index, and ask inside the transaction that writes.

What one request can send is limited. A form or JSON body is read for at most 10,000 fields (a form request answers 413 for more; `params` drops the rest), a JSON field's full name may be 512 bytes (422) and all names together a megabyte (413), and a derived list with more than `max` items is refused without building them.

Lists and nested input name their fields by dot paths, as `items.0.name`. A form sends them as `tags[]` (read with `p.all("tags")`), `items[0][name]` (`p.list("items")`, one `Params` per entry) or `address[city]` (`p.nested("address")`):

```blood
let tags = p.all("tags")
errors.min_items("tags", tags, 1)                      // and `max_items`, `distinct`
for i in 0..tags.len() { errors.max_length("tags.$i", tags[i], 20) }
let lines = p.list("items")
for i in 0..lines.len() {
    errors.within("items.$i")                          // errors are named items.0.name
    errors.presence("name", lines[i].text("name"))
    errors.leave()
}
```

A field that may be left out altogether needs no rule of its own: `if form.has("nickname") { .. }`. `errors.bail("email")` keeps only a field's first error and `errors.stop_on_first_failure()` only the first of all; call them before the rules, and database rules after a failure are then not run.

A rule used in many places implements `marrow.ValidationRule` (`name`, and `check`, which gives `.Some(message)` for a bad value) and is run with `errors.rule("seats", seats, Even {})`; its name works with `errors.message` and language files.

A custom message may use `*` for any index, as `items.*.name.presence`.

Lengths count characters, not bytes, and letters may be of any language. Unless said otherwise above, rules reject an empty value, so wrap an optional field in `if !value.is_empty()`. Replace a message before the rules run: `errors.message("title.presence", "Give it a title")` for one field, or `errors.message("presence", ":field is needed")` for every field. A message that starts with a capital or the field's name is shown on its own, and any other follows the name.

`regex` uses Blood's `regex` package, which never backtracks, so a submitted value cannot stall it. A match anywhere counts: anchor with `^` and `$`, and write the pattern as a raw string (`r"..."`). The syntax is close to Rust's `regex` crate, which Laravel Rust uses: classes, Unicode properties, groups, repeats, `\b` and the flags `(?i)`, `(?m)`, `(?s)`, `(?x)`. Backreferences, lookbehind, `(?=...)`, atomic groups and unknown escapes are refused; `(?!X)` over one character is accepted. A refused pattern rejects every value with "cannot be checked: unsupported pattern" and the reason, so try each pattern in a test.

### Breached passwords

As Laravel's `Password::uncompromised`: a password is looked up in Have I Been Pwned, which needs no account or key. The first five characters of its SHA-1 are sent, never the password. **A service that cannot be asked, or answers with an error, lets the password through**, as Laravel does, and a line says so. It is off until you call it:

```blood
// In your own forms, after the other rules.
errors.password("password", password, rule)
errors.uncompromised("password", password)          // or a threshold: times seen that are still allowed

// For the built-in register, reset and account pages, in app.blood in place of `marrow.auth_reported`.
let signed: Option<http.Response> = match marrow.refuse_breached(req, mut session, config) {
    .Some(refused) => .Some(refused)
    .None => marrow.auth_reported(req, mut session, config)
}
```

Both need `http.Client`. A new app has it already; an older one adds it to the `needs` of its layer and the functions under it, provides `http.Client.Reactor(http.ClientReactorConfig {})` beside `App.Web(config)` in `serve_app`, adds `http.HostLookup` to `serve_app`'s `needs` and provides `http.Client.Stub` in every test that provides `App.Web`. A request may wait up to 30 seconds on the service.

### A second sign-in guard

Accounts kept apart from users, admins for one, with a table, a cookie and a record of sign-ins of their own:

```blood
pub fn admins() -> marrow.Guard { marrow.Guard.new("admin", "admins", "/admin/login") }

// database/migrations.blood: unused versions of your own.
all.append_move(marrow.second_guard_migrations(40))
all.push(admins().migration(43))

// A seeder or console command.
let _ = admins().create("Grace", "grace@example.com", password, marrow.hash_cost())?

// Your sign-in route (a POST), and your middleware.
match admins().attempt(req, mut session, email, password)? {
    .Right { user, cookie } => marrow.redirect("/admin").with_added_header("Set-Cookie", cookie)
    .Wrong => ..                          // say the email and password do not match
    .Limited => ..                        // too many tries
}
if name == "auth:admin" { return admins().gate(req, session)? }
// In `names` of the same file, so the route table takes the name.
names.push("auth:admin")
let who = admins().user(req, session)?    // Option<marrow.GuardUser>
let cleared = admins().sign_out(req, mut session)?   // send as Set-Cookie
```

`attempt` fails only with `sql.Error` and `std.os.Errno`; `create` and `set_password` also with `std.crypto.Argon2Error`. `create` answers `.None` when the address is taken. In a seeder, add `std.sys.Random`, `std.sys.Env` and `std.sys.Fs` to the `needs` of `seed` and `call`, and catch the errors there, as `seed` fails only with `sql.Error`: `let _ = admins().create(..) catch { _ => .None }`. A guard's sign-in is never a user's: `current_user`, "auth", "admin" and policies do not see it, and a user's session does not pass `gate`. It works on web routes only, not under `/api/` nor on routes exempt from CSRF checks. It ends after 2 hours unused or 90 days, and with `sign_out`, `set_password` or `disable`. Signing out of one leaves the other. With `require_sign_in`, list the guard's paths as open, `r.require_sign_in(["/admin", "/admin/*"])`, or they ask for a user's sign-in first; each then needs its own "auth:admin". The guard has no built-in pages, registration, password reset, "remember me" or two-factor step: an admin who needs a second factor should stay a user with a role.

### Debug page

Set `APP_DEBUG=true` and `APP_ENV=local` in `.env` and a failed page request on your own machine says why: the error, the method and the path, the route, the `Host`, `Accept`, `Content-Type`, `Content-Length`, `User-Agent` and `X-Requested-With` headers, and the names of the query and form fields, never their values, cookies, other headers or the environment. There is no stack trace: Blood gives none. Keys, `name=value` pairs, addresses with credentials and long tokens in the error are blanked, as a precaution rather than a promise. It is off by default, and stays off when `APP_HTTPS`, `APP_TRUST_PROXY` or `APP_URL` shows a deployment, when `APP_ENV` is anything but `local` or `development` (unset included), and for a request that came through a proxy or names another host. API and JSON clients always get the plain answer. In your own app, answer a caught error with `marrow.failed(req, config, "$e")`.

## Logging

Give a function `needs { std.Log }`, add it to the `needs` of its callers, and write `std.Log.info("order placed", [.Int("order", id)])`; `trace`, `debug`, `warn` and `error` work the same. The app provides the logger while it handles a request (and `queue:work` while it runs a job), so each line names the request's `X-Request-Id`, method and path, or the job. In a test, `provide { std.Log.Null }`.

`LOG_LEVEL` (default `info`) drops lower lines. `LOG_CHANNEL` is one or a list of `stderr` (default), `daily`, `single` and `syslog`; `single` appends to `app.log` in `LOG_PATH` and never rotates it, and `syslog` writes to stderr with the `<severity>` prefix that systemd's journal reads. With `LOG_SYSLOG_ADDR=ip:port` (an address, not a host name) it sends each line to that server instead, as an RFC 5424 datagram over UDP, with the app's keys, tokens and whatever reads as a secret blanked. Lines wait in `syslog.spool` in `LOG_PATH` until `marrow.ship_telemetry` (the server) or `marrow.export_telemetry` (workers and commands) sends them, about two seconds later; UDP loses what the server does not take. `LOG_STDERR_LEVEL`, `LOG_DAILY_LEVEL`, `LOG_SINGLE_LEVEL` and `LOG_SYSLOG_LEVEL` give one channel a level of its own. `daily` writes `app.YYYY-MM-DD.log` (UTC, readable by its owner only) in `LOG_PATH` (default `storage/logs`) and keeps `LOG_DAILY_DAYS` files (default 14, `0` for all). `LOG_FORMAT=json` writes one JSON object a line. An unknown level or channel stops the app, which names the setting. A logged line is always one line, and a field named like a password, token, secret, key or cookie is blanked. The message and other values are written as you give them, so never pass a secret, a request body or an environment value.

**Errors to a webhook.** `LOG_CHANNEL=stderr,webhook` with `LOG_WEBHOOK_URL=https://hooks.slack.com/services/..` posts every line of level `error` (unhandled errors and failed jobs among them; `LOG_WEBHOOK_LEVEL` changes the level) as `{"text": "[<OTEL_SERVICE_NAME>] <line>"}`, which Slack and Mattermost incoming webhooks take. Lines are scrubbed as those sent to syslog are, and `<`, `>` and `&` are escaped. Logging never waits for the network: they wait in `webhook.spool` in `LOG_PATH` and are posted, up to 20 a request, by the server about every two seconds, and by workers and commands as they go. What is not taken stays for the next try, the oldest being dropped when a long outage fills the disk allowance. The address must be `https://` to a public host, or an origin `HTTP_ALLOW` lists; it is never printed. Keep it secret, and see that your `errors.Reporter` still writes to `std.Log`. To send less of a flood, wrap the reporter in `marrow.ThrottledReports`.

An error nothing handled goes to the report hook, `errors.Reporter` in `http/errors.blood`, with secrets blanked as far as they can be recognised. It logs it; edit it to send it elsewhere too, adding what that takes to its `needs`. Call `marrow.report_error(config, "$e")` where you catch an error yourself.

**A panic ends the server.** A panic is not an error, and Blood cannot catch it. In a request, or in a job the server's own background worker runs, it ends the whole process (exit status 101, the trap on stderr): every open connection is dropped, other visitors' too, and nobody gets a 500. These panic: integer `+`, `-` or `*` that overflows (an unsigned number going below 0 too, such as `v.len() - 1` on an empty `v`), division or remainder by zero, an index out of bounds (`v[i]`), a string slice that runs past the end or cuts a character in two, and a false `assert`. Recursion too deep crashes the process too. So, in handlers, answer what a visitor can cause with a typed error (`fails`) and use checked access: `v.get(i)` fails where `v[i]` panics, `std.i64.checked_add(a, b)` (also `checked_sub`, `checked_mul`, `checked_div`) fails where `+` panics, and `s.is_char_boundary(i)` says whether `s` can be cut at `i`. In production run the app under something that restarts it ([DEPLOY.md](DEPLOY.md#if-it-panics)); `marrow dev` restarts it itself.

A job's panic is reported by the worker once it knows of it: at once for a job with a timeout ("it panicked", the trap is on stderr), and otherwise when the reservation has run out (five minutes) and a worker looks again, as "its worker stopped before it finished". A panicking request is never reported. The built-in sign-in and token routes log the cause of a 500 of their own, and `marrow.auth_reported` and `marrow.auth_api_reported` also send it to the hook; only the path is named, never what was sent. **Apps made earlier** put these two in place of `marrow.auth` and `marrow.auth_api_heard` in `app.blood`, and copy `report_lost` and its call in `work_background` from `starter/main.blood`.

`errors.Reporter` may override `fn dont_report(kind: str) -> bool` to leave errors unreported: a kind of your own `marrow.Failure` types, or for any other error what comes before its first `:`.

**Throttled reports.** `marrow.ThrottledReports(throttle)` reports each error at most so many times a minute (errors that differ only in numbers count as one) and says later how many it left out. Make the throttle once in `App.Web` in `app.blood`, pass it to `through_global`, and provide it there, inside the reporter:

```
let reports: marrow.ReportThrottle = marrow.ReportThrottle.new(5)
defer { marrow.ReportThrottle.close(move reports) }
// in through_global(.., table: marrow.Routes, reports: marrow.ReportThrottle):
.None => provide { marrow.ThrottledReports(reports) } { answer(mut req, config, pages, table) }
```

It is off unless you add this. It counts in this process only.

A form's `FormRequest` may add `fn dont_flash() -> Vec<str> { ["card_number"] }`: those fields, like passwords, are not kept to be shown again after a rejected submission.

### Queries and database errors

`LOG_QUERIES=true` logs each statement and its time at `info`; `LOG_SLOW_QUERIES_MS=500` warns of slow ones. Bound values are never logged, and text and numbers written into the SQL show as `?`. It covers the statements of web requests (`app.blood`), and of jobs, the background worker and console commands (`main.blood`): each provides `marrow.QueryLog`.

**The signed-in user is read once a request.** `app.blood` provides `marrow.ReadOnce`, a layer over `sql.Db` that answers `current_user`'s two lookups (the account and its sign-in) from memory after the first time, and counts a bearer token's lookup as the account's. Any statement but a `SELECT` makes the next question ask the database again, so a new email, password, second factor, sign-out or disabled account is seen at once; every request still checks revocation and expiry. Two writes are not noticed until the next request: one made by a database function of your own inside a `SELECT`, and one made on another connection (`marrow.On`). A write through a service or closure set up outside this `provide` is not noticed until the next request either. Apps made earlier: see UPGRADE.md.

`marrow.is_unique_violation(e)`, `is_foreign_key_violation`, `is_constraint_violation`, `is_transient` and `database_status(e)` (404, 409, 503 or 500) read a `sql.Error`.

### Tracing

`TRACE_FILE=storage/logs/traces.jsonl` writes a span for each request and each of its statements, one line of OTLP JSON each, which the OpenTelemetry Collector's `otlpjsonfile` receiver reads; `OTEL_SERVICE_NAME` names the service. A request's `traceparent` header is continued, and log lines carry `trace_id`. Jobs (`marrow.begin_job_run`, `marrow.end_job_run`) and console commands (`marrow.begin_command`, `marrow.end_command`) each get a trace of their own, with their statements under it. A span names the command or the job and its queue, never arguments, payloads or error text.

`OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318` (or `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` for a full URL) also sends the spans to a collector over OTLP/HTTP with JSON, with `OTEL_EXPORTER_OTLP_HEADERS=name=value,..` and `OTEL_EXPORTER_OTLP_TRACES_HEADERS` (which wins for the same name), their values percent-decoded. Spans a collector refuses with 401 or 403 are kept until the credentials are fixed. No request or job waits for it: the spans wait in `TRACE_FILE` (default `storage/traces/spans.jsonl`), which the export takes and empties, and stay there while the collector is down (about the newest 20 MB are kept). A waiting file that is not UTF-8, as a write cut short can leave it, is renamed to `*.unreadable` and skipped. An export takes each file under a name of its own, so two processes do not send the same one (a file left by a process that died is taken over after a minute, and may then be sent twice), and goes on for a few seconds at most, leaving the rest for the next. `queue:work` exports between jobs, before it reserves the next. A long run of letters and digits in a span's `url.path` is blanked. Without an endpoint the file is kept and not rotated.

### Context

`marrow.Context.add("tenant", "acme")` puts a value on every later log line of the request, including error reports, but not on the request's own summary line. `add_hidden` keeps one off the logs. `get`, `get_hidden`, `forget`, `forget_hidden` and `all` read and remove them. Values are text. Each request and job starts with none, and nothing puts them in a response. Code that uses it lists `marrow.Context` in its `needs`, as do its callers (`routes.answer` and `routes.dispatch` already do; add it to `middleware.run`, `jobs.handle` or your own functions as needed). A key named like a secret is logged as `[redacted]`; other values are written as given.

Queued jobs do not take context by themselves. `marrow.dispatch_in_context("name", payload)` carries it, hidden values too, to the job, its chain and its batch callbacks; `dispatch_with`, `dispatch_batch` and `dispatch_chain` take `marrow.Context.carried()` as `context`. It needs `marrow.job_context_migrations(..)` after the job timeout migration, and is stored in the `jobs` table as plain text, so keep secrets out. Mail, notifications and queued listeners do not carry it.

Apps made earlier still build. To use thrown failures and context, copy `app.blood`, `routes/web.blood`, `routes/api.blood`, `run_job` in `main.blood` and `http/errors.blood` from `starter/`, and add the migration.

Apps made earlier add `marrow.QueryLog(config.log, context)` after `marrow.Context.Live("")` in the `provide` of `app.blood`, passing `context.clone()` to `marrow.Logger`, to log and trace queries.

Apps made earlier still build and get the request log's channels. For log calls and the hook, copy `app.blood`, `main.blood` and the end of `http/errors.blood` from `starter/`.

## Serving

One process serves on several threads (on 12 CPUs, 60), so one slow request does not hold up the rest. The threads share one [page cache](#caching-and-public-pages); a write, by any of them or by another process, is seen by the next request.

Servers started together on a new SQLite file can lock each other out while it is switched to WAL, so `main.blood` first opens it in a loop with `marrow.start_again`, unless `marrow.needs_wal_switch` finds it in WAL already.

| Setting | Default | |
|---|---|---|
| `WEB_THREADS` | 5 per CPU, from 16 to 64 | threads serving requests, up to 128 |
| `PASSWORD_HASHES` | the CPUs, at most 512 MiB of hashing (8 at 64 MiB) | requests carrying a password handled at once, so also the most Argon2id hashes running (64 MiB each); a few more wait and the rest get a 503 |
| `DB_READERS` | one per CPU | read-only connections shared by the threads; writes queue on one more |
| `DB_WAL_AUTOCHECKPOINT` | unset (SQLite's 1000) | pages of write-ahead log before SQLite checkpoints; more, such as 10000, writes faster, but a power cut or system crash can lose more recent commits and reads are slower while writes go on (see [Keep safe](DEPLOY.md#keep-safe)) |
| `WEB_MAX_CONNECTIONS` | 10000 | shared out between the threads; more wait to be accepted |
| `WEB_REQUEST_SECONDS` | 30 | time for a request to arrive, and for an idle connection to live |
| `WEB_STALL_SECONDS` | 10 | longest silence while a request arrives |
| `WEB_DRAIN_SECONDS` | 10 | time to finish open requests after Ctrl-C or SIGTERM |
| `LOG_REQUESTS` | `true` | `false` stops the line logged for each request |
| `LOG_FORMAT` | `text` | `json` writes each log line as one JSON object; see [Logging](#logging) |

Every response of the served app has an `X-Request-Id` header, and the request's line names it. An incoming `X-Request-Id` of 1 to 128 ASCII letters, digits, `-`, `_`, `.` or `:` is kept; otherwise a new one is made: 32 hex digits, a random prefix per process and then a count, so it names a request and is not a secret. The line has the path only: no query string, headers, cookies or body. On SIGINT or SIGTERM the server stops accepting and finishes requests in progress, for up to `WEB_DRAIN_SECONDS`. A serving thread that fails logs why, stops the server and makes it exit with an error, so a supervisor set to restart on failure starts it again. New apps watch for the signals (`marrow.stop_signals()`, handed to `serve_ticking`) before they warm pages and start threads; see UPGRADE.md for earlier ones.

A handler runs on the thread that read its request and keeps it until it answers. Password hashing and slow queries therefore occupy threads; hand longer work to the queue with `marrow.dispatch`. A connection already held by a busy thread waits for it.

Only `PASSWORD_HASHES` requests with a `password` or `current_password` field, or a Basic header under `/api/`, are handled at once, so a flood of sign-ins uses that many times 64 MiB rather than one per thread. A place is held until the request is answered, so it also limits how many `auth.basic` requests run at once; clients that call often should use API tokens. A waiting one still holds its thread, so only a quarter of the threads beyond `PASSWORD_HASHES` may wait, and never the last thread (with 60 threads and 8 hashes, 23 requests in all). Beyond that a password request is answered at once with 503 and `Retry-After: 1`, while other requests are still served.

So that one client cannot take every place, each client that can be told apart holds at most 2 of them, and a quarter of the places are kept for browsers that have signed in before:

- **Known browser.** `marrow.sign_in` (so sign-in, registration and the two-factor step) leaves a `marrow_device` cookie for a year, sealed with `APP_KEY`. It signs nobody in: it only says which account this browser once reached. `server_options` reads `APP_KEY` and `APP_PREVIOUS_KEYS` for it; an app that signs sessions with another key sets `ServerOptions.device_keys`. Without `APP_KEY` (a temporary key in development) no browser is known.
- **Behind your proxy** (`APP_TRUST_PROXY=true`), everyone else is told apart by client address (IPv6 by /64), so one address takes 2 places however many connections it opens. Those with the cookie at one address also hold 2 between them, however many accounts they belong to, apart from the 2 of those without it. People behind one shared address share each of the two: a third sign-in of the same kind at the same moment gets a 503.

What this does not protect, since Blood gives no peer address: **without a trusted proxy, a flood can still answer 503 to nearly every sign-in from a browser or app with no device cookie** (first visits, private windows, `POST /api/tokens`, `auth.basic`) for as long as it lasts. **Anyone who can register can fill the kept places too**, since each account gets a cookie and each cookie 2 places: without a trusted proxy, `ceil(kept / 2)` accounts (by default 1 with 4 CPUs, 3 with 12 or more) together with a flood without cookies leave returning users with a 503 as well. Behind a proxy that takes accounts used from that many addresses, and enough addresses (those included) to fill the open places; a flood from many addresses can still do both. A cookie also stays good for its year after its account is disabled, deleted or has its password reset. Put a per-address connection and request limit in the proxy, and limit who can register there if this matters. Hashing cannot be moved to `http.WorkerPool`: Blood 0.0.26 did not let a worker use the app or its database (not rechecked on 0.0.28). Marrow's sign-ins refuse an empty password without hashing. Hashing your own code does with a password from elsewhere (the query string, another field or header, or outside a request) is not counted.

On macOS every serving thread wakes for each new connection, so connections that are not kept alive cost more CPU the more threads there are. Keep-alive, or a proxy that keeps its connections to the app open, avoids it; `WEB_THREADS` lowers it.

A write that returns rows (`INSERT .. RETURNING`) must use `returning_one`, `returning_opt` or `returning_all`. `scalar`, `query_one` and the like now go to a read-only connection, where a write fails with `sql.Error.Transaction`.

To run work beside each other, use `std.tasks` (`all`, `race`, `scope`, `with_timeout`) or `marrow.together(count, limit, |i| ..)`, which keeps the results in order. Add `std.tasks.Tasks` to the `needs`; tests use `provide { std.tasks.Tasks.Deterministic }`. They only run in parallel while there are threads to spare. Cancelling is cooperative: `with_timeout` stops `std.tasks.sleep`, not a query or a computation.

Apps made earlier copy `main.blood` from `starter/`, and add `log_requests` to `SessionConfig` if they want the setting.

## Policies

A policy is a set of ordinary functions on a model that return `marrow.Access`: `.Allow`, `.Deny("why")` (403 with that message) or `.NotFound` (404, the same as a missing record). A misspelt ability does not compile. `make:resource` writes `can_view`, `can_create`, `can_change` and `can_delete` and calls them; an ability that belongs to no model is just another such function.

```blood
pub fn Post.can_view(post: Post, user: Option<marrow.User>) -> marrow.Access {
    if post.published || marrow.owns_or_admin(user, post.user_id) { return .Allow }
    .NotFound
}
```

In your own handler write `post.can_view(user).authorize()?`; `marrow.access_if(condition)` turns a `bool` into an `Access`, and `marrow.owner_access(user, owner)` is the owner-or-admin rule.

**Roles and named abilities.** List your roles in `http/abilities.blood` (`["editor"]`), give one with `marrow user:role ada@example.com editor` (or `marrow.set_role(email, "editor", ["editor"])`), and ask with `user.has_role(["editor"])` or the `role:editor,writer` middleware. An account has one role, and `role:` names exactly who passes: admins too only if listed. An ability that belongs to no model can be named in the same file:

```blood
fn reports_view(user: marrow.User) -> marrow.Access { marrow.access_if(user.has_role(["editor"])) }
fn super_admin(user: marrow.User, ability: str) -> Option<bool> { if user.is_admin() { .Some(true) } else { .None } }

pub fn gate() -> marrow.Gate {
    let gate = marrow.Gate.new()
    gate.define("reports.view", reports_view)
    gate.before(super_admin)
    gate
}
```

`r.protect("reports", "can:reports.view")` guards a route, and `abilities.gate().check(user, "reports.view").authorize()?` asks in a handler. Guests are refused, and so is everyone for a name that is not defined. The policies `make:resource` writes go through the gate as `posts.view`, `posts.create`, `posts.change` and `posts.delete` (by table), so `before` and `after` apply to them; a record someone may not see they cannot change or delete either. A policy of your own, or of a model made earlier, does so when it calls `abilities.gate().decide(user, "posts.change", marrow.owner_access(user, post.user_id))`. As in Laravel Rust, a `before` that allows also allows what the policy would hide with `.NotFound`, so allow only those who may know it exists; one that refuses leaves a `.NotFound` a 404. A hook that refuses viewing needs the model's `open()` to return false, as `can_view` does. These functions capture nothing and use no database; a decision that needs one goes through `decide`. A route that asks about one record loads it in its middleware and returns `marrow.access_middleware(req, post.can_change(user), mut session)?`.

`gate.after(hook)` runs after an ability or a policy has decided, with the decision: a `fn(marrow.User, str, marrow.Access) -> Option<bool>` whose `.Some(true)` allows what was refused with a 403, `.Some(false)` refuses what was allowed and `.None` keeps it. A `.NotFound` stays one and an answer of `before` is final. Laravel's `after` cannot change an answered ability; this one can, as every ability here answers.

**`can:` with a model.** Laravel's `can:update,post` is a branch of your own in `http/middleware/app.blood`, above the `can` branch, with a function that finds the record and asks its policy:

```blood
fn post_changes(id: i64, user: Option<marrow.User>) -> Option<marrow.Access> needs { sql.Db } fails { sql.Error } {
    match models.Post.find(id)? {
        .Some(post) => .Some(post.can_change(user))
        .None => .None
    }
}

    // in `run`
    if name == "can:update,post" {
        return abilities.gate().model_middleware<sql.Error>(req, "posts.update", 0, mut session, post_changes)?
    }
```

`0` says which `{..}` of the path holds the id, counting from 0. **With `route_key=`** the path holds the key instead: use `key_middleware`, which also takes a function from the key to the id, or a slug of digits would have the record with that id checked:

```blood
fn post_id(key: str) -> Option<i64> needs { sql.Db } fails { sql.Error } {
    match models.Post.find_by_slug(key)? {
        .Some(post) => .Some(post.id)
        .None => .None
    }
}

    // in `run`
    if name == "can:update,post" {
        return abilities.gate().key_middleware<sql.Error>(req, "posts.update", 0, mut session, post_id, post_changes)?
    }
```

 A guest is refused before anything is looked up, a missing record is a 404, and `before` and `after` see the ability name given. Under another record, `/posts/{post}/comments/{id}`, give `1` for the comment and keep the handler's check that it belongs to the post.

Apps made earlier add `http/abilities.blood` as in `starter/`, and the `can:` branch in `http/middleware/app.blood`; `role:` needs neither, and a `role:` branch of your own still comes first.

**Shared pages and policies.** A generated model also has `open()`, true for a resource made `public`: every guest may see every record, so its list and record pages are built once and shared. It has `sees_all(user)` too: whether this visitor may see every record, so that lists and counts come straight from the database (`user is .Some(_)` for a `signed_in` resource, admins only for a `private` one). Its opposite is `sees_none(user)`: whether this visitor may see no record at all (`user is .None` for both). Then nothing is read for them, lists are empty and records are refused, and while it is true for guests the list and record pages send them to sign in. **To publish a resource, make `open()` and `sees_all` true, `sees_none` false, and let `can_view` allow guests. When `can_view` refuses anyone, make `open()` return false, and `sees_all` false for them; `sees_none` must stay false for anyone `can_view` allows some record.** The pages are then built for each visitor, sent `private, no-store`, and filtered by `can_view`; for a visitor `sees_all` refuses, the list is filtered before it is split into pages, which reads every matching record, so for large tables put the rule into the model's `count` and `page` too (a `private` resource does that with `readable_by`, which a change of its rule must change as well). If you forget, nothing leaks into a shared page, because a shared page is built as a guest and leaves out what a guest may not see; but its owner cannot see it there either, and the page count still includes it (as it does when `sees_all` says true and `can_view` refuses). A record page that lists another resource (a book and its orders) is shared only while that resource is `open()` too, so returning false there is enough for owners to see their list.

**A parent's page is shared by the parent's `open()`, not the child's.** While it is shared, its child list is the guest's, so children only their owner may see are missing there, even for the owner, and the list can look empty. Make the parent's `open()` return false too.

`can_view` also filters what other resources show of the record: the children on a parent's page, parent names in lists and reference drop-downs. Not covered: `make:pivot` accessors, your own queries, and "is already taken" on a unique column, which tells that a value exists. Pages you make public yourself with `data_page` are yours to check; a route with middleware is never public.

Resources made earlier have `can_change` returning `bool` and keep working. Adding policies to one means editing it by hand, as a fresh resource shows; a child generated later filters it only if the parent has `can_view` (and then needs `open` and `visible` too).

## API

`routes/api.blood` answers `/api/`. There is no cookie and no CSRF token there, and nobody is signed in unless a route's middleware says so:

```blood
let api = marrow.Routes.new()
api.get("me", "/me", API_ME)
r.group("/api", "api.", ["token"], api)
```

- `token` asks for `Authorization: Bearer <token>` ([tokens](#api-tokens)), answers 401 with `WWW-Authenticate: Bearer` otherwise, and allows each account 60 requests a minute. Put it before `admin` or `verified`. It works only under `/api/`. A route without it is open to anyone and not rate limited.
- In the handler, `marrow.signed_in(session)?` is the user, or a 401.
- `marrow.created(value, location)` is a 201 with the value as JSON, `marrow.no_content()` a 204.
- `errors.check()?` is a 422 listing each field's errors (below), and `marrow.found(record)?` a 404.

The blog's `api.blood` shows all of these.

Two more route middleware say who is asking, both only under `/api/`:

- `stateful` is for scripts on your own pages. It takes a bearer token as `token` does, or else the session cookie of a signed-in visitor. Writes with the cookie need the CSRF token in `X-CSRF-Token` (put `session.token()` in the page), and a request another site made is refused. A request with an `Authorization` header is judged by that alone.
- `auth.basic` takes an email and password with each request and signs nobody in. It is limited as the sign-in page is (5 tries a minute for an account, counted per client network behind a trusted proxy, where each client is also limited over all accounts), accounts with two-factor sign-in are refused, and so is a request from another site. Only failed requests stay counted against the client's limit, though one still being checked counts too. Use it over HTTPS only. `marrow.once(email, password, config.hashing)` is the same check for your own code. It and `marrow.reset_password` take the app's hash cost.

**A guard of your own** (an API key header, say) is Laravel Rust's `RequestGuard`: find who the request is from and hand that to `marrow.request_guard`, in a branch of `http/middleware/app.blood`:

```blood
if name == "auth:key" {
    return marrow.request_guard(req, name, key_owner(req)?, mut session)?
}
```

`key_owner` is yours and returns `Option<marrow.User>`; `.None` is a 401. It works only under `/api/`, refuses another site's requests, counts the account's 60 requests a minute, and gives no scopes unless you pass them (`mut session, "posts:write"`). Right keys use none of the limit for wrong ones. Behind a trusted proxy (`SessionConfig.trust_proxy`), an address refused 20 times in a minute gets a 429 for every guarded request, right key or not, so people sharing that address wait too. Without one, visitors cannot be told apart and wrong keys are not limited: make keys long and random and store a digest. There is one `users` table and one session guard, as in Laravel Rust; tell admins from others by role.

**Callers of another kind** (API clients, devices, partners) keep a table of your own and get a guard of their own, which is a `RequestGuard` with another `User` type:

```blood
if name == "auth:client" {
    return marrow.request_guard_for(req, name, "client", client_of(req)?, mut session)?
}
```

`client_of` is yours and returns `Option<i64>`, and must not find a client you have switched off. The handler reads `session.guarded("client")` and loads that row itself. Nobody is signed in: `current_user` finds nothing, `auth` refuses and no policy mistakes client 1 for user 1. The limits and refusals are those of `request_guard`, and each client has its own 60 requests a minute. A request is one caller: a later guard replaces the earlier. There are no sign-in pages or sessions for them.

### API tokens

A token is shown once, when it is made; only its digest is stored. There are three ways to make one:

- Signed-in users make, list and revoke their own at `/tokens`. Making and revoking asks for the current password. Five wrong ones a minute is the limit for an account, shared with `/confirm-password`, `/account` and `/two-factor`; right ones are not counted. The list shows when each was last used, to the minute.
- A mobile app, which has no browser session, sends `POST /api/tokens` with JSON:

  ```json
  {"email": "ada@example.com", "password": "..", "device_name": "Ada's phone", "code": "123456", "scopes": ["posts.write"], "expires_in_days": 90}
  ```

  The answer is 201 with `{"token": "mt_..", "scopes": [..]}`. `code` is an authenticator or recovery code and is needed only when two-factor sign-in is on; without `scopes` the token has full access, and without `expires_in_days` (1 to 3650) it does not expire. Wrong input is a 422 and too many tries a 429. It shares the sign-in page's limits, 5 tries a minute for an address (and by client address behind a trusted proxy), and the second step's 5 codes a minute.
- On the server: `marrow token:create <email> <name> [days] [scopes]`. `days` is 0 to 3650; left out or 0 the token does not expire, and anything else is refused. `token:revoke <email>` removes all of an account's tokens.

**Scopes** limit what a token may do. They are names of your choosing: declare them in the `SessionConfig` as `token_scopes: ["posts.read", "posts.write"]`, so `/tokens` can offer them and `/api/tokens` accept them, and ask for one with route middleware:

```blood
api.protect("posts.store", "scope:posts.write")
```

Resources made with `make:resource ... api` ask for `<name>.read` to list and show and `<name>.write` to create, update and delete, and add both to `routes.token_scopes()`. Tokens with full access (the default, and every token made before scopes) keep doing everything; a token limited to other scopes can no longer use those routes, and one with only `.write` cannot read. Resources generated earlier are not changed: add the `api.protect` lines yourself.

A token without it gets 403 with `WWW-Authenticate: Bearer error="insufficient_scope", scope="posts.write"`. Several `scope:` middleware on a route ask for all of them; `scope:posts.write|posts.admin` asks for any one. `scope:` only checks the token; put it after `token`, and keep your [policy](#policies) checks. **A route with no `scope:` is open to every token, even one with no scopes.** In a handler, `session.has_scope("posts.write")` asks the same; someone signed in by a browser session has every scope.

No token can widen its own scopes: a token does not open `/tokens`, `/api/tokens` asks for the password, and nothing changes a token once made. If your own API handler calls `marrow.create_token`, you give that up.

`/tokens` offers an expiry of 7, 30, 90 or 365 days; the default is none. Changing or resetting the password removes them all. `marrow token:prune`, or `marrow.prune_tokens()` on a schedule (new apps do it daily), deletes those that expired more than a day ago. An app signs out with `DELETE /api/tokens/current`, which answers 204 and removes only the token sent, whatever its scopes; the user can revoke any of theirs at `/tokens`.

Tokens start with `mt_`. Set `token_prefix` in the `SessionConfig` (and pass the same as `create_token`'s `prefix`) to use your own; tokens made before keep working.

**Apps made earlier** need, all as in `starter/`:

- `marrow.token_migrations(n)` in the migration list, after `account_migrations` and `limit_migrations`. Without it every bearer token request fails with a 500. Tokens made before keep full access.
- For `POST /api/tokens`, the `marrow.auth_api(req, config)` call in the `/api/` branch of `app.blood`. `marrow.auth_routes` now registers `/tokens`, `/tokens/revoke`, `/api/tokens` and `/api/tokens/current`, so routes of your own at those paths conflict.

**Apps made earlier** (breaking): `marrow.route_middleware` now needs the clock, so add `std.sys.Clock` to the `needs` of `middleware.run` and `routes.dispatch`. Their `api.blood` keeps working as it is. To move to route middleware, copy `dispatch` from `starter/routes/api.blood` and put the `/api/` routes in a `token` group; a route left out of it then has no user.

## Accounts and API

- The account can have fields of your own: list `marrow.RegisterField { name: "company", label: "Company", profile: true }` in `SessionConfig.register_fields` and add a text column of that name to `users` in a migration. The register page asks for it, and with `profile: true` (off unless you say so) the user can change it on `/account`. `register: false` makes it a profile-only field, whose column then needs to allow NULL or have a default. Only listed fields are read, and never a column Marrow keeps (`role`, `id` and SQLite's `rowid` and `oid` among them). A column you made unique refuses a value another account holds; make such a field `required`, since two empty values collide too. Pages of your own (`use_screens`) get the inputs to add, with their values, in `screen.fields`. A field posted to `/account/profile` is saved; one left out keeps its value unless it is required.
- The table is `users`, with Marrow's columns `id`, `name`, `email`, `password`, `role` and `session_version`: these names cannot be changed, unlike Laravel Rust's own user model. Add your columns beside them.
- To sign in by a username in place of the email, as Laravel Rust's `#[auth(username)]`, set `config.login_field = .Some(marrow.RegisterField { name: "username", label: "Username", max: 40 })` and add `marrow.username_migrations(n)` to your migrations. The sign-in page, `POST /api/tokens` (its JSON field is then `username`) and `auth.basic` take the username only; give `marrow.once` the column too (`once(name, password, config.hashing, "username")`). Registration asks for name, email and the username. Usernames are letters, digits, `.`, `-` and `_`, and are saved and compared in lowercase. Tries are counted for the account, whichever name asked, and mail, verification and password reset still go by the email. Accounts made before have no username and cannot sign in with a password until you give them one; signed-in sessions, remember me and API tokens carry on. Registering says when a username is taken, as it does for an address. Changing a username is up to your app. A sign-in page of your own names its input `username` (what was typed is still `ScreenData.Login`'s `email`), and a registration page of your own adds that input.
- To read columns you added to `users` as a type of your own, `@derive(sql.Row)` a struct and call `marrow.user_record<Member>(user, ["id", "company"])?`; `marrow.User` itself stays `id`, `name`, `email` and `role`.
- To say who may sign in, set `config.sign_in_when = .Some(sql"active = 1")` in `main.blood`, a condition on the `users` row with columns your migrations add. It is Laravel Rust's `find_for_login`: the sign-in page, `POST /api/tokens` and `auth.basic` answer an account that fails it as they do a wrong password, registration makes the account without signing it in, and `marrow.once` takes it as its last argument. It asks only at sign-in, so sessions, remember me and tokens already made carry on, and a password reset still works; `disable_account` ends those.
- To keep an account out, as with "active users only", call `marrow.disable_account(id)`; `marrow.enable_account(id)` lets it back in, and `marrow.account_id(email)` finds the id for a command of your own. A disabled account cannot sign in by password, Basic header or reset link, its sessions, remember me, API tokens and reset link are removed for good, and `current_user`, `signed_in`, `user_by_id`, `user_by_email`, the token middleware and `request_guard` do not find it. A wrong password, an unknown address and a disabled account get the same answer. No migration is needed: it is kept in `session_version`, so do not write that column yourself. Two things do not check it: `session.user_id()` is only what the cookie says (as after any sign-out), so act for a visitor only behind the `auth` middleware or `current_user`; and your own queries of `users` need `AND session_version >= 0`. A column of your own, such as `active`, stops new sign-ins through `sign_in_when` above; to end the ones already made, call these functions where it changes.
- Passwords are Argon2id (64 MiB, 4 passes, 1 lane, as Laravel Rust's Argon drivers), the only algorithm. `SessionConfig { hashing: marrow.hash_cost(), .. }` reads `ARGON_MEMORY` (KiB) and `ARGON_TIME` (new apps have it; earlier ones add it to `main.blood`). Either may be lowered for a small server, but not below 19456 KiB and 2 passes; a lower value is read as that minimum. A hash takes about a tenth of a second or more of one CPU.

- "Remember me" keeps a visitor signed in for 30 days. Signing out ends that device's sign-in; `/sessions` lists them and signs out the others. A sign-in lasts at most 90 days. Apps made earlier need `marrow.sign_in_migrations(n)`.
- `/account/delete`, linked from `/account`, asks for the password again and then removes the account, its sign-ins, API tokens, reset link and recovery codes. Your own tables lose its rows where their foreign key cascades. `marrow.delete_account(id)` does the same from code.
- Signing in (the form and `POST /api/tokens`) stores the password again when its hash was made at any other Argon2id cost than now, as Laravel Rust does: lowering the cost therefore lowers stored hashes too. `marrow.once` and `auth.basic` check a hash and leave it as it is. Until an account is rewritten, a wrong password takes as long as for an unknown address if its hash is cheaper than new ones, but not if it is costlier.
- `/forgot` makes a one-hour reset link. A link that is used up or expired shows no form. Set `APP_URL` to the address visitors use. A reset never turns two-factor sign-in off. Changing the email makes the account unverified until the new address is verified. An account can change its address three times an hour, since each change mails the old and the new one; an address refused as already registered is not one of them, but ten such refusals in an hour stop further tries. "Send it again" mails a new link three times an hour. It is refused while two-factor sign-in is on (turn it off at `/two-factor` first): otherwise someone could move an account with their own second step onto your address, and you could not get in even after a password reset. A change to the password, email or two-factor sign-in that was already under way when a password reset landed writes nothing, deleting the account included, and `marrow.sign_out_others` does nothing for a session the reset has ended.
- Registering and changing the email take one bare address only, not `Name <address>`. Verification, reset and change-notice mail is not sent to a stored address that is not bare, and no reset link is made for it. `Name <address>` is for mail your own code builds.
- Registering sends an email verification link. It works only while signed in to that account. Protect a route with the `verified` middleware to require it.
- Addresses are trimmed and lowercased when saved and compared without regard to case. Older accounts keep their spelling and can still sign in.
- **Mail is printed to the terminal** on your machine (`APP_ENV=local`) until `MAIL_PORT` names a mail server. Then it is queued, and `marrow queue:work` delivers it. Mail your own code queues before that, with `marrow.send_mail(mail, true)`, is printed by the worker. See [Sending mail](#sending-mail).
- For HTML mail set `html` on the `Mail`, usually `marrow.mail_layout(title, html"<p>$text</p>", footer)`; `body` stays the plain-text version. Attach files with `attachments: [marrow.attach("invoice.pdf", bytes, "application/pdf")]`, at most 25 MiB together. More is refused when the mail is sent, with `mail_fault` saying so. A file name may hold any text but quotes, slashes, backslashes and control characters; an inline image's name is plain ASCII without spaces.
- In tests nothing is sent: with `queue_mail: true`, `marrow.queued_mail(config.key)?` reads back the messages waiting (they are encrypted; the `assert_mail_*` helpers take the key as their last argument), and `marrow.queued_jobs(name)?` the jobs.
- [API](#api) requests sign in with a bearer token.
- Apps made earlier need `marrow.account_migrations(n)` and `marrow.verify_migrations(m)` in their migration list.

### Your own users' table and columns

An app can keep its accounts in a table and columns of other names, which is how Marrow goes onto a database that already has its users. A new app states them in one function, `configuration/users.blood`:

```blood
pub fn users() -> marrow.UserTable {
    marrow.UserTable { table: "members", id: "member_id", name: "full_name", email: "email_address", password: "password_hash", role: "access_level", session_version: "revision", existing: true }
}
```

Every name not given keeps its default (`users`, `id`, `name`, `email`, `password`, `role`, `session_version`). Say it before the first migration: it renames nothing. The function goes to three places, which `starter/` shows:

- the migrations, as their last argument: `auth_migrations`, `role_migrations`, `account_migrations`, `verify_migrations`, `notification_migrations`, `two_factor_migrations`, `sign_in_migrations`, `locale_migrations` and `username_migrations`;
- `SessionConfig.users`, set in `without_environment` of `app.blood`. The sign-in pages, the API, middleware, broadcasting and everything that takes a `Session` read it from there;
- a call that takes neither a config nor a session, as its last argument: `set_role(email, role, [], users)`, `stored_email`, `user_by_id`, `user_by_email`, `user_record`, `account_id`, `account_disabled`, `disable_account`, `enable_account`, `delete_account`, `create_reset`, `reset_link_stands`, `reset_password`, `verified`, `verify_email`, `two_factor_enabled`, `enable_two_factor`, `disable_two_factor`, `regenerate_recovery_codes`, `token_user`, `token_session`, `once`, `user_locale`, `deliver_notification`, `errors.current_password` and `add_user` (for tests).

A call that leaves it out asks the table `users`, so where there is another table of that name, look for these calls. Names come from your code only, never from a request: letters, digits and `_`, and none of the columns Marrow adds (`verified_at`, `verify_sent`, `totp_secret`, `totp_enabled`, `totp_last`, `locale`). A migration given any other name holds no statement that runs. `marrow make:resource` and `make:command` write tests and code that ask `configuration.users()`.

A second guard takes the users' table, so as to refuse it, and columns of its own where its accounts have other names: `marrow.Guard.new("admin", "staff", "/admin/login", configuration.users(), marrow.UserTable { password: "secret", existing: true })`.

**A database that already has accounts** needs `existing: true`, which makes the table only if it is missing and gives its email a unique index. Try it on a copy first, and check:

- The key is an integer that the database numbers (`INTEGER PRIMARY KEY`, `SERIAL`, identity). UUID and text keys are not supported.
- There is one column each for name, email and password, all text. A name split in two needs a column of your own.
- No two accounts share an email, in any case of letters, or the index fails or sign-in takes the first.
- Any other column that is `NOT NULL` has a default, or is a required `register_fields` entry; otherwise registration fails.
- `role_migrations` adds the role column and `account_migrations` the session counter. If the table has a role column already, leave the `role_migrations` line out; its values must be `user`, `admin` or your own roles, and a null is read as `user`.
- `verify_migrations` marks nobody verified. Carry your own mark over in a migration of yours: `UPDATE members SET verified_at = 1 WHERE confirmed_on IS NOT NULL`.
- `$argon2id$` password hashes (PHP, Laravel) sign in and are replaced by Marrow's own. bcrypt and every other form are refused like a wrong password; those people use "Forgot your password?".
- Marrow's other tables must not exist under their names already: `login_attempts`, `password_resets`, `api_tokens`, `user_sessions`, `recovery_codes`, `notifications`, `cache`, `jobs` and the rest of the migrations. A Laravel database has several of these: rename or drop them first.
- The `unique` rule's ignored id is matched against a column named `id`. For the accounts' table use `unique_where` with a condition on your key.
- After writing accounts with ids of your own on PostgreSQL, `marrow.sync_ids("members", "member_id")`.

## Limits and schedules

- **Named limiters** hold several limits, per second, minute, hour or day, for each client or by a key of your own. In `http/middleware/app.blood`, above `route_middleware`:

  ```blood
  if name == "throttle:uploads" {
      return marrow.named_throttle(req, name, [marrow.per_minute(10), marrow.per_day(1000).by("all")], mut session)?
  }
  ```

  then `r.protect("uploads.store", "throttle:uploads")`. A request must be within every limit, and a refused one counts toward none. `per(max, seconds)` takes up to a day. Seconds are whole clock seconds. Outside routes, `marrow.limit_remaining(key, max, seconds)` and `marrow.clear_limit(key)` go with `too_many`.
- `marrow.too_many(key, max, seconds)` limits anything; the `token` middleware allows each account 60 requests a minute. Each use is counted in one statement, so requests arriving together cannot pass the limit (on PostgreSQL they take turns under a lock). A password try is counted before the password is checked.
- `r.protect`, `max_body`, `without_csrf`, `cache_headers`, `fixed_page`, `data_page` and `shared_max_age` name routes added before them; a name no route has stops the app at start.
- `r.protect("comments.store", "throttle:10")` allows 10 requests a minute on a route; `throttle:100,5` is 100 in five minutes (at most `,1440`, a day). Routes with the same numbers share a count; a third part, as `throttle:5,1,uploads`, keeps one apart. A signed-in user is counted by account. A guest is counted by address behind a trusted proxy (`APP_TRUST_PROXY=true`); **without one all guests share one count**, so one visitor can use it up for the others.
- A request over a limit gets 429 (JSON for an API client) with `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining: 0` and `X-RateLimit-Reset`. Other responses of a throttled route, and of one behind `token`, carry `X-RateLimit-Limit` and `X-RateLimit-Remaining`, when `middleware.after` returns `marrow.route_after(name, mut session, response)`, as a new app's does. Apps made earlier are limited without it, but need that line for the headers.
- Behind your own proxy, set `APP_TRUST_PROXY=true` to also limit each client address: 20 sign-ins, 5 registrations and 5 reset requests a minute. The address is the last one in `X-Forwarded-For`, so the proxy must append or set that header. A port, brackets and an IPv6 zone are dropped and an IPv4-mapped address counts as IPv4, so `1.2.3.4:5000` and `[2001:db8::1]:443` are fine (an IPv6 address with a port needs the brackets). Anything that is not an address counts as `"unknown"`, one limit shared by all such requests; `marrow.forwarded_for` answers the same way. The server cannot see the connection's own address, so without the setting there is no per-client limit. Never set it if visitors can reach the server directly: they would choose their own address. Apps made earlier add `trust_proxy: marrow.setting("APP_TRUST_PROXY", "false") == "true"` to the `SessionConfig` in `main.blood`. The sign-in limit of 5 tries a minute is then counted per account and client network (an IPv4 address or an IPv6 /64), so a stranger's guesses do not lock the owner out. The cost: someone guessing from many networks gets 5 tries a minute from each. `marrow.once` is given no client, so it counts every try at the account.
- `token:create <email> <name> <days>` makes a token that expires.
- `console/schedule.blood` lists the tasks in `tasks()` and runs each by name in `run_task`, which answers `.None` when it worked and `.Some(reason)` when it did not. A task is `marrow.Task { name: "report", cron: "0 8 * * 1" }`. An expression that cannot be read is never due (month and day names such as `MON-FRI` are not read), and `schedule:run` says so on stderr, as for a window; `marrow.cron_valid` checks one in a test.
- In a new app `blood lint` advises that some `needs` and `fails` of `run_task` and `wanted` in `console/schedule.blood` are never used. Leave them: they are what `main.blood` provides and catches, so a task or a condition of yours can read the database, send a request or fail without editing anything else.
- `zone: "Europe/Berlin"` reads the expression on that zone's clock, daylight saving included, from the server's `/usr/share/zoneinfo` (a server without it names the task on stderr and never runs it). A time the clock jumps over is not made up for. When the clock is put back, a task tied to some hours runs once, and one that runs every hour runs in both. `offset: 120` is a fixed two hours ahead of UTC, `-300` five behind.
- `every_seconds: 10` (a divisor of 60) repeats the task in each minute `cron` names. `schedule:run` then stays until the minute ends, so `schedule:work` may wait up to a minute after Ctrl+C. Tasks run one after another: a slow one delays the rest, and a missed turn is not made up for. `schedule:interrupt` (after a deploy) makes every `schedule:run` in progress on the database stop repeating: tasks due that minute still run once, a task already running finishes, and later runs are not affected. In your own loop it needs nothing: `next_due` answers `.None`. Apps made earlier copy that command's branch from `starter/main.blood`.
- `schedule:clear-cache` releases the overlap lock of each task that holds one, after a run that was killed before it could; a run still going is then no longer protected. Which server has a `one_server` task's minute, and other locks, stay. Apps made earlier copy that command's branch too.
- `between: "08:00-17:00"` and `unless_between:` are read on the task's clock. For other conditions, `wanted(name)` in `console/schedule.blood` answers `false` to skip a run (`marrow.weekdays()` and the like are UTC).
- `environments: ["production"]` runs the task only where `APP_ENV` is one of these. **Unset counts as `production`.**
- `job: "log"` (with `payload`, `queue`) queues a job, `command: ["cache:prune"]` runs a command of the app, `exec: [program, args..]` a program, `shell: "..."` a `/bin/sh` line. Such a task needs no branch in `run_task`; `overlap` on a `job` covers the queueing only.
- `ping_before`, `ping_after`, `ping_success`, `ping_failure` are addresses asked for with GET (ten seconds at most). A failed ping is noted on stderr, without the address, and changes nothing else.
- `overlap: 3600` skips the task while its last run still holds its lock, for an hour at most. `one_server: true` runs it (with its repeats) on one of the servers sharing the database.
- `before(name)` runs ahead of a task and can stop it with `.Some(reason)`. `after(result)` sees `result.failed()`, `result.error` and `result.output`: report failures or successes there. A task that fails, a database error in `wanted` or around the run included, does not stop the others, and `schedule:run` then exits with a failure.
- `output: "storage/report.log"` (with `append: true` to add to it) keeps what the task writes to stdout and stderr. The task then runs in its own process, so a crash in it counts as its failure; without `output`, a crash ends the whole `schedule:run`. The folder must exist. `run_task` there sees a new process.
- `email_output_to: ["ops@example.com"]` mails what the task wrote after each run, `email_written_output_to` only when it wrote something, `email_output_on_failure` only when it failed. The mail is sent at once, not queued; without an `output` the text is kept in `storage/logs/`. A `job` only queues, so it writes nothing there.
- `schedule:test` (or `schedule:test --name=report`) runs one task now, due or not and whether or not `wanted`, in any environment; its overlap lock still counts.
- `schedule:work` starts `schedule:run` every minute without waiting for the one before. Ctrl+C lets the runs in hand finish.
- An app made earlier keeps working with its old loop, which leaves out tasks with `zone` or `environments` and ignores `every_seconds`, `wanted`, pings and the declared actions: copy `console/schedule.blood` and `run_schedule` of `main.blood` from a new app to get them. `marrow.due(n)`, `daily_at`, `cron` and the other questions still answer for the current minute.
- Apps made earlier need `marrow.limit_migrations(n)`.

## Settings, packages, ticks and one binary

**Typed settings.** `configuration/app.blood` holds a struct for your own settings, filled by `marrow.required_setting`, `number_setting` (with a range), `flag_setting`, `list_setting` and `choice_setting` from the environment or `.env`. A wrong value fails with `marrow.BadSetting`, which names the setting and never its value; add a file and a struct for each further area.

**Providers.** `bootstrap/providers.blood` is where the app is put together: `register()` runs first for every command (no database: the starter reads its settings there, so a bad one stops the program), and `boot()` after migrations, before `serve`, `queue:work` and `schedule:run`. Services themselves are Blood layers, given with `provide`.

**Packages.** A Blood package exposes plain functions; take them into the app in one place:

- routes and commands: a `marrow.Package { name, path, middleware, routes, commands }` in `bootstrap.packages()`, whose routes are mounted under `path` and named `<name>.<route>` and whose commands `list` shows. The route ids must be free, so let the package take its first one from you.
- handlers and command bodies: a branch in `bootstrap.answer(req, session)` and in `bootstrap.run(name)`. Blood keeps no functions that use the database, so Marrow cannot call them from the value.
- migrations: `all.append_move(blog.migrations(120))` in `database/migrations.blood`. Versions are one sequence and `migrate` refuses one below a migration that has run, so number a newly added package after your newest migration. The `make:` commands number from the files in `database/migrations/` and do not see a package's numbers: renumber a later one that would come before them.

**Ticks.** `bootstrap.ticks()` names work the server does every so often on a thread of its own, and the `bootstrap.Ticking` layer does it: `marrow.Tick { name: "flush", every_ms: 10_000, immediately: false, at_shutdown: true }`. Every server process runs its own; for once across servers use the scheduler. An app that serves with `serve_broadcasting` runs no ticks. There is no `defer()`: Blood cannot run code after a response is sent, so queue a job.

**One binary.** Views are compiled in already. `marrow embed` writes the files of `public/` and `lang/` into `embedded/files.blood`, so the next `marrow build` carries them; hidden files (but for `public/.well-known/`), env files (`.env`, `.env.*`, `*.env`) and links are never taken, and `embed` names what it skipped. The program writes them out where it starts, replacing files it wrote itself, removing those it no longer carries, and leaving ones changed since (recorded in `storage/embedded.txt`; a program that carries nothing removes nothing). A file it found already identical is not its own, so it is neither replaced nor removed later. A record written before this rule cannot tell the two apart: the files it lists are still replaced, but removed only after a newer program has written them. `embed --clear` empties it again; run `build` first if `public/islands/` should be included.

Apps made earlier: copy `bootstrap/`, `configuration/` and `embedded/`, and the lines that use them from `main.blood`, `routes/web.blood` and `console/commands.blood`.

## Flags, commands, pages and languages

- `marrow.feature_enabled("name")`, switched with `marrow feature:on name`. `feature:off name` is a kill switch: no scope has the flag on, whatever was stored for it, and no resolver is asked, until `feature:on` (which leaves stored values as they were) or `feature:purge`. Needs `marrow.feature_migrations(n)`.
- Per user or other scope: `marrow.feature_value("button", marrow.user_scope(id), || -> str { "blue" })` asks the closure once and keeps the answer (`feature_active` for on/off; `"false"` is inactive). Change it with `activate_feature`, `deactivate_feature`, `forget_feature`, `set_feature_everyone` (stored scopes only) or `feature:purge name`. Needs `marrow.feature_scope_migrations(n)`.
- Guard a route with flags: `feature:a,b` answers 400 unless all are on, `feature.any:a,b` unless one is, and `feature.redirect:/upgrade,a` sends the visitor to `/upgrade` instead. Unless the flag is switched off, the signed-in user's stored value (the guests' for a visitor) wins over the global switch; the middleware asks no resolver, so call `feature_active` first where one should decide. Needs both feature migrations.
- In a test, `marrow.fake_feature("name")`, `fake_feature("name", false)` or `fake_feature_value("button", "red")` pins what every scope gets, without asking resolvers. It writes to the test's database.
- Add your own commands in `console/commands.blood`, or with `marrow make:command`; `list()` there names them for `marrow list`, and a name it lacks is refused with a failure before anything is migrated. A command that did not work says so with `fail marrow.CommandFailed { why: "no account has that email" }`, which prints `why` and exits with status 1, or with `code: 3`; any other error it fails with exits non-zero too. An app made earlier needs that `list()`, and the `// marrow:commands`, `// marrow:run` and `// marrow:jobs` markers, before the generators work.
- `marrow.page_with(status, marrow.Meta { title, description, canonical }, body)`. `Meta` and `PublicPage` also take `head: marrow.Head { .. }` for Open Graph, Twitter cards, `robots` and JSON-LD; see [head metadata](#head-metadata).
- `marrow.translate(marrow.preferred_locale(req, ["en", "pl"]), "welcome")` reads `lang/pl.txt` (`welcome=Witaj`).
- Set `SessionConfig { .., languages: marrow.languages(["en", "pl"]) }` and rejected forms and flash messages follow the visitor's choice, else `Accept-Language`. In `lang/pl.txt`, a rule's line is `validation.min_length=:Attribute: co najmniej :min` (or `validation.field.rule`), an upload's rules are `file_type` (`:values`) and `file_size` (`:max`, in bytes), a name is `validation.attributes.email=adres`, and any other message is keyed by its English text (`Signed out.=Wylogowano.`). Start translated messages with a capital. `session.t(key, values)` and `session.t_choice(key, count)` (`plik|pliki|plików`, `{0}`, `[5,*]`) translate your own pages. The built-in pages' headings and labels are keyed by their English text too (`Sign in=Zaloguj się`), as are an `abort`'s message and status name on `marrow.abort_page`. The 403, 404 and 500 pages of `http/errors.blood` are keyed the same way (`Not found=Nie znaleziono`). The sign-in pages' emails are translated too, into the account's saved language (see [Mail extras](#mail-extras)); `marrow.account_links` and token scope names stay English.
- A language is read from `lang/<locale>.txt`, `lang/<locale>.json` or both (the text file wins). JSON may be nested: `{"validation": {"presence": ".."}}` is `validation.presence`. A JSON file that cannot be read gives nothing, and `config.languages.broken()` names it; a new app prints that at startup.
- `session.set_locale("pl")?` in a handler keeps a visitor's choice from the next request on, and returns false for a language not in `languages`. A signed-in user's choice is stored on the account (`marrow.locale_migrations(n)` adds the column), follows them to other devices, and `marrow.user_locale(id)?` reads it outside a request. Signing out forgets it in the browser. Public pages are built without a visitor, so they are not translated: give each language its own address.
- A page made without a session takes `marrow.visitor_phrases(req, config)`, with `.t(key)` and `.locale`, as `http/errors.blood` does. In an app made earlier, copy that file and pass `req, config` to `errors.respond` in `app.blood`, and add the migration.

### Console commands

```
let report = marrow.signature("report:send", "Mails a report", [("user", "Who")], [("d|days=", "How far back"), ("w|weekly", "By week"), ("tag=*", "Only these")])
let out = marrow.output(std.os.args())
out.info("Sending")          // coloured on a terminal
out.verbose("3 rows")        // only with -v
```

- Options: `--days=7`, `--days 7`, `-d 7`, `-d7`; flags join as `-wx`; `tag=*` is read into a `Vec<str>` field. `-h` is always help.
- `marrow.output` gives `line`, `info`, `success`, `warn`, `error` (shown even with `-q`), `verbose` (`-v`), `very_verbose` (`-vv`), `debug` (`-vvv`) and `paint`. `NO_COLOR`, `TERM=dumb`, `--ansi` and `--no-ansi` are honoured. It needs `std.sys.Env`.
- Prompts: `ask`, `secret`, `confirm` and `choice` also read a line from a pipe. `multiline`, `multiselect`, `search` and `autocomplete` (Tab completes; needs `std.sys.Tty` and `std.sys.Fs`) give their default at once when input is not a terminal. Menus are numbered; there are no arrow keys.
- `marrow.progress_bar(total)`, and `marrow.spinner("Importing")` for work of unknown length; the spinner turns when you call `tick()`.
- `marrow.trap()` catches Ctrl+C and SIGTERM so the command can stop between steps (`trap.caught()`); needs `std.sys.Signals`.
- `marrow.isolate("report:send")` returns `.None` while another run holds the command's cache lock (`service_migrations`).
- `event:list [--event=text] [--json]` prints `events.list()`. `lang:publish <locale>` adds to `lang/<locale>.txt` a commented line for every built-in text and validation rule it lacks; nothing changes until you remove a `#` and translate.
- An app made earlier needs these lines in `main.blood`, after the `key:generate` command, and `list()` from a new app's `events/listeners.blood`:

```
if command == "lang:publish" { marrow.lang_publish(std.os.args())?; return }
if command == "event:list" {
    std.sys.Stdio.write_out(std.bytes.of_str(marrow.event_list(events.list(), std.os.args())))?
    return
}
```

## Your own markup for the built-in pages

Before `marrow.auth` in `app.blood`, give the session your own markup for the sign-in, account, token, two-factor, sign-ins, notification and refusal pages:

```blood
session.use_screens(marrow.Screens { body: .Some(views.auth.body), layout: .Some(views.auth.layout) })

pub fn body(screen: marrow.Screen) -> Option<html.Html> {
    match screen.data {
        .Login { email } => {
            let title = screen.t("Sign in")
            let errors = screen.error_list()
            .Some(html"""
                <h1>$title</h1>$errors<form method="post" action="/login"><input name="email" value="$email"><input type="password" name="password"><button>$title</button></form>
                """)
        }
        _ => .None
    }
}

pub fn layout(screen: marrow.Screen, body: html.Html) -> html.Html { marrow.layout(screen.title, body) }
```

`.None` keeps the built-in page; `screen.body` is its markup, to wrap. `marrow.ScreenData` lists each page's data and the fields its forms post. Write no CSRF field: every `<form method="post">` to this site that has none is given one. A form that could send it to another site, by `action`, `formaction` or a `<base>`, is left without. Use `html"..."` so that values stay escaped. Flash messages are in `screen.notice`, translated errors in `screen.errors`.

## Authentication events

The sign-in pages record what happened: registering, sign-in attempts, failures and limits, signing in and out, password and email changes, and two-factor steps. Read them after `marrow.auth`, and after `marrow.auth_api_heard` for `POST /api/tokens`:

```blood
let response = marrow.auth(req, mut session, config)
for event in session.auth_events() {
    match event {
        .LoginFailed { login, .. } => std.sys.Stdio.eprintln("failed sign-in for $login")
        _ => {}
    }
}
```

Calling `marrow.delete_account` or the like yourself records nothing. Your code runs in the request, so queue slow work with `marrow.dispatch`. Events carry account ids and what was typed as the login, never a password, code or token.

New apps give them to listeners like any event: `events.heard` wraps each as `events.Event.Auth`, and `.Auth { .. } => [marrow.listener("audit")]` in `events/listeners.blood` names who hears it, run at once or queued. `marrow.Events` fakes leave these alone. An app made earlier copies `Auth`, `heard` and its two calls from `starter/`.

## Two-factor and notifications

- Signed-in users turn on two-factor sign-in at `/two-factor`, once their email address is verified; until then the page offers to send the verification link. This keeps someone who registered with another person's address from locking them out. `marrow.enable_two_factor` in your own code does not check it. The setup page shows a QR code, drawn by Marrow itself, and the key to type instead. Recovery codes are shown once; the same page makes new ones after asking for the password. Turning it off signs out the account's other sessions. An account gets five tries at a code a minute, at the sign-in step and at setup together; wrong passwords on the `/two-factor` forms do not use them up. A password reset or change, and signing out everywhere else, send a waiting second step back to the sign-in page and replace a secret that was shown but not yet turned on, so scan the code again.
- Secrets are stored encrypted under a key derived from `APP_KEY`, so set it to something permanent. After it changes without the old key in `APP_PREVIOUS_KEYS`, codes from the app are refused (the second step is still asked for): sign in with a recovery code, turn two-factor off and set it up again.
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
- `sql.tx_write` itself does not try again after a deadlock and has nowhere to put work for after the commit: use `marrow.transaction` for those.

Marrow uses transactions for password reset, account changes, turning two-factor sign-in on or off, verification mail and `db:seed`. Apps made earlier can wrap `database.seed()?` in `main.blood` the same way.

### Deadlock retries, nesting and work after the commit

```blood
let id: i64 = marrow.transaction<i64>(3, { mut work => try {
    provide { sql.InTx(work.tx) } {
        let order = models.Order.create(draft)?
        work.after_commit("receipt", "${order.id}")
        order.id
    }
} }, { name, payload => after_commit(name, payload)? })?
```

- The first argument is how many times the body may run in all. It runs again after a deadlock, a serialization failure or a busy database, and after nothing else.
- A retry runs the whole body again, so the body must change nothing but the database. Send mail and call other servers in the last closure: it gets each `after_commit` name and payload once, after the commit, and never after a rollback. If it fails, the data stays and the rest are not run. A job queued with `marrow.dispatch` inside the body is part of the transaction and is the safer choice for work that must happen.
- The body returns a `Result`; `try` makes it from database failures. A body that can also `fail marrow.Abort` passes that on and keeps the rest: `try { .. } catch { marrow.Abort { status, message, errors, failure } => fail marrow.Abort { status, message, errors, failure }, e => .Err(e) }` around `.Ok(..)`.
- Failures that may be caught by the caller, and `after_commit` with them, are rolled back alone with `marrow.nested(mut work, { mut work => try { .. } })`, inside the `provide`. Its body returns a `Result` as the transaction's does, and `.Err` rolls that part back.
- `marrow.transaction` inside a transaction fails with `sql.Error.Transaction`, since what it ran after its commit could still be rolled back. Use `nested`.

## Writes that arrive at once

Requests run side by side, so a check followed by a write belongs in one [transaction](#transactions): on SQLite `sql.tx_write` takes the write lock before the check. PostgreSQL has no such lock: call [`marrow.lock_for_transaction`](#postgresql) first.

- **Ids are not reused.** A plain `INTEGER PRIMARY KEY` hands out the id of a deleted record again, so a request that had already looked that record up could change or delete somebody else's new one. Generated migrations say `AUTOINCREMENT`, and `marrow.migrate` rebuilds every other table that has a plain integer key, keeping its rows, indexes, triggers and views, in one transaction. Migrations that have run are not edited.
- **Taken values answer with the validation message.** Generated `store` and `update` check unique columns and referenced records inside the transaction that writes (`insert_checked` and `change_checked`). The account page does the same for a new email address.
- **Factories** number their records under the write lock.

**Apps made earlier:** copy in the new `vendor/marrow/` and run `migrate` (serving does it too). That gives the ids and the account page. It needs `marrow.migrate` rather than `sql.migrate` in `main.blood`. The rebuild copies every such table once, so back the database up first and expect it to take a moment on a large one. Your own handlers and models are not changed: a resource with a `:unique` or `references` column still checks before its transaction and can answer 500 to one of two identical requests, and `factory_with` is not safe to run twice at once. Copy the shape from a newly generated resource.

## Models written by hand

`make:resource` writes a model's methods as code you own. For a table you describe yourself, `@derive(marrow.Model)` writes the basic ones:

```blood
@derive(sql.Row, marrow.Model)
pub struct Note {
    pub id: i64
    pub title: str
    pub created_at: str
    pub updated_at: str
}

let note = models.Note.create(models.Note { id: 0, title: "Hello", created_at: "", updated_at: "" })?
note.title = "Hi"
let _ = models.Note.update(note)?
let found = models.Note.find(note.id)?
```

- `table()`, `query()`, `find(id)` (an `Option`), `all()` (by id), `create(record)` (returns the row made), `update(record)` and `delete(id)` (both return how many rows).
- The table is the struct's name in snake case and plural (`Note` is `notes`); `@marrow.Model(table: "people")` on the struct names another.
- It needs `id: i64` or `id: str`. A text id (a UUID, a ULID, a code) is the record's own: `create` keeps it, and an empty one gets a version 7 UUID. Every other field is a column of the same name, or the one `@sql.Row(column: "..")` names (`id`, the timestamps and `deleted_at` too); a `bool` is an integer column, as Marrow's migrations make it. A `sql.Row` written by hand must list in `columns()` one column for each field, in order.
- `id`, `created_at`, `updated_at` and `deleted_at` are never written from the record, so the last three need a database default or `null`. `update` sets `updated_at`.
- A `deleted_at` field makes the model soft-deleting: `delete` marks the row, and `query`, `find`, `all` and `update` leave it out. `query().with_trashed()` reads it.
- No hooks, policies, validation or `fillable` list run, and there are no relationships. A struct with its own function of one of these names cannot derive it.

## Queries and scopes

```blood
let posts = marrow.query("posts").where_eq("user_id", id).latest().take(5).all<models.Post>()?
let total = marrow.query("orders").where_eq("status", "paid").sum<i64>("amount")?
let _ = marrow.upsert("features", ["name"], [("name", sql.text("beta")), ("enabled", sql.int(1))])?
```

- Narrow: `where_eq`, `where_in`, and `filter` with any `sql` condition (`sql.gt`, `sql.like`, `sql.is_null`, `sql.or_all`, `sql"..."`). Typed column names work: `.filter(sql.eq(models.Post.c().title, "Hello"))`.
- Common conditions: `where_null`, `where_not_null`, `where_between`, `where_gt`, `where_ge`, `where_lt`, `where_le` and `where_like` (ignores case; on SQLite for ASCII only). On SQLite a word compared with a number column by `where_gt` and its like, or `where_between`, counts as greater than any number, so check what a visitor sends; on PostgreSQL it matches no row.
- Group and combine: `or_where`, `or_where_eq`, `where_group` (below).
- A value its column cannot hold, such as `seven` for a number, matches no row, on PostgreSQL as on SQLite, and writes nothing. That covers the values given to `where_eq`, `or_where_eq`, `where_in`, `where_key` and `where_pivot`, and to the `exists` and `unique` rules. What you write yourself (`sql"..."`, `sql.eq`, `sql.gt` and the like in `filter`, `having` or `where_pivot`'s `filter_pivot`) is sent as it is, and PostgreSQL fails the query, so check such a value first. A value that PostgreSQL reads in another spelling, such as `Jan 2 2027 10:00 UTC` for a time or a UUID without hyphens, is compared as usual: where Marrow cannot tell, it asks the database (`pg_input_is_valid`; before PostgreSQL 16 the value is sent as it is, and one the column cannot hold then fails the query). `marrow.Postgres` reads a table's column types once and keeps them; it reads them again after its own `CREATE`, `ALTER`, `DROP`, `DO` or batch, and before altering a value, so a type changed by another process turns no value into one that matches nothing.
- Sort and cut: `order_by`, `order_by_desc`, `latest`, `oldest` (both by the key, or `latest("created_at")`), `take`, `skip`.
- Look: `to_sql()` gives the statement and its bound values without running it.
- Long lists: `where_in` and relation loads send each number or text once, and 500 or more of them as one JSON value, which SQLite looks up (`json_each`) where it would compare every row with each placeholder. `marrow.Postgres` turns it back into placeholders; on `sql.pg` without it such a query fails. A list in your own `sql"..."` is sent as it is.
- Run: `all`, `first`, `count`, `exists`, `sum`, `min`, `max`, `avg`. Aggregates ignore `take` and `skip`; all but `count` and `exists` are `.None` over no values.
- `order_by_raw(sql.frag("length(title)"))` sorts by an expression, and `in_random_order()` shuffles.
- `marrow.upsert` needs a unique index or primary key on the columns it matches, and every required column in the row. `marrow.upsert_all(table, unique_by, rows, ["price"])` writes many rows in one statement; the columns listed last (for `upsert` too) are the only ones an existing row takes.

**SQL of your own, into a struct.** Derive `sql.Row` and end the statement with `query_as` (every row), `query_opt` (`.None` when there is none) or `query_one`; `scalar<i64>()` reads a single value and `exec()` writes and counts. Fields take the column of their name (rename with `AS`), `Option` takes a `NULL`, and what you put in with `$name` is bound, never pasted into the SQL:

```blood
@derive(sql.Row)
pub struct ShelfRow {
    pub id: i64
    pub title: str
    pub owner: str
    pub borrower: Option<str>
}

pub fn shelf(user_id: i64) -> Vec<ShelfRow> needs { sql.Db } fails { sql.Error } {
    sql"""
        SELECT books.id, books.title, users.name AS owner, NULL AS borrower
        FROM books JOIN users ON users.id = books.user_id
        WHERE books.user_id = $user_id
        ORDER BY books.title
        """.query_as<ShelfRow>()?
}
```

No global scope or soft delete applies to it.

**Grouping.** Conditions all have to hold. `or_where` keeps the rows that the conditions so far keep and also those its own conditions keep, and `where_group` adds several as one:

```blood
marrow.query("posts").where_eq("published", 1i64).or_where({ move o => o.where_eq("user_id", me).where_eq("draft", 1i64) })
models.Post.query().where_eq("user_id", me).where_group({ move g => g.where_eq("title", q).or_where_eq("body", q) })
```

What follows an `or_where` holds for both sides, so `a.or_where(b).where_eq(c)` is `(a OR b) AND c`, unlike Laravel's `a OR (b AND c)`. Global scopes, soft deletes and the key of a relationship (`rel.of(id)`) are never inside the OR, in bulk updates and deletes too. A scope written with `where_eq` or `filter` rather than `global_scope` is an ordinary condition. A group takes conditions only; anything else in it fails the query.

Inside `scope`, `when` and `when_some`, an `or_where` reaches only the conditions added there, so those from before always hold: `where_eq(a).when(x, ..)` with `where_eq(b).or_where_eq(c)` inside reads as `a AND (b OR c)`. A lone `or_where` there is therefore an ordinary condition. To widen the whole query, call `or_where` on it directly.

**Dates.** `where_date(column, "2026-03-04")`, `where_year`, `where_month` and `where_day` take an optional comparison (`"<="`); `where_past`, `where_future` and `where_today` compare with now. They read date and timestamp columns, held as text in UTC.

**JSON.** `where_json("meta->tags->0", "news")` matches a value inside a `json` or `jsonb` column, of the same type: the number 1 is neither `true` nor `"1"`. It takes `!=`, and `<`, `<=`, `>`, `>=` for numbers and text. `where_json_null` (missing or `null`) and `where_json_not_null` go with it. Keys are letters, digits, `_` and `-`; all digits are a place in a list.

**Counters.** `increment` and `decrement` change a column of every matching row in one statement, so two requests at once both count. They return how many rows matched.

```blood
marrow.query("posts").where_eq("id", id).increment("views")?
marrow.query("products").where_eq("id", id).filter(sql.ge(sql.ident("stock"), 1i64)).decrement("stock")?
```

They take conditions only: a query with a join, group, sort, `take` or `skip` fails. No hook runs and a null stays null. On a model's query (`models.Post.query()`) they set `updated_at`, as bulk `update` and a soft `delete` do; `marrow.query("posts")` writes only what it is told, unless you add `.stamped()`. The page cache sees them like any other write.

**Bulk writes.** `update` sets columns in every matching row, `delete` removes the rows, and `insert_or_ignore` adds the rows that no unique index or primary key stands in the way of. Each is one statement and returns a count.

```blood
let _ = marrow.query("posts").where_eq("user_id", id).update([("published", sql.int(0))])?
let _ = models.Post.query().where_eq("posts.user_id", id).delete()?
let _ = marrow.insert_or_ignore("tags", [[("name", sql.text("news"))], [("name", sql.text("tips"))]])?
```

- `update` and `delete` keep to the query's conditions and global scopes, and refuse what `increment` refuses, as well as `select`, `distinct`, locks and unions: they never change more rows than the query reads. To narrow by another table, a sort or a limit, give `where_in_query` a second query. **A query with no conditions changes every row.**
- `delete` sets `deleted_at` when the query knows the table is soft-deleting: it came from `soft_deleting` (a soft-deleting model's `query()`), or used `without_trashed`, `with_trashed` or `only_trashed`. A bare `marrow.query("posts")` removes the rows.
- `force_delete` removes them either way. Unlike Laravel it keeps to every global scope, so trashed rows go only with `with_trashed()` or `only_trashed()`.
- No hooks run. `updated_at` is set on a model's query, and by `marrow.upsert` on a row it changes where the column holds text, unless you give a value.

**One value, one row.** `value<T>(column)` is the first row's value, `.None` without a row or for a null; `pluck<T>(column)` is that column of every row, read as `Option<T>` if it can be null. Both replace what the query selects. `sole<T>()` is the only matching row, and fails with `marrow.Abort`: 404 for none, 500 for more than one.

**Conditions that depend.** `when` applies a change only if something holds, and `when_some` only if there is a value:

```blood
marrow.query("posts").when(mine, { move q => q.where_eq("user_id", id) })
    .when_some(search, { move q, term => q.filter(sql.like(sql.ident("title"), "%$term%")) })
```

**Find or make.** `first_or_create` returns the row whose columns hold the first list, or inserts one with both lists. `update_or_create` also writes the second list to a row it finds (the lowest `id` of several). Both give `.record` and `.created`. A soft-deleted row (`deleted_at`) is not found: a new one is made, or, where a unique index still holds the deleted one, the call fails with `sql.Error.UniqueViolation`.

```blood
let tag = marrow.first_or_create<models.Tag>("tags", [("name", sql.text("blood"))])?
let seat = marrow.update_or_create<models.Seat>("seats", [("user_id", sql.int(id))], [("row", sql.int(4))])?
```

Calls that arrive at once make one row: the search and insert share a write transaction, with a lock on the table's name on PostgreSQL. Add a unique index on the columns you search too, which also holds against inserts made any other way. They run no model hooks (a generated model's `Tag.first_or_create([("name", sql.text("blood"))], record)` and `Tag.update_or_create(.., record, edit)` do); `update_or_create` sets `updated_at` on a row it writes.

**Distinct.** `marrow.query("posts").select(["user_id"]).distinct()` leaves out repeated rows. `count`, `sum`, `min`, `max` and `avg` are then over the rows that remain. `load_by` refuses `distinct` with `take` or `skip`.

**Prepared statements.** On SQLite each connection keeps the builder's reads prepared, so they are not parsed again on every request; a schema change, from `migrate` in another process too, is picked up by itself. A statement with more than 8 bound values, such as a long `where_in`, is prepared each time, so that lists of many lengths do not push the others out of the cache of 64. On PostgreSQL the builder's reads are not kept: there a kept statement fails once when its table's columns have changed.

**Unions.** `marrow.union([first, second])` gives the rows of any of the queries, without repeats; `union_all` keeps them. Each query keeps its own conditions, order and `take`. What you add afterwards applies to the combined rows, which go by the first query's table name. All must give the same columns in the same order.

**Subqueries.** `where_exists`, `where_not_exists`, `where_in_query`, `where_not_in_query` and `marrow.from_sub(query, name)` take another query. `where_column` compares two columns, which ties the two together:

```blood
let comments = marrow.query("comments").where_column("comments.post_id", "posts.id")
marrow.query("posts").where_exists(comments)
```

Policies and soft deletes are not applied inside a subquery by themselves, and there are no table aliases, so a subquery cannot be tied to its own table.

**In parts.** `chunk` and `chunk_by_id` hand a long list to your function a part at a time; return `false` to stop, and they return `false` too.

```blood
let _ = marrow.query("users").order_by("id").chunk<models.User>(500, { users => greet(users)? })?
let _ = marrow.query("posts").where_eq("draft", 1).chunk_by_id<models.Post>(100, { p => p.id }, { posts => publish(posts)? })?
```

`each` and `each_by_id` are the same with one row at a time, read in parts underneath (Laravel's `lazy` and `lazy_by_id`): `marrow.query("posts").each_by_id<models.Post>(100, { p => p.id }, { post => publish(post)? })?`. `cursor(size, each)` gives one row at a time too. On PostgreSQL it is one query read through a server cursor, `size` rows at a time, in a transaction that stays open until the end, so rows written meanwhile do not show: `marrow.query("posts").order_by("id").cursor<models.Post>(500, { post => publish(post)? })?`. SQLite has no such cursor here (Blood's `sql` package reads each query's result whole), so there it is `each`, with its limits.

Use `chunk_by_id` when the function changes or deletes what the query reads: `chunk` counts its way along the sort, so rows that leave make it skip others. `chunk` needs an `order_by`; `chunk_by_id` sorts by `id` (pass `true` last for newest first) and takes no joins or groups. The function's failures come out of the call.

**Row locks.** `lock_for_update` and `shared_lock` hold the rows a query reads until the transaction ends, and `skip_locked` leaves out rows someone else holds. Use them inside `sql.tx_write` or `sql.tx`; outside a transaction they hold nothing. SQLite has no row locks and leaves them out, where `sql.tx_write` already runs one transaction at a time. A lock in a subquery or union fails rather than being dropped. Generated `update`, `change`, `delete`, `restore` and `prune` lock their row first; in code of your own, `marrow.lock_row("posts", id)` does.

A scope is a function that narrows a query:

```blood
pub fn Post.by(move q: marrow.Select, user: i64) -> marrow.Select { q.where_eq("user_id", user) }
pub fn Post.titled(move q: marrow.Select) -> marrow.Select { q.filter(sql.ne(models.Post.c().title, "")) }

marrow.query("posts").scope(models.Post.titled).scope({ move q => models.Post.by(q, id) }).count()?
```

**Global scopes** are conditions every query of a model has. A generated model starts all its reads at `models.Post.query()` (the pages, lists, counts, relationships, drop-downs and pivot lists), which applies its `global` method:

```blood
pub fn Post.global(move q: marrow.Select) -> marrow.Select {
    q.global_scope("published", sql"posts.published = 1")
}
```

`without_global_scope("published")` and `without_global_scopes()` leave them out. Name the table in a condition, as pivot lists join another. `update(record)` and `record.change(edit)` save a record whatever the global scopes say; `find`, `delete`, `restore` and `force_delete` keep to them. A `:unique` check looks at every row. There is no automatic scope on `marrow.query("posts")` or SQL of your own: Blood has no reflection to find a table's model by.

Names are checked and quoted and values are bound, so neither can inject SQL; a misspelt column is still found only when the query runs. There are no `where_<column>` methods made up from names, and `update` sets values, not expressions (write `sql"..."` or use `sql.Update`).

Joins and groups:

```blood
marrow.query("posts").join("users", "users.id", "posts.user_id").where_eq("users.role", "admin").all<models.Post>()?

marrow.query("posts").select(["user_id"]).select_count("total").select_sum("views", "views")
    .group_by(["user_id"]).having(sql"COUNT(*) > $least").all<Totals>()?
```

`left_join`, `right_join`, `cross_join`, the `_on` forms, `select_as` and `select_min`, `_max` and `_avg` are there too. Unlike Laravel, a join without a `select` returns only the query's own table. Read counts as `i64` and sums as `marrow.Decimal`. SQLite adds decimals in binary floating point: `sum` rounds to the column's places, `select_sum` does not (0.10 and 0.20 read `0.30000000000000004`). `count()` of a grouped query counts the groups. `right_join` has to be the first join (Blood's SQLite has none, so it runs as a left join from the other side). `cursor_page` and `cursor_page_by` take no joins or groups.

## Migrations and failed jobs

- `marrow migrate:rollback` undoes the highest-numbered migration and **deletes what it holds**. It can reverse creating a table or index, adding a column, a named constraint (`foreign`, `check`) and renaming; a migration that drops or changes anything else is left for you.
- In production, which is `APP_ENV=production` or no `APP_ENV` at all, `migrate:rollback`, `db:seed` and `queue:flush` ask before they run, and are refused where there is no terminal to ask at; `--force` skips the question. `migrate:fresh`, `migrate:reset` and `migrate:refresh` need `--force` everywhere. Guard your own destructive commands with `marrow.confirm_to_proceed(std.os.args())`. Unlike Laravel, `migrate` never asks. Apps made earlier get the rollback and flush guards on upgrading, and copy the `db:seed` branch from `starter/main.blood`.
- **Upgrading:** an unset `APP_ENV` used to count as local development. Add `APP_ENV=local` to `.env` on your own machine, and name other environments that are not production, such as staging or CI. Without it the `APP_DEBUG` page and mail previews stay off too.
- `migrate:rollback --step=3` undoes the last three, `migrate:reset --force` all of them, and `migrate:refresh [--step=N] --force` undoes and runs them again. All of them **delete data**. Unless every migration in range can be reversed, nothing changes and the command fails. Apps made earlier copy this branch from `starter/main.blood`.
- `marrow migrate:fresh --force` **drops every table and view, with all their data**, and runs every migration again. Without `--force` it refuses and exits with a failure. Apps made earlier copy that branch, and `Unconfirmed`, from `starter/main.blood`.
- `marrow make:migration <name> [column...]` adds a numbered file to `database/migrations/` and lists it. `create_tags name:string:unique` makes a table; `add_slug_to_posts slug:string:nullable:unique` adds columns, each of which must be nullable or have a default. Without columns, any other name gives a blank file whose line in `database/migrations.blood` is commented out until you have written it. It does not change your models: add the fields yourself.
- `queue:failed` lists jobs that used up their tries. `queue:retry` queues all of them again, `queue:retry 4 9` those two. `queue:forget 4` deletes one for good and `queue:flush` all of them; `queue:flush --hours=48` only those that failed at least 48 hours ago, and `queue:prune-failed` (for cron) those older than a day, or `--hours=N`. A job on its last try that a worker still has is left out of all of these. Going by age needs `all.append_move(marrow.failed_time_migrations(n))` (one version); jobs that failed before it count as old. Apps made earlier copy the failed-jobs branch of `starter/main.blood`.

### Dispatching a job

Call `marrow.dispatch("report", payload, delay)?` from a handler, after the write it follows, and add `std.sys.Clock` to that handler's `needs`. To queue it only if the write commits, dispatch inside [`marrow.transaction`](#deadlock-retries-nesting-and-work-after-the-commit). A generated model hook such as `created` cannot dispatch as it stands: `dispatch` needs the clock, so the hook's `needs` would have to be added to `create` and every generated signature that calls it.

### The worker

`queue:work` runs jobs until it is told to stop; `queue:drain` stops once nothing is ready. SIGINT (Ctrl+C) and SIGTERM let the jobs in hand finish first; `kill -9` does not. Both take `--stop-when-empty`, `--sleep=3` (seconds between looks, 1 unless given), `--max-jobs=500` and `--max-time=3600`; a worker under a supervisor that restarts it can use the last two to start afresh now and then. Apps made earlier copy `work` and `run_job` from `starter/main.blood` (see [concurrency](#running-jobs-side-by-side)). Under systemd set `KillMode=mixed`, or a stop also reaches the process of a job with a timeout: new apps ignore it there, apps made earlier copy the `queue:run` branch.

#### Running jobs side by side

`queue:work --concurrency=4` (1 to 64, 1 unless given) runs up to four jobs at once, each on a thread of the worker with its own copy of the settings. `--max-jobs` counts them together, and `--stop-when-empty` waits for the jobs in hand, which may queue more. A stop or `queue:restart` lets every job in hand finish. A panic ends the whole worker, the other jobs with it, and they are taken again once their reservations lapse. A job with a timeout still runs in a process of its own. Your handlers share the database pool. SQLite has one writer, so writes take turns: a queue command waits up to 60 seconds for it, not 5. On PostgreSQL the pool allows two connections for each job, from ten to 90, so the server's `max_connections` has to have room. A lane that finds the database busy waits and goes on.

`queue:work --connection=mail` (or `queue:work mail`) takes its jobs from [another database](#several-databases), named by `DB_MAIL_PATH`, or `DB_MAIL_CONNECTION=pgsql` with `DB_MAIL_URL`. Handlers still run on the app's own database; the reservation, retries, chains, batches, failed jobs and what `release_job`, `delete_job` and `fail_job_now` ask go to the connection, and a `dispatch` from a handler goes to the default queue. Migrate that database first: `DB_PATH=mail.db ./app migrate`. The worker reads `queue:restart` from the default database. The other `queue:` commands work on the default one; to look after a SQLite connection's, run them with `DB_PATH=mail.db`.

**After a deploy**, `queue:restart` tells every worker on the database to stop once its job is done, so that the supervisor starts it on the new code. It does not start anything itself. A worker started after the command is not affected.

**A long queue.** `all.append_move(marrow.job_index_migrations(34))`, after the queue and queue name migrations, adds indexes so that taking a job does not read the whole `jobs` table. New apps have it; without it everything works, more slowly as the table grows.

**Another connection's queue.** `queue:failed`, `retry`, `forget`, `flush`, `prune-failed`, `prune-batches`, `retry-batch`, `clear`, `pause` and `continue` take `--connection=mail`; `queue:clear mail` and `queue:pause mail:default` work too. `queue:restart` already reaches every worker.

**Pause, clear, retry a batch.**

- `queue:pause mail` stops every worker on the database from taking jobs of that queue, and `queue:pause --all` any job, the server's `background` queue included, until `queue:continue mail` or `queue:continue --all`. Jobs are still queued, and one in hand is finished. The two kinds are separate: `--all` leaves a queue paused by name paused. A `--stop-when-empty` worker whose queues are all paused stops. In code: `marrow.pause_queue`, `continue_queue`, `pause_all_queues`, `continue_all_queues`, `paused_queues`.
- `queue:clear [--queue=mail]` (the `default` queue unless named; asks in production, `--force` skips) **deletes** the jobs waiting there: ready, delayed and to be tried again. Failed jobs stay, and so do jobs a worker has in hand (unlike Laravel), which may then be tried again. A deleted unique job gives up its claim; its chain is dropped, and its batch is left unfinished (`queue:prune-batches --unfinished=N`).
- `queue:retry-batch 3 4` queues the failed jobs of those batches again. As in Laravel Rust, a cancelled batch is refused, and without `allow_failures` the first failure cancels one (`queue:retry <id>` still works on its jobs).
- None takes a connection: they act on the database in use. For a held connection call the functions inside `provide { marrow.On("mail") } { .. }`. Apps made earlier copy these commands' branch from `starter/main.blood`.

**Rate limits and sign-in under load.** `all.append_move(marrow.limit_index_migrations(35))`, after `limit_migrations`, adds indexes to `rate_hits` and `login_attempts`, so counting a use does not read the whole table. New apps have it; without it the limits are the same, only slower as the tables grow. `all.append_move(marrow.limit_cleanup_migrations(37))` does the same for the removal of expired rows that throttles and sign-in limits do on each request; on SQLite the sign-in limits' removal still reads the whole table.

**Named queues.** `marrow.dispatch_with(name, payload, marrow.JobOptions { queue: "high" })` puts a job on the queue `high`; `dispatch_unique(name, payload, id, 0, 0, "high")`, `dispatch_chain(jobs, "high")` and `BatchOptions { queue: "high" }` do the same, and a chain's later jobs and a batch's callbacks stay there. `queue:work --queue=high,default` takes everything ready on `high` before anything on `default`. Without `--queue` a worker works only `default`, where `dispatch` and queued mail and notifications go, so name every queue you use in some worker. Apps made earlier add `all.append_move(marrow.queue_name_migrations(n))` and `all.append_move(marrow.job_timeout_migrations(n + 1))` to their migrations before they use this worker.

**Timeouts.** `marrow.JobOptions { timeout: 60 }` limits one job, and `queue:work --timeout=60` every job without a limit of its own; there is none unless you say so. A job with a limit runs in a process of its own (`queue:run <id>`, started by the worker), which is killed when the time is up: the try counts as failed and is made again if tries are left, and the worker carries on. Starting that process costs a few milliseconds and a database connection, and what the job's handler holds in memory is not shared with the worker. Blood cannot stop a task that is running, only one that is waiting, so a limit cannot hold inside the worker's own process. Apps made earlier copy the `queue:run` branch, `work` and `run_job` from `starter/main.blood`. A limit does not undo what the job had already done outside a transaction.

### Retries, unique jobs, chains, batches and locks

Needs `marrow.queue_migrations(n)` (two versions); apps made earlier must add it before the worker runs.

- `marrow.dispatch_with(name, payload, marrow.JobOptions { tries: 5, backoff: [10, 60] })`: the last wait repeats.
- `marrow.dispatch_unique(name, payload, id, unique_for)` queues nothing (and answers `false`) while the same job is waiting or running. `queue:retry` takes the claim back (until the job ends), and leaves the job failed while another dispatch holds it.
- `marrow.dispatch_chain([marrow.QueuedJob { name, payload }, ...])` runs jobs one after another.
- `marrow.dispatch_batch(jobs, marrow.BatchOptions { then_job: "report" })` counts jobs together; `find_batch`, `cancel_batch`. A cancelled batch's jobs still run unless they check. An empty batch is finished at once: `then_job` and `finally_job` are queued.
- A job dispatched inside a transaction is queued only if it commits.
- A worker has a job for 5 minutes, renewed every 15 seconds while it runs (`marrow.keep_reserved(job, { => .. })` in `run_job`), so a long job is not run a second time. Apps made earlier copy `run_job`, `record_background` and their `std.tasks.Tasks` needs from `starter/main.blood`; without it, and in `work_connection`, a job with no timeout that passes 5 minutes is run again. A job whose worker dies is taken again after 5 minutes; if that was its last try, the next worker to look fails it, which frees its unique claim and counts it against its batch.
- `marrow.lock(name, seconds)` returns an owner token or `.None`; `release_lock(name, owner)`, `force_release_lock(name)`.

Needs Blood 0.0.30 (`blood toolchain install 0.0.30`). Each app names it in `workspace.blood` (`toolchain: "0.0.30"`), and `blood` switches to it by itself, so the default toolchain and `BLOOD_TOOLCHAIN` need not be set.

See [DEPLOY.md](DEPLOY.md) to put an app online.

### Typed, encrypted, debounced, immediate and background jobs

- **Typed data.** `marrow.dispatch_data("report", Report { user: 7 })` queues a `@derive(std.Json)` value; in the handler, `marrow.with_data(job, { report: Report => build(report) })`. `marrow.queued_data` makes one for a chain or batch.
- **Encrypted payloads.** `marrow.dispatch_encrypted(marrow.queue_encrypter(), "charge", text)` stores the payload under AES-256-GCM with `APP_KEY` (and fails, queuing nothing, without a key of 32 bytes); `seal_payload` does the same for chains and batches. The handler reads it with `marrow.job_payload(job, marrow.queue_encrypter())`, which also reads keys in `APP_PREVIOUS_KEYS` and takes a payload queued unencrypted as it is.
- **Debounced.** `marrow.dispatch_debounced("index", id, id, marrow.JobOptions { delay: 30 }, 300)` replaces a waiting job of the same name and id, so only the last of a burst runs; the last argument bounds how long a burst can put it off. Needs `queue_migrations`.
- **At once.** `marrow.dispatch_sync("report", "7", { job => jobs.handle(job) })` runs the handler in the caller and records nothing.
- **Batches.** `marrow.add_to_batch(id, jobs)` adds to a batch that has not ended or been cancelled; `batch.progress()`, `processed()`, `is_finished()`, `is_cancelled()`.
- **Background (after the response).** Dispatch with `marrow.JobOptions { queue: marrow.BACKGROUND_QUEUE }` and `serve` works that queue on a thread of its own (new apps have this), mail and notifications included. Earlier apps copy `work_with`, `work_background`, `record_background` and the thread around `marrow.serve` in `serve_app` from `starter/main.blood`.

The jobs stay in the table until they run. A thread cannot share `std.sys.Env`, so a handler run here reads a copy of the settings taken when the server started; a job's `timeout` is not enforced. A job whose worker died is looked for every 5 seconds here, not at each of the four looks a second (`queue:work` still looks before every job), so it is failed or taken again up to a few seconds after its reservation ends. `marrow.deliver_background_job` sends a mail or notification job there, with the job's tries and backoff; a slow mail server holds up the jobs behind it, not requests. `marrow.refuse_background` fails an encrypted job on that queue at once, saying why, instead of letting it use up its tries.

**Sync.** `marrow.dispatch_or_run("report", "7", { job => jobs.handle(job) })?` queues the job, or, with `QUEUE_CONNECTION=sync`, runs it at once: no delay, one try, `marrow.SyncJobFailed` if it fails or calls `fail_job_now`, and nothing recorded. As in Laravel Rust, a job released, deleted or stopped by middleware is a successful dispatch and is not run again. Each sync run has its own negative `job.id` (0 without the `cache` table). Inside a transaction a sync one fails instead of running for writes not yet committed; call it from the `run` of `marrow.transaction` (`work.after_commit`). A plain `dispatch`, mail and notifications are still queued: Blood cannot keep the handler in a value for them to call.

There is no SQS driver, and [Redis](#redis-and-valkey) has a queue of its own. A **queue connection** is another database that holds jobs, such as a second SQLite file: hold it as [below](#several-databases) under a name, migrate it with the queue's migrations (and `service_migrations`, for locks and the cache), and dispatch with `marrow.dispatch_on("mail", name, payload)`, or put any dispatch inside `provide { marrow.On("mail") } { .. }`. A dispatch there is not part of a transaction of the default database. `queue:work --connection=mail` works it ([above](#running-jobs-side-by-side)); `marrow.work_connection("mail", { job => jobs.handle(job) })?`, from a command of your own, runs what is ready and returns. It applies no per-job timeout, and a handler that calls `release_job` or `fail_job_now` must do so inside `provide { marrow.On("mail") }`.

### Job control: release, middleware, limits, events, pruning

Needs `marrow.job_control_migrations(n)` (two versions, after `queue_name_migrations` and `job_timeout_migrations`) for `retry_for`, `max_exceptions` and batch ages; the rest works without it.

- From inside a handler: `marrow.release_job(job, 30)` puts the job back for later, `marrow.delete_job(job)` removes it (its chain goes on, its batch counts it done), `marrow.fail_job_now(job, reason)` fails it for good. Each is written down and applied when the run is recorded, so the job is never given out while it still runs; the last one counts, and a failing run drops a release or delete. A release uses up one try: released on its last, the job fails.
- Middleware is a list around the handler: `return marrow.through(job, [marrow.rate_limited("api", 60, 60), marrow.without_overlapping("report")], || build(job.payload))?`. A job over the limit is released until there is room (needs `limit_migrations`). One that finds another running under the same key is released for 10 seconds, or deleted: `without_overlapping(key, release_after, expire_after, delete)`. The claim lapses after `expire_after` seconds (3600), so a job that runs longer can be overlapped; a worker that is killed keeps it until then. `handle` then lists `sql.Db` and `std.sys.Clock` in its `needs`, and `fails { sql.Error }`, or catches it.
- `JobOptions { retry_for: 3600 }` tries for an hour from dispatch in place of `tries`; `max_exceptions: 3` fails the job on its third failed run, releases not counted, runs lost with their worker counted. `queue:retry` starts both afresh.
- `jobs.processed(event)` in `jobs/handle.blood` is called after each run with the outcome (`.Succeeded`, `.Released`, `.Deleted`, `.Retrying`, `.Failed`), attempt and error. A job failed without running (lost, expired, killed for its timeout) calls nothing; `queue:failed` lists it. Apps made earlier use `marrow.settle_job` as `run_job` in `starter/main.blood` does.
- `marrow.throttles_exceptions("api", 5, 600)` releases jobs without running them once 5 runs have failed in 10 minutes (needs `limit_migrations`; releases count toward tries, so use `retry_for`). `marrow.skip_when(condition)` and `marrow.skip_if_batch_cancelled()` remove the job; a batch with skipped jobs queues no `then_job`. Your own middleware is a function that calls, or does not call, what you pass it as `run`.
- `jobs.processing(job)` before each run, and `marrow.unrun_failures()` for runs that failed without answering (worker lost, `retry_for` passed, killed for its timeout), are wired in `main.blood` of new apps; earlier apps need these lines there: `jobs.processing(job)` before `let outcome` in `run_job`, and in `work`, `let next = marrow.reserve_from(..)?`, then `for event in marrow.unrun_failures()? { jobs.processed(event) }`, then `if next is .Some(job)`.
- `queue:prune-batches` (for cron) deletes batches that ended over 24 hours ago (`--hours=N`); `--unfinished=N` and `--cancelled=N` also those made that long ago.

## Schema builder

```blood
marrow.create_table("notes").id().string("title").date("due").nullable().boolean("done").timestamps().build()
marrow.alter_table("notes").string("state").default_text("open").rename_column("title", "heading").index("due").build()
```

- Columns: `id`, `string`, `text`, `long_text`, `char(name, n)`, `integer`, `big_integer`, `float`, `binary`, `boolean` (`false` unless told otherwise), `date`, `time`, `year`, `timestamp`, `ulid`, `ip_address`, `references`, `timestamps` for `created_at` and `updated_at`, and `soft_deletes` for a nullable `deleted_at`.
- Change the column just added with `nullable`, `default_text`, `default_int`, `default_bool` or `default_now`. A nullable reference is emptied, not deleted, when its parent goes.
- Table: `unique`, `index`, `drop_index`, `rename_column`, `drop_column`, `rename`. Indexes are named `<table>_<columns>_index` or `_unique`. Drop a column's index before the column.
- On an existing table an added column must be `nullable` or have a default (SQLite refuses `default_now` there), and `timestamps` adds two nullable columns.
- Do not edit a migration once it has run. `marrow.nullable(name, kind)` is gone: use `.string(name).nullable()`.

### Column types and changes

Besides `string`, `text`, `integer`, `boolean`, `date` and `timestamp` there are `decimal(name, total, places)`, `json`, `jsonb`, `uuid` and `enumeration(name, ["draft", "live"])`. Read a decimal into `marrow.Decimal` (its `text` holds the digits; Blood has no decimal number to compute with) and the others into `str`. In a schema-builder migration SQLite holds a decimal as a number that is exact to about 15 digits; `make:resource` columns are exact (see [Generated resources](#generated-resources)).

`change()` replaces a column's definition: `marrow.alter_table("notes").integer("rank").nullable().change()`. It needs `nullable` or a default, and a check on the column goes unless given again. The column keeps its place, indexes, unique constraint and foreign key. SQLite keeps a value the new type cannot hold, PostgreSQL refuses, but rounds a number to the new type's decimal places. It cannot be rolled back.

### Constraints and inspection

```blood
marrow.alter_table("posts").foreign("user_id", "users").cascade_on_delete().check("posts_rank_positive", "rank >= 0").unique("slug").build()
marrow.alter_table("posts").drop_foreign("user_id").drop_check("posts_rank_positive").drop_unique("slug").build()
```

- A key that is not a numbered `id`: `references_uuid(column, table)` and `references_text(column, table, "code")` make a column of that type that cascades, and `foreign(column, table, "code")` points a column you have at it.
- Also `primary(columns)`, `drop_primary`, `index`, `drop_index(name)`. After `references` or `foreign`: `cascade_on_delete`, `restrict_on_delete`, `null_on_delete`, `no_action_on_delete`, and the `_on_update` four.
- These, and `change`, need `marrow.migrate` (also in your tests); `sql.migrate` refuses them. On SQLite the table is made again from its definition, keeping rows, ids, indexes, triggers and views, in one transaction; a row that breaks a new constraint fails the migration and changes nothing. Foreign keys are off during such a migration and checked at its end, so a `DELETE` in it does not cascade and fails it instead.
- `drop_column` refuses while an index or unique constraint covers the column: drop that first.
- To read the schema: `marrow.tables()`, `has_table`, `has_column`, `columns`, `indexes`, `has_index` and `foreign_keys`.

### Column modifiers

- `collation("nocase")` (SQLite) or `collation("C")` (PostgreSQL). The names differ, so such a migration runs on one of them.
- `comment("..")` and `table_comment("..")` are kept by PostgreSQL; SQLite has no comments.
- `stored_as("price * amount")` and `virtual_as(..)` make generated columns. SQLite can add only a virtual one to a table that exists, PostgreSQL has virtual ones from version 18, and `change()` refuses to turn a column into one.
- `unsigned`, `after` and `first` change nothing, as on Laravel's SQLite and PostgreSQL.

### Schema dumps

`marrow.schema_command` handles `schema:dump [--path=FILE]` and `schema:load [--path=FILE] [--force]`. The dump is `database/schema/sqlite-schema.sql` or `pgsql-schema.sql`: the schema and which migrations made it, no rows. Put `marrow.migrate_from_schema(database.migrations())` in place of `marrow.migrate` and a database that no migration has run on is made from the dump first, then migrated on; `fresh_from_schema` does the same after `fresh`. PostgreSQL needs `pg_dump` and `psql` installed, and its dump loads only into a schema of the same name. A load is all or nothing, and is refused over a database that has tables but no migration record, so it never drops or overwrites anything.

**Squashing.** Once every database has run them, dump, and remove the old lines from `database.migrations()`; commit and deploy the file. Keep any migration that fills a table with rows, and number new ones above the highest in the dump (`make:migration` counts from your list, so check).

### Several databases

`DB_REPORTS_PATH=reports.db`, or `DB_LEGACY_CONNECTION=pgsql` with `DB_LEGACY_URL`, names a second database; `marrow.named_connection("reports")?` reads those and never falls back to the default. Use it with a `provide` block, and call a function inside: a closure keeps the database of the place it was written in.

```blood
let reports = marrow.named_connection("reports")?
provide { sql.sqlite.Open(reports.target, .{}) } { monthly_report()? }
```

Each block opens the database, so for a busy PostgreSQL one hold a pool in your app layer. Transactions do not span databases, `db:` commands work on the default one, and the page cache does not see writes to the others.

That opens the database each time. To open it once and use it beside the default one, hold it where the program starts and pick it by name with `marrow.On`:

```blood
let reports = marrow.named_connection("reports")?
provide { sql.sqlite.Open(reports.target, .{}), marrow.Connections.None } {
    provide { marrow.Connections.Hold("reports") } {
        provide { sql.sqlite.Open("app.db", .{}) } { serve()? }
    }
}

// Anywhere below, with `marrow.Connections` in `needs`:
provide { marrow.On("reports") } { let total = monthly_total()? }
```

For PostgreSQL, hold `sql.pg.Pooled(pool), marrow.Postgres`. A second name is held by providing its database and `Connections.Hold` again inside the first. A name that is not held fails with `sql.Error.Usage`, and each connection has its own transactions. Code that needs `marrow.Connections` passes it up to `app.blood` and `main.blood` like any service, so tests of those provide `marrow.Connections.None`.

## Workflows

A workflow is a function that is run from its top each time the run moves on. Finished steps return their recorded result instead of running again, so it must take the same steps in the same order. Where it has to stop, a call answers `.None` or `false` and the function returns.

```blood
pub fn order(mut flow: marrow.Flow) -> str needs { sql.Db, std.sys.Clock } {
    let .Some(receipt) = flow.step("charge", { => charge(flow.input) }) else { return "" }
    if !flow.sleep("cooling off", 3600) { return "" }
    let .Some(answer) = flow.wait_for("approval", 86400) else { return "" }
    let .Some(_) = flow.transaction("ship", { tx => provide { sql.InTx(tx.id()) } { ship(flow.input) } }) else { return "" }
    receipt
}
```

- Opt in: add `all.append_move(marrow.workflow_run_migrations(n))` (it takes two versions, `n` and `n + 1`; also `workflow_migrations` and `queue_migrations`; a new app has those two, so `n` is 38: 36 is left for the broadcast table and 37 is taken. An app that already ran them at 36 keeps that and gives `limit_cleanup_migrations` another free number, such as 40) and, in `jobs/handle.blood`, `if job.name == marrow.WORKFLOW_JOB { return marrow.run_workflow(job, { flow => if flow.name == "order" { workflows.order(mut flow) } else { flow.unknown() } }) }`, adding `sql.Db` and `std.sys.Clock` to `handle`'s `needs`. A queue worker moves runs along.
- `marrow.start_workflow("order", input, marrow.WorkflowOptions { tries: 3, lease: 300 })` returns the run's id. `find_workflow`, `list_workflows`, `cancel_workflow`, `signal_workflow(id, "approval", payload)`, `retry_workflow`, `recover_workflows` and `prune_workflows` manage runs. Once those migrations are added, new apps have the commands `workflow:list [status]`, `show`, `cancel`, `retry`, `signal <id> <name> [payload]`, `recover` and `prune [hours]`; an app made earlier calls `marrow.workflow_command(std.os.args())` for them from `main.blood`.
- A step returns `.Ok(result)` or `.Err(reason)`. `.Err` is tried again after 10 seconds, then 20 and so on; after `tries` the run is `failed`, and `retry_workflow` carries on from that step.
- What runs more than once: the code between steps runs on every pass, so keep effects inside steps. A `step` runs at least once: if its worker stops after it acted and before it was recorded, or it takes longer than `lease` seconds and another worker takes over, it runs again, so give outside services a key such as `"${flow.id}:charge"`. A `transaction` step's database writes are committed with its record, so they happen exactly once.
- A signal sent before the run waits for it is kept; one that arrives after a wait timed out goes to the next wait of that name. A cancelled run finishes the step in hand without recording it.
- In tests, see [workflow helpers](#database-time-and-fakes).
- State is in the database and survives restarts. A lost worker's run is taken up again after its lease (and not before its job's 5 minutes are up). A run that fails for good is reported to `errors.Reporter` and reaches `jobs.processed` as `.Failed`; it is listed by `workflow:list failed`, not `queue:failed`. A database error gives the run back with its reason, to be tried again after 1, 10, then 60 seconds, and fails it the tenth time; a step result that cannot be stored counts as a failed try of the step. Schedule `recover_workflows` to queue runs again whose job was deleted, as by `queue:flush`.

For steps inside a job of your own, `marrow.step_result` and `marrow.finish_step` let a retried job skip the finished ones. They need `marrow.workflow_migrations(n)`.

## Components

A component is a function that returns `html.Html`, and what Blade calls a slot is an argument of that type. A new app has these in `resources/views/components/`, yours to edit; their styles are at the end of `public/app.css`, over the layout's colors, so they follow light and dark.

| Call | Makes |
|---|---|
| `components.button("Save")`, `button_link("New post", url)` | a button or a link like one; a last argument `"secondary"` or `"danger"`, then `html.Attrs` for `name`, `value`, `data-*` or `aria-*` |
| `components.input("title", "Title", value, errors)` | a label, its control and the error; also `textarea`, `checkbox`, `select`, and `field` around a control of your own. Their last argument is `html.Attrs`, for `required`, `maxlength` and the rest |
| `components.card(body, "Title", footer)` | a box; title and footer are optional |
| `components.table(["Name", ""], rows)` | a table of your `<tr>`s, or "Nothing here yet." |
| `components.alert(html"Saved.", "success")` | a message; `"error"` is announced at once |
| `components.dialog("help", "Help", "Keyboard", body)` | a button that opens `body` over the page, with no JavaScript |

```blood
let body = html"""
    <p>$count unread</p>
    """
let more = components.button_link("Open inbox", "/inbox")
html"""
    <h1>Home</h1>${components.card(body, "Messages", more)}
    """
```

A snippet of one line is `html"..."`, with its quotes escaped: `html"<p>$name</p>"`, `html"<button type=\"button\" data-msg=\"1\">Add</button>"`. The text of `html""" """` must start on the line after the opening quotes, so `html"""<p>..</p>"""` does not parse.

`marrow make:component price_tag` adds one of your own:

```blood
namespace components

pub fn price_tag(label: str, amount: str, note: html.Html = html.Html.empty()) -> html.Html {
    html"""
        <p class="price">$label: <strong>$amount</strong> $note</p>
        """
}
```

What to know when writing one:

- **Content** goes where you write `$body`: a `str` is escaped, `html.Html` is put in as markup, and a `Vec<html.Html>` is put in one after another. Arguments go by position; one with a default may be left out.
- **An attribute that is only sometimes there** is `html.flag("required", needed)` or `html.attr_if("class", "late", late)`, written inside the tag: `<input name="$name"${html.flag("required", needed)}>`.
- **`<select>`, `<optgroup>`, `<template>`, `<svg>` and `<math>`:** `html"..."` silently leaves out any `html.Html` you put inside them. Write `${marrow.select_box(name, options)}` (and `marrow.option_group`) instead, or `components.select`.

`marrow make:resource` builds its pages from these, and adds them to an app that has no `resources/views/components/`. `marrow install:components` adds the files and styles an app lacks, and never writes over a file.

## Account page and styles

- `/account` changes name, email and password.
- `public/app.css` is loaded by every page.
- The built-in styles cover forms, buttons, tables and the page links of a list (`<nav class="pages">`), fit a phone and follow the visitor's light or dark setting, with nothing loaded from elsewhere. `public/app.css` comes after them and overrides any of them; with light colours of your own, add `:root { color-scheme: light; }` there.
- The account menu links to **API tokens** only in an app that takes them: one with a route behind `"token"`, `"stateful"` or `"scope:..."`, or with `token_scopes`. `marrow.SessionConfig { api_tokens: false, .. }` leaves the link out anyway; `/tokens` itself stays.

**Apps made earlier** get the `no-store` default and lazy session cookies by copying in the new `vendor/marrow/`. Asset caching, public pages and islands need these edits, as in `starter/`: in `app.blood` pass served files through `marrow.asset_response`, pages through `marrow.stamped` and `marrow.hinted`, and add `App.Pages`, the page cache and the public branch; add `fixed_pages`, `data_pages`, `shared_parts`, `personal_parts` and `page_paths` to `routes/web.blood`. In `main.blood` replace `sql.migrate` with `marrow.migrate`, without which a migration that renames or drops a column fails once a page has been cached.

**Apps with a page cache from before** (breaking): follow [UPGRADE.md, "Public pages and the page cache"](UPGRADE.md#public-pages-and-the-page-cache). It changes your own files; do not copy `routes/web.blood` from `starter/`, which would replace your routes.

## Generated resources

```bash
marrow make:resource event title:string venue:references:nullable done:boolean due:date starts:timestamp seats:integer:nullable:default=10 timestamps
```

- A column is `name:type` (`string`, `text`, `integer`, `decimal`, `money`, `float`, `boolean`, `date`, `timestamp`, `enum`, `json`, `file`, `image`) or `other:references`, followed by `:nullable`, `:unique`, `:hidden` and, last, `:default=value`. `timestamps` adds `created_at` and `updated_at`.
- `price:money` is an amount kept as integer cents: the model holds `i64` (1250), while forms, record pages and the API take and give `"12.50"`. Format it with `marrow.money(cents)` and read text with `marrow.money_value(text)`. There is no currency symbol.
- Generated forms and pages label a column in words (`price_cents` is "Price cents", a reference `category_id` is "Category"), and so do error messages ("Price cents must be .."); the keys in errors and the API stay the column names. A record page names the record it points at, to a viewer who may see it.
- `price:decimal:10,2` is Laravel Rust's `decimal(total, places)`; without a size it is `8,2`, and `total` is at most 65. `status:enum:draft,live` lists the values (letters, digits, `-`, `_`). The size and the values come before any flag. `meta:json` holds any JSON; see [Decimal, float, enum and JSON columns](#decimal-float-enum-and-json-columns). `tags:array` is `marrow.Json<Vec<str>>` (Laravel's `array` cast): a form sends it as JSON text, the API as a list. `token:encrypted` is `marrow.Encrypted`, sealed by the generated handlers under the context `"<table>.<column>"`, never shown, searched or sent by the API, and kept when a change leaves it blank. A factory has no key, so a required one reveals `.None` there.
- `name:uuid` or `name:ulid` adds a unique key the model fills when a record is saved; see [UUID and ULID keys](#uuid-and-ulid-keys).
- Forms use number, checkbox, date and date-and-time inputs, and each value is validated. Nullable columns are `Option` fields in the model, and may be left blank. A default fills the new-record form and the database column.
- `api` also adds a JSON API at `/api/<names>`: `GET` and `POST` on the list, `GET`, `PUT` and `DELETE` on one record, behind the `token` middleware, with the same validation and policies as the pages, and a test of it. `PUT` replaces the whole record. The API has no `deleted_at` or timestamp fields. Apps made earlier need a `// marrow:api` line in `routes/api.blood`, above its final 404.
- Times are UTC, stored as `YYYY-MM-DD HH:MM:SS`; the form says so and does not convert from the visitor's time zone.
- With `timestamps`, `update` moves `updated_at` and leaves `created_at` alone, whatever the struct holds. (This changed: new models have no `revise`, and older ones keep theirs.)
- A boolean cannot be nullable or unique, and SQL keywords such as `order` or `on` cannot name columns, and neither can `html`, `marrow` or `components` in `make:resource`, whose views call those modules. A default may not contain quotes, backslashes, `$`, braces, `;`, `?` or `__`.

### Adding a column to a resource

The generated code is yours, so a new column is written in each place that names the others. For `pages:integer` on `book`:

1. The table: `marrow make:migration add_pages_to_books pages:integer:default=0` (rows already there need `:default=` or `:nullable`).
2. `models/book.blood`:
   - the field in `pub struct Book`;
   - `Book.added`: a `let pages_value = next.pages`, and the column in the `INSERT` list, `VALUES` and `RETURNING`;
   - `Book.replaced`: the same `let`, and `pages = $pages_value` in the `UPDATE`;
   - `Book.dirty` and `Book.patched`: one block each, or `change` never writes it;
   - `Book.validate`: its rules; `Book.from_form`: reading it;
   - `Book.fillable` and `Book.fill`, for partial changes;
   - `Book.fake`, for factories;
   - text to search by: the `instr(..)` conditions of `count`, `page` and, if private, `listed`.
3. `http/handlers/books.blood`: the name in `FIELDS`, and a `pages: old.text("pages", ..)` field in the `views.books.Values { .. }` of both calls of `views.books.form` (`create` and `edit`).
4. `resources/views/books.blood`: the heading in `index`, the cell in `rows`, the line in `show`, a field in `pub struct Values`, and an input in `form`.
5. `tests/books_tests.blood`: `&pages=1` in the form bodies, when it is required.
6. With `api`: the API's output and input structs in the handlers, and its test.

`blood check` names what still lacks the field where the struct is built, but not a column missing from SQL, a view or a form, so work down the list.

### Decimal, float, enum and JSON columns

```bash
marrow make:resource product price:decimal:10,2 ratio:float:nullable status:enum:draft,live:default=draft meta:json
```

| Column | SQLite | PostgreSQL | Model field | API |
|---|---|---|---|---|
| `decimal` | text | `NUMERIC(t, p)` | `marrow.Decimal` | a string, `"12.50"` |
| `float` | `REAL` | `DOUBLE PRECISION` | `f64` | a number |
| `enum` | text with a `CHECK` | the same | `str` | a string |
| `json` | text | `JSON` | `str` | the value itself, nested |

- **Decimals keep every digit** on both databases. A value is stored with exactly its places (`7` as `7.00`), so it reads and compares the same on both. Too many digits are refused by validation and, for `create`, `update` and `change`, by the model (`sql.Error.Decode`), so nothing is rounded. SQL of your own, `marrow.upsert` and bulk writes are not checked. In JSON send a decimal as a string or a number; both keep their digits. Blood has no decimal arithmetic: the value is its `text`, and the `decimal` package computes with it.
- **On SQLite a decimal is text to SQL**: `ORDER BY price` and `price > 10` compare characters, and `SUM` and `AVG` go through a float. Use `CAST(price AS REAL)` where an approximate answer will do, or PostgreSQL. This is the price of exactness: SQLite has no exact decimal type.
- An enum's values are listed by `Product.status_values()`, which validation and the drop-down use. The table's `CHECK` holds them too, so a new value needs a migration. It is a `str`, not a Blood enum, and cannot be `:unique`.
- JSON is kept as written. The form is a text area; over the API send the value itself (`"meta": {"a": [1.50]}`), not a string of it, and `null` or `""` for none. It takes no default and cannot be `:unique`.
- `make:migration` takes the same types. `make:pivot` takes all but `decimal`.
- An app made earlier needs the current `vendor/marrow/`, and is told so.

### File and image columns

```bash
marrow make:resource product title:string photo:image manual:file:nullable
```

A `file` takes what `errors.file` does (png, jpg, gif, webp, pdf or txt up to 5 MB), an `image` only the pictures among them, both checked by content. The form sends `multipart/form-data`; the request may carry 5 MB for each such column. The column keeps only the random name the server gave the file in `storage/uploads`, which is not under `public/`. Back up that folder with the database. They take `:nullable` and no other flag.

- A required one must be chosen on create. On update, a column with no file sent keeps the one it has. A nullable one cannot be emptied from the form.
- A file is served at `/products/{id}/files/photo` to whoever `can_view` lets see the record, asked on every request, and is never cached (`private, no-store`).
- A replaced file is removed once the row is saved, and a deleted record's files once the delete has committed. A soft delete keeps them until `force_delete` or `prune`. These model methods need `std.sys.Fs` and `std.sys.Stdio`.
- Inside a transaction of your own, as `sql.tx_write` around `Product.delete`, the files are kept: it may still roll back. Files also stay behind when the database deletes rows by cascade (a parent or an account is deleted), on bulk or SQL deletes, and when your own code changes the column.
- `uploads:prune` deletes what was left behind: files `store_upload` named, older than a day (`--hours=N`, at least 1), that no column of any table holds (on PostgreSQL also as bytes in a `bytea[]`, a domain or a composite). Where row security hides rows from the role, it deletes nothing. `--pretend` only lists them. Run it by hand or on a schedule; `marrow.prune_uploads()` is the same in code. It reads the database of this connection (on PostgreSQL, the current schema), so do not use it where another database, schema or app shares `storage/uploads`, or where a name is stored only encrypted, packed or outside the database. It refuses when the database names no stored upload at all, as a wrong `DATABASE_URL` would, unless you pass `--force`.
- Neither a form field, `fill` nor JSON can set the column. Your own code passes the name `marrow.store_field` returned to `from_form`; leaving it out empties the column.
- With `api`, create and update also take `multipart/form-data` (JSON cannot carry a file), and the JSON gives each file's address under `/api/`, fetched with a token.

### Hidden columns, fill, hooks and casts

`api_key:string:hidden` keeps a column out of everything the generated code sends: the list and record pages, the search, the labels in drop-downs, the API's JSON and the values put back into forms. The create form can set it; the edit form shows it blank and a blank box keeps the stored value, as does a `PUT` without it, so a nullable one cannot be emptied that way. A reference or boolean cannot be hidden. Your own pages, `Show` output and logs are not covered. Laravel's `$hidden` affects serialization only; this also covers the pages.

`record.fill(form)` sets the fields that were sent and that `Model.fillable()` names, and nothing else. The list is written in the model: it starts as the plain columns, without `id`, `user_id`, references, keys, timestamps and hidden columns. It checks and saves nothing, so follow it with your validation and `update`.

`retrieved` runs for each record read by `find`, `find_many`, the finders, the lists and `trashed`, not by `query()` or relationships. `create_quietly`, `update_quietly` and `delete_quietly` write with no hooks, Laravel's `without_events`; `deleting` cannot refuse a quiet delete. `restoring` and `restored` are in soft-deleting models, and the hooks together are the model's observer.

A field's type is its cast. Beside `bool`, `i64`, `str`, `Option` and `marrow.Decimal`:

- `marrow.Json<T>` keeps a `T` as JSON text: `tags: marrow.Json<Vec<str>>`, made as `marrow.Json { value: ["a"] }`.
- `marrow.Encrypted` is a sealed `TEXT` column: `marrow.encrypted(crypt, "users.secret:7", plain)?` to write and `user.secret.reveal(crypt, "users.secret:7")` to read, with `crypt` from `config.encrypter()` or `session.encrypter()`. It prints as `[encrypted]`, has no `std.Json`, and cannot be searched. Old keys still read.
- Your own type needs `impl sql.FromVal` and `impl sql.ToVal`. Accessors and mutators are methods on the model, and `saving` changes what is stored.

`make:resource` does not write these two types; add such a column with a migration and edit the model and its statements.

### Custom and composite keys

A table may have any key (`marrow.create_table("enrollments").integer("student_id").integer("course_id").primary(["student_id", "course_id"])`). `where_key` picks its row, for `first`, `update` and `delete`, and `marrow.upsert` writes it:

```blood
let key: Vec<(str, sql.Val)> = [("student_id", sql.int(1)), ("course_id", sql.int(2))]
let seat = marrow.query("enrollments").where_key(key).first<models.Enrollment>()?
```

An empty key or a null in it fails with `sql.Error.Usage` rather than matching every row. `marrow.uuid()` and `marrow.ulid()` make text keys for such a table. Generated resources take `primary=uuid` or `primary=ulid` (see [Text, UUID and ULID keys](#text-uuid-and-ulid-keys)).

To read something beside the columns, `select_raw(sql"..", "name")` takes an expression with bound values and `select_sub(query, "name")` a subquery; `select_as` renames a column.

### Text, UUID and ULID keys

The loads, counts, links and pages that take `i64` have forms for other keys, on SQLite and PostgreSQL. Say the type: `load_keys<str, models.Comment>`. A callback gives an owned key, so clone it.

```
let comments = marrow.has_many(models.Comment.query(), "post_id")
comments.load_keys<str, models.Comment>(ids, { c => c.post_id.clone() })?
comments.of_key<str>(post.id.clone())
models.Post.query().cursor_page_text<models.Post>(asked, 20, { p => p.id.clone() })?
```

Also `load_below_keys`, `load_linked` and `load_via` (two kinds of key), `load_with_pivot_linked`, `of_with_pivot_linked`, `Select.load_keys`, `count_keys`, `load_through_keys`, `chunk_by_key`, `cursor_window_text`, `sync_keys`, `sync_keys_with`, `toggle_keys`, `KeyTally`, `TextChoice` with `select_field_text`, `within_keys` and `next_number`. `Select.keyed_by("code")` names a key column other than `id`; put it in the model's `query()`, and `latest`, cursors and relationships use it. `cursor_page_by` needs that key to be numbered; `update_or_create` and `next_id` still need a numbered `id`.

**Generated resources** take `primary=uuid` (version 7) or `primary=ulid`: `marrow make:resource story title:string primary=uuid`. The `id` column is then text, made by the model when the record is saved, and both kinds sort by the time they were made. A later `story:references` or `make:pivot` sees the key in the model and uses text for that column, in routes, forms, the API, factories and tests; a pivot may link a text key to a numbered one, and its `sync` and `toggle` then return `marrow.KeyChanges`. Add `primary=` when the resource is made: an existing table is not converted. It cannot be combined with `route_key=`. The generated upload test is left out of a resource that points at a text key.

**A named key** is `primary=column:kind`, where the kind is `text`, `uuid` or `ulid`:

```
marrow make:resource plan title:string primary=code:text
marrow make:resource doc title:string primary=uid:uuid
```

The column is the table's primary key. Beside it the table has `id`, a column the database computes from it, and `record.id` reads the same value: routes, references (`plan_id`), pivots and relationships use `id`, so they work as with any text key. With `text` the key is yours: a required, unique field of the create form (letters, digits, `-` and `_`), which `primary=` adds itself. It never changes afterwards: a form or API request that sends another value is refused, and `update` and `change` keep the old one. With `uuid` or `ulid` the model makes it, as `primary=uuid` does. Lists order by the key, so a `text` key sorts them alphabetically rather than by age. A renamed integer key is not generated.

A model has one key, as in Laravel Rust, so composite model keys are not generated; a composite primary key belongs to a table (`where_key`, above) and to the join table `make:pivot` writes.

### Relationships

For a `reply` made with `post:references`:

- `reply.post()` is the parent, as an `Option`. A resource called `page`, `count`, `find` or the like would clash with a model method, so its accessor is `parent_page()` and so on.
- `post.replies()` lists the children, and the post's page shows them.
- `models.Reply.load_post(replies)` reads the parents of a whole list in one query, as a `Map` by id. `models.Post.count_replies(posts)` counts the children of each in one query. The generated index pages use both, so they ask the same number of queries however many rows they show.
- With `post:references:unique` it is one to one: `post.reply()` returns an `Option`, and the post's page shows that one or a link to make it.
- `Reply.find_or_fail(id)` ends the request with 404 when there is no record. It needs `marrow.Abort` in the `fails` row of each function on the way to `routes.dispatch`, which a new app already has.

**Eager loading** is one query per relationship, however many records there are. `load_by` reads a has-many of a whole list, and the query before it constrains and sorts; `take` applies to each parent on its own, also when sorted by a name the query gave, such as `order_by_desc("total")` after `select_count("total")`. A `group_by` is grouped within each parent (select the parent's column); a `having` without one is refused. To nest, give `marrow.loaded` of one load to the next:

```
let comments = marrow.query("comments").where_eq("rating", 5).order_by_desc("id").take(3).load_by<models.Comment>("story_id", ids, { c => c.story_id })?
let below: Vec<i64> = []
for comment in marrow.loaded(comments) { below.push(comment.id) }
let replies = marrow.query("replies").load_by<models.Reply>("comment_id", below, { r => r.comment_id })?
let of_one = comments.lookup(story.id) ?? []
```

**Has-many-through** reaches the records of a story's comments: `marrow.query("replies").through("comments", "comment_id").where_eq("comments.story_id", story.id)` for one, and `load_through<models.Reply>("comments", "comment_id", "story_id", ids, { r => r.comment_id })` for a whole list, in two queries. These are queries, not fields of the model: a Blood struct cannot gain a field per query and has no reflection to find a relationship by. They do not apply policies or, unless you filter, soft deletes; `marrow.has_many_through` below applies the middle query's.

**Relationship queries.** A relationship is a value built from the related model's `query()`, so its soft deletes and global scopes apply: `has_many`, `has_one`, `belongs_to`, `belongs_to_many(related, "story_tag", "story_id", "tag_id")`, `has_many_through` and `has_one_through(related, middle, far_key, near_key)`, each under `marrow.`.

```
let replies = marrow.has_many(models.Reply.query(), "comment_id")
models.Comment.query().has(replies).all<models.Comment>()?
models.Comment.query().where_has(replies, { move r => r.where_eq("body", "yes") }).count()?
models.Comment.query().has_count(replies, ">=", 3)
```

`doesnt_have` and `where_doesnt_have` are the opposites. `with_count`, `with_exists`, `with_sum`, `with_min`, `with_max` and `with_avg` add a column under the name you give: `with_count(replies, "replies_count")`, read into a struct of your own that has it. `replies.of(comment.id)` is one parent's query and `replies.load<models.Reply>(ids, { r => r.comment_id })` loads many parents' at once. `.latest_of_many()` and `.oldest_of_many()`, on a column if you give one, keep one row per parent. A relationship applies no policy. SQLite here lets a subquery of your own (`where_exists`, `sql"..."`) read the outer query only when it reads one table and is not nested deeper; the methods above stay within that.

**Declared relationships and nesting.** Models generated with a reference declare both sides, `models.Story.comments_relation()` and `models.Comment.story_relation()`, and `make:pivot` declares `post.tags_relation()`'s pair, `models.Post.tags_relation()` and `models.Tag.posts_relation()`. `models.Story.load_comments(stories, user)` loads them for a whole list, filtered by `can_view`. To nest, load a relationship below a loaded level, one query per level (two for pivot and through ones), with the soft deletes and global scopes of each model. `load_below` applies no policy:

```
let comments = models.Story.load_comments(stories, user)?
let replies = models.Comment.replies_relation().load_below<models.Comment, models.Reply>(comments, { c => c.id }, { r => r.comment_id })?
```

**Pivot filtering and ordering.** On a `belongs_to_many` relationship, `.where_pivot("pinned", true)`, `.where_pivot_in`, `.where_pivot_null`, `.where_pivot_not_null` and `.filter_pivot(sql"post_tag.position > $least")` keep links, in `of`, `load`, `has`, `where_has` and the counts; `.order_by_pivot("position")` and `.order_by_pivot_desc` order `of` and `load`, ahead of the related query's own order. Writes (`attach`, `sync`) ignore them.

```
models.Post.tags_relation().order_by_pivot("position").of(post.id).all<models.Tag>()?
```

**Pivot models.** To read the join table's rows with the related ones, give them a struct, with methods if you like. `of_with_pivot` and `load_with_pivot` return `marrow.Pivoted { row, pivot }`; the second closure says which parent and which related row a link joins. It costs one more query. Of a pair linked twice, the link first in `order_by_pivot` is given:

```blood
@derive(sql.Row)
pub struct PostTag { post_id: i64, tag_id: i64, note: Option<str> }

let tags = models.Post.tags_relation().of_with_pivot<models.Tag, PostTag>(post.id, { t => t.id }, { l => (l.post_id, l.tag_id) })?
```

**Touching parents.** `marrow make:resource comment post:references:touch body:text` moves the post's `updated_at` whenever a comment is created, updated, changed, deleted or restored, in the same transaction, and then whatever the post touches. The parent needs `timestamps`. A parent that its `query()` leaves out (soft-deleted or outside a global scope) stays as it was. It is one line in the child's `touch_parents`, so add more there; bulk writes, SQL of your own and pivot links touch nothing. Do not declare a circle.

**Saving through a relationship.** A generated child model has `comment.save_reply(record)` and `comment.save_replies(records)`, which set the reference and create (id 0) or update through the model, hooks and all, the list in one transaction. `record.associate_comment(comment)` only sets the reference, and `dissociate_comment()` clears a nullable one. To touch a parent another way, call `.touch()` on its query from the child's hooks.

`marrow make:pivot post tag` links two resources many-to-many: `post.attach_tag(id)`, `post.detach_tag(id)`, `post.tags()` and `tag.posts()`. `post.sync_tags(ids)` links exactly those, and `post.toggle_tags(ids)` flips each; both run in a transaction and return the ids `attached` and `detached`. With extra columns (below), `post.sync_tags_with([(tag_id, [("note", sql.text("x"))])])` also sets them, on new and existing links, and returns the `updated` ids too. Forms for choosing are yours to write.

A link can hold columns of its own:

```bash
marrow make:pivot post tag note:string:nullable position:integer:default=0 timestamps
```

- `post.attach_tag(id, note, position)` sets them on a new link and leaves an existing link alone.
- `post.update_tag_link(id, note, position)` changes them and returns 0 when there is no link.
- `post.tag_link(id)` and `post.tag_links()` read them, as `models.PostTag`; `tag.post_links()` reads them from the other side.
- `sync_tags` and `toggle_tags` give new links the defaults and keep what existing ones hold, so each column must be `:nullable` or have a default. A link column cannot be `:unique` or a reference.

### Model hooks

Each generated model has `saving`, `creating`, `created`, `updating`, `updated`, `saved`, `deleting` and `deleted` (soft-deleted ones also `restoring` and `restored`), empty until you write them. `create`, `create_many`, `update`, `change` and `delete` run them in one transaction with the write. They are the model's observer: there is no registration, as Blood has no reflection and a stored function cannot use the database or fail.

```blood
pub fn Post.creating(move record: Post) -> Post fails { sql.Error } {
    Post { id: record.id, user_id: record.user_id, title: record.title.trim().to_owned() }
}

pub fn Post.deleting(record: Post) fails { sql.Error, marrow.Abort } {
    marrow.abort_if(record.title == "Pinned", 409, "Pinned posts stay.")?
}
```

- What `saving`, `creating` and `updating` return is what is saved. `updating` also gets the record as it was. `saving` runs before `creating` or `updating`, `saved` after `created` or `updated`. Like `creating`, `saving` cannot refuse.
- A failure in any hook undoes the write. `updating` and `deleting` may refuse with `marrow.Abort`, which answers the request with its status. `creating` cannot: factories and seeders call `create`. Refuse new records in `validate` or `can_create`.
- A hook that queries the database adds `needs { sql.Db }` to its signature.
- Only these methods run them. SQL of your own, bulk writes through a query, `marrow.upsert`, pivot links and rows removed by a database cascade do not.
- `blood lint` gives advice that an empty hook never fails.

### Reading and writing models

- `Post.find_many(ids)` reads several at once, leaving out what `find` would not give. It asks no policy: use `Post.visible`.
- `Post.create_many(records)` saves all of them or none, each with its hooks. `marrow.insert_or_ignore` inserts rows without hooks.
- `post.fresh()` reads the record again, as an `Option`; `post.refresh()` replaces the one you hold, or answers 404.
- `post.change(edit)` is a partial update. `edit` gets the record as the database has it now, and only the columns it leaves different are written, so a change made meanwhile to another column stays. Nothing different writes nothing (`saving` and `saved` still run). `Post.dirty(old, new)` names the columns that differ. Like `update`, it reads the record you hold by its id, **whatever the global scopes say** (soft-deleted records stay out): ask `changeable` or a `Post.query()` read first when a scope decides who may touch it. There is no filling from a list of names and values, so a form cannot set a column your code does not.

```blood
let saved = post.change({ move next =>
    let edited = next
    edited.title = "New"
    edited
})?
```

**Pruning.** Return a query from `Post.prunable()` and call `models.Post.prune()?` from `console/schedule.blood`. Each record it names is removed for good, soft-deleting models included, in its own transaction with the `deleting` and `deleted` hooks. One that `deleting` refuses is left. Without reflection the app names its models in `console/pruning.blood` for `model:prune` (`--model=Post`, `--except=Post`, `--pretend`, which counts).

```blood
pub fn Post.prunable() -> Option<marrow.Select> { .Some(Post.query().where_eq("done", true)) }
```

### UUID and ULID keys

`marrow make:resource invoice total:integer number:ulid` gives each invoice a `number` that `create` fills (unless your code set it) and nothing changes afterwards. Forms never set it, the API sends it, and `models.Invoice.find_by_number(text)` reads by it. The primary key stays `id`, which references and pivots use (an integer unless the resource was made with `primary=`); with `route_key=number` the routes use the number instead (see [Route model binding](#route-model-binding)).

For a table of your own with a text primary key, `marrow.uuid()` (version 7) and `marrow.ulid()` make one. Both sort by time. The database supplies the time and random bits; treat them as names, not secrets.

### Soft deletes

```bash
marrow make:resource post title:string body:text soft_deletes
```

`delete` then sets `deleted_at` and keeps the row. A deleted record is gone from `find`, the list, search and counts, its own pages (404), parents' lists and counts, `post()` accessors and drop-downs of parents, pivot lists, and the cached public pages.

- `models.Post.restore(id)` brings it back, running the `restoring` (may refuse) and `restored` hooks. `trashed()` and `find_trashed(id)` read deleted records, `force_delete(id)` removes the row. A resource that can delete also gets `POST /posts/{id}/restore` (`posts.restore`), for whoever may delete the record (`models.Post.restorable(id, user)`). No generated page lists deleted records or links to it; add your own, as `routes.url("posts.restore", ["$id"])` in a form with the CSRF field.
- `models.Post.query()` leaves deleted rows out by itself; `.with_trashed()` and `.only_trashed()` bring them back. **`marrow.query("posts")` and your own SQL still see them.** This includes API routes you write. (`marrow.query("posts").without_trashed()` works too.)
- Records that belong to a deleted one stay, without the link to it. The database's cascade happens only on `force_delete`.
- A deleted record still holds its `:unique` values.
- A resource made with `references` or `make:pivot` after this one knows it is soft-deleted. To add soft deletes to an existing model that has `query`, add `.soft_deleting()` there, the `deleted_at` column, and change `delete` to set it.

A list page gets counts from resources added after it, through the `// marrow:tallies` comment in its `index` handler. Resources and pivots made before this keep their code as it was.

Lists can be searched and `name:string:unique` forbids repeats.

## Pagination

**Numbered**, the default. A generated list shows 20 records a page at `?page=2`, with links to the first two pages, the last two and two on each side. A child list on a parent's page has its own query value, such as `?replies_page=2` (moving through one list returns the others on that page to their first).

**Cursor**, for long lists: `marrow make:resource entry body:text cursor`. The list is at `?cursor=n41`, with Previous and Next only. It counts no records, and records added meanwhile do not shift the next page. Child lists stay numbered.

In your own code:

```blood
let paging = marrow.paging(req, total, 20)          // then paging.offset() and paging.links("/posts")
let (shown, paging) = marrow.paged(records, number, 20)   // a list already in memory
let page = marrow.query("posts").cursor_page(marrow.query_value(req, "cursor"), 20, { post => post.id })?
page.items; page.next; page.previous; page.links("/posts")
```

`cursor_page` orders by `id`, newest first (pass `true` last for oldest first), and replaces the query's own `order_by`, `take` and `skip`. A cursor is `n` or `p` and an id. It comes from the visitor, so anything not written exactly that way reads as the first page, and the id is only ever bound as a number. It is not signed (nor is Laravel's): a visitor can start at any id, which shows nothing they could not page to, as the query's filters still apply.

`cursor_page_by` pages in the order of other columns, `-` for downwards, with `id` (or the numbered column `keyed_by` names) settling ties:

```blood
let page = marrow.query("posts").cursor_page_by(["-published_at"], marrow.query_value(req, "cursor"), 20, { post => post.id })?
```

The columns must not be null (a null fails the query). The cursor holds those values of a row, readable by the visitor, so do not order by what they may not see; a forged one only moves within the query's conditions. It outlives its row. A cursor made for another order reads as the first page.

**Simple**, for numbered pages of a large table: `marrow.query("posts").latest().simple_page<models.Post>(marrow.query_value(req, "page"), 20)?` runs one query and counts nothing. It has `items`, `has_more`, `links(path)` for Previous and Next, `json(data, path)` in the shape of Laravel's simple paginator, and `exact` for `PublicPage.keep`. It replaces the query's `skip` and `take`; give it a sort. Generated resources do not use it.

**With a total**: `marrow.query("posts").latest().paginate<models.Post>(marrow.query_value(req, "page"), 20)?` counts and reads in one call (two queries). It has `items`, `paging` (for `links` and `json`) and `exact`. As in Laravel, a page past the last is empty, where `marrow.paging` moves it to the last.

**APIs.** A generated API list takes `?per_page=` (20, at most 100) and answers in the shape of Laravel's paginator: `data`, `current_page`, `last_page`, `per_page`, `total`, `from`, `to`, `path`, the first, last, previous and next page URLs and `links`; a cursor list has `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor` and `prev_page_url`. In your own handlers use `marrow.per_page(req, 20, 100)`, `paging.json(data, path)` and `page.json(data, path, size)`.

**Public pages.** The page number or cursor is part of the stored page's key: `data_page("posts.index", .{ reads: ["posts"], vary: ["q", "page"] })`, and `r.also_vary("posts.show", "replies_page")` for a child list, both written by `make:resource`. A value you read but do not list there is always empty on a public page. A page asked for with a number it does not have, or a cursor naming no record of the list, is shown and not stored (`PublicPage.keep`; set it from `paging.exact(asked)` or `page.exact`).

## Factories and seeders

Each generated model makes and saves sample records:

```blood
let posts = models.Post.factory(3, user.id)?            // 3 posts owned by that user
let replies = models.Reply.factory(2, user.id)?         // and one new post for both
let closed = models.Post.factory_with(2, user.id, models.Post.closed)?
let mine = models.Reply.factory_with(2, user.id, { move reply => models.Reply.on(reply, post.id) })?
```

A state is a function you write that changes a record before it is saved:

```blood
pub fn Post.closed(move post: Post) -> Post {
    let next = post
    next.open_to_comments = false
    next
}
```

A required reference the state leaves alone gets a new parent from the parent's factory, one for the whole call, or one each when the reference is `:unique`. A nullable reference stays empty. `Model.fake(user_id, n)` builds one record without saving it; edit it to change what every factory makes.

For a sequence, `factory_each` also gives the state the number of the record, from 0. A model with a reference gives its parent a way to make children, and `factory_created` in the model is run for each record a factory saves (Laravel's `afterCreating`):

```blood
let posts = models.Post.factory_each(3, user.id, { move post, n =>
    let next = post
    next.title = "Post ${n + 1}"
    next
})?
let replies = posts[0].has_replies(3)?
```

`database/seeders.blood` lists seeders by name, one per resource, each saving ten records. `db:seed` runs all of them in order and `db:seed comments` just one, in one transaction. Add your own name to `seeders` and a branch to `seed`. Apps made earlier keep their `seed()` and its lines.

**One seeder calling others.** `database.call(["users", "comments"])?` in a branch of `seed` runs them in order, in the same transaction; each name has to be listed in `seeders`. Plain `db:seed` runs every listed seeder, so run the calling one by name. Apps made earlier copy `call` from `starter/database/seeders.blood`.

**Fake data.** `let fake = marrow.faker(7)` gives names, emails, words, sentences, dates, addresses and more: `fake.name()`, `fake.unique_email()`, `fake.paragraphs(2)`, `fake.number(1, 10)`, `fake.past_date(30)`, `fake.pick(["draft", "sent"])`. A seed gives the same values every time; `marrow.random_faker()?` differs on every run. Addresses and numbers are reserved ones that reach nobody. English only; generated factories do not use it.

## Helpers

```blood
marrow.Str.slug("Hello, World")                   // hello-world
marrow.Str.plural("BlogPost")                     // BlogPosts
marrow.Moment.parse("2026-01-31")?.add_months(1)  // 28 February
marrow.Moment.now().add_days(14).for_humans()     // in 2 weeks
```

- `marrow.Str`: `slug`, `snake`, `kebab`, `camel`, `studly`, `title`, `headline`, `upper_first`, `lower_first`, `plural`, `singular`, `limit`, `words`, `squish`, `mask`, `after`, `after_last`, `before`, `before_last`, `between`, `matches` (with `*`), `random`, `uuid`, `ordered_uuid`, `is_uuid`, `ulid`, `is_ulid`.
- `marrow.Moment` (UTC, whole seconds): `now`, `at`, `date`, `parse`; `add_` seconds to years; start and end of a day or month; `diff_in_` seconds to days; comparisons; `format`, `to_date_string`, `to_datetime_string`, `to_rfc3339`; `for_humans`, in English. No named time zones.

### HTTP requests and programs

```blood
let response = marrow.Http.new().base_url("https://api.example.com").with_token(key).retry(3, 200).get("/posts")?
let result = marrow.Process.new("git", ["log", "-1"]).in_dir(repo).timeout(30).run()?
```

`with_header`, `with_token`, `with_basic_auth` and `accept_json` set a header, replacing one of the same name.

- `marrow.Http` returns Blood's `http.ClientResponse` (`is_ok`, `text`, `json<T>`, `header`, `filter_status_ok`). It times out after 30 seconds and retries only methods safe to repeat unless told otherwise. It follows redirects: to another scheme, host or port only a GET or HEAD goes on, without your headers or body, and another method gets the 3xx answer back. A full address ignores `base_url` but is still sent your token, so never pass one a visitor chose. No pools or response streaming; use `http.Client` itself for those.
- `attach(field, bytes, filename, content_type)` sends files as `multipart/form-data`, with the fields of `form`: `marrow.Http.new().attach("photo", std.sys.Fs.read(path)?, "me.png", "image/png").post(url)?`. `form`, `json` and `body` each replace what an earlier one set, so calling `form` again drops its fields. A `json` or `body` set with `attach` is not sent.
- Calls need `http.Client` and `std.sys.Clock`. A new app already has both in its routes, jobs, scheduled tasks, console commands and listeners: a handler, a job or a command names them in its `needs` (with `http.ClientError` in its `fails`), and nothing else changes. An error it does not catch is a 500 for a handler, a failed run for a job or a task, and ends a command or a listener; each is logged or recorded without the query of the address asked for.
- The client sends `https://` to public addresses only. To call your own services, list their origins (scheme, host and port): `HTTP_ALLOW=http://127.0.0.1:4100,https://search.internal:8443`. Only those may use plain HTTP or a private address; every other request, redirect and DNS answer is judged as before. An answer from a listed origin is read whole, so it cannot be streamed. Never list a host a visitor can choose. A wrong entry stops the app at start.
- In tests the app's client is a stub: provide `http.Client.Stub(http.ClientStubConfig.empty())` (generated tests do), and a request with no answer set fails.
- `marrow.Process` passes each argument as it is, with no shell. It stops a program after 60 seconds. `environment(pairs)` replaces the whole environment; without it the program inherits yours, secrets included. No input pipe, pools or background processes.

## Testing requests, responses, jobs and mail

**One test.** A failure ends with a `rerun:` line naming the test in full, quoted: `blood test 'app.a visitor can register, sign out and sign in again' --engine native`, which `marrow test` takes too. Copy the whole name, namespace and all. `marrow test -k 'register'` runs every test whose name contains the text.

`marrow.call(method, path, headers, body)` sends a request through the server's own parsing and limits, so a body over a limit is 413 and a `HEAD` has no body, and `marrow.tested(response)` wraps what it returned. Blood's `http.call` hands the app anything, so use it only where no limit matters. The assertions chain, and a failure says what was expected and what the response held instead: the status, `Location`, session errors and the start of the body, and, from `marrow.client()`, the request (`request: POST /posts`). Blood gives a helper no way to learn its caller's line, so the file and line shown are the framework's; the test's name and that request line say where to look.

```blood
let _ = marrow.tested(marrow.call(.Post, "/posts", marrow.acting_as(1), "_token=t&title="))
    .assert_redirect_to("/posts/create")
    .assert_invalid(["title"])
    .assert_authenticated(1)
let _ = marrow.tested(marrow.call(.Get, "/api/posts"))
    .assert_ok()
    .assert_json_path("data.0.title", "Hello")
    .assert_json_path("data.0.id", 1i64)
    .assert_json_structure("""{"data": {"*": ["id", "title"]}}""")
```

- Status and headers: `assert_status`, `assert_ok`, `assert_created`, `assert_no_content`, `assert_successful`, `assert_unauthorized`, `assert_forbidden`, `assert_not_found`, `assert_unprocessable` and the other named statuses (`assert_accepted`, `assert_conflict`, `assert_too_many_requests` and so on), `assert_client_error`, `assert_server_error`, `assert_header`, `assert_header_missing`, `assert_download`, `assert_cookie`, `assert_cookie_missing`, `assert_redirect`, `assert_redirect_to`.
- Page: `assert_see`, `assert_dont_see`, `assert_see_in_order` (plain or HTML-escaped), `assert_see_text`, `assert_dont_see_text` (without tags). `assert_see(text, false)` and `assert_dont_see(text, false)` match the body only as written, to check escaping: `.assert_dont_see("<script>", false)`.
- Views: a view is a function, so call it with the data you expect, as in `.assert_view(views.posts.show(record))`; `assert_view_missing` is the opposite. The body must hold that markup exactly. There is no `assertViewHas` by name.
- Session, read from the response's cookie: `assert_session_has`, `assert_session_missing`, `assert_flashed`, `assert_old_input`, `assert_authenticated`, `assert_guest`. Pass the app's configuration as `tested`'s second argument when it is not `testing_config()`.
- Validation, from the session or a JSON 422: `assert_invalid`, `assert_invalid_message`, `assert_valid`. A 422 HTML page has no list to read: use `assert_see`.
- JSON: `assert_json_path`, `assert_json_missing_path`, `assert_json_count`, `assert_json`, `assert_exact_json`, `assert_json_fragment`, `assert_json_missing`, `assert_json_structure`, `assert_exact_json_structure`, `assert_similar_json` (list items in any order), `assert_json_path_where`. Documents are JSON text; a number given to `assert_json_path` needs its type (`1i64`).

Jobs and mail stay in the test's database until something works them, so no switch is needed to fake them: `assert_pushed`, `assert_pushed_times`, `assert_pushed_with`, `assert_pushed_where`, `assert_pushed_on`, `assert_not_pushed`, `assert_nothing_pushed`, `assert_chained`, `assert_batched`, `assert_mail_queued`, `assert_mail_queued_times`, `assert_mail_queued_where`, `assert_mail_not_queued` (each needs `?`). Mail sent without the queue is printed by the log mailer: provide `marrow.Mailer.Log` and `std.sys.Stdio.Capture`, and use `assert_mail_sent(to, subject, containing)`, `assert_mail_sent_times(times, to, subject)` or `assert_mail_not_sent(to, subject)`, which see the printed text (not the HTML); `marrow.sent_mail()` lists it. Account mail is printed only with `print_mail: true` in the session configuration. For queued mail set `queue_mail: true`, and give each `assert_mail_*` the key the mail was queued with as its last argument (arguments are positional, so pass `""` for a filter you skip).

### Building requests

`marrow.client()` builds a request piece by piece and returns the same `TestResponse`. It sends only what a browser or API client could: a session signed with the key of the configuration you give it (`marrow.client(config)`, else `testing_config()`), and that session's CSRF token. Nothing in the app is switched off. A request that cannot be sent (a space in the path, a line break in a header) fails the test. Cookies are sent only where their `Path` covers the request, removed only by a matching name and path, and dropped once their `Max-Age` has passed on the test's clock (`TestTime`); `Expires` and `Domain` are not read.

```blood
let _ = marrow.client().acting_as(1)
    .field("title", "Hello")
    .attach("image", "cat.png", bytes)
    .follow_redirects()
    .post("/posts")
    .assert_ok()
    .assert_see("Hello")
```

- Who: `acting_as`, `with_session`, `password_confirmed`, `bearer`, `without_csrf_token`.
- What: `field`, `attach` (sends `multipart/form-data`), `json`, `json_value`, `body`, `header`, `accept_json`, `from`, `cookie`, `with_cookies_from(response)`.
- Send: `get`, `head`, `post`, `put`, `patch`, `delete`, `send(method, path)`. `follow_redirects` follows up to ten within the app and keeps their cookies.

### Database, time and fakes

- Rows: `database_has`, `database_missing`, `database_count` and `assert_database_has`, `assert_database_missing`, `assert_database_count`, `assert_database_empty`, `assert_model_exists(table, id)`, `assert_model_missing` (the id a number or text, and a third argument names a key other than `id`), `assert_soft_deleted(table, row)`, `assert_not_soft_deleted` (each needs `?`).
- Time: `provide { marrow.TestTime(start), .. }` is a clock that stands still at `start` (seconds since 1970). `marrow.TimeControl.travel(seconds)` and `travel_to(seconds)` move it, sleeps pass at once, and `assert_slept(seconds)` and `assert_never_slept` check them. SQL's `CURRENT_TIMESTAMP` does not move.
- Programs: `provide { marrow.FakeProcess }`, then `marrow.ProcessFake.respond("git log *", 0, "output", "")`, `refuse_strays()`, `assert_ran("git", ["log"])`, `assert_ran_times`, `assert_ran_matching`, `assert_not_ran`, `assert_nothing_ran`.
- Outgoing HTTP: `provide { http.Client.Stub(http.ClientStubConfig.empty()), .. }`, answer with `http.ClientStubCtrl.on_get(path, status, body)` and friends, and check with `assert_http_sent(method, url)`, `assert_http_not_sent`, `assert_http_sent_where`, `assert_http_sent_count`, `assert_nothing_sent_over_http`. `*` in a URL stands for any text.
- Workflows: `marrow.work_workflows({ flow => workflows(mut flow) })?` works the due workflow jobs; `fake_step(id, name, result)?` answers a step without running it; `assert_workflow_started`, `assert_workflow_started_times`, `assert_no_workflows_started`, `assert_workflow_status`, `assert_workflow_completed(id, .Some(result))`, `assert_workflow_failed`, `assert_workflow_waiting_for`, `assert_step_ran`, `assert_step_not_ran`.

There are no view-data assertions: a handler calls a typed view function and the response holds only the page, so assert on what the page shows.

### One job, commands and notifications

A test that runs a job provides what `jobs.handle` needs: `std.sys.Env.Test`, `std.sys.MemFs`, `std.sys.Clock.Fixed`, `std.sys.Stdio.Capture` and `sql.sqlite.Memory`, and migrates first:

```blood
test "the report job runs" {
    provide { std.sys.Env.Test, std.sys.MemFs, std.sys.Clock.Fixed, std.sys.Stdio.Capture, sql.sqlite.Memory } {
        let _ = marrow.migrate(database.migrations())?
        marrow.dispatch("report", "7", 0)?
        let job = marrow.take_job("report")?          // ignores its delay
        let outcome = jobs.handle(job)
        marrow.record_job(job, outcome)?.assert_succeeded()
    }
}
```

A job that needs more (`std.sys.Random`, an HTTP client) needs that provided too.


`marrow.run_job("report", { job => jobs.handle(job) })?` does all three. `take_job` counts a try and `record_job` finishes or fails the job as a worker does; then `assert_succeeded`, `assert_released` or `assert_failed("reason")`. `marrow.test_job(name, payload, attempt)` makes a job to hand straight to a handler.

```blood
provide { std.sys.Env.Test, std.sys.Clock.Fixed, std.sys.Stdio.Capture, std.sys.Random.Fixed, sql.sqlite.Memory } {
    marrow.command_args(["users:greet", "Ada"])   // what std.os.args() answers
    marrow.answer_prompts(["yes"])
    assert commands.run("users:greet")?
    marrow.assert_asked("Send it?")
    marrow.assert_error_output("Greeted Ada")
}
```

Also `assert_output`, `assert_output_missing`, `assert_error_output_missing` and `assert_no_output`. Secret prompts read the same input.

Notifications need no switch either: `assert_notified(user, message)`, `assert_notified_times(times, user, message)`, `assert_notified_where`, `assert_not_notified` and `assert_nothing_notified` (each needs `?`) read both those stored by `notify` and those waiting in the queue; `marrow.notified()` lists them. Queued ones are encrypted, so give each the `APP_KEY` they were queued with as its last argument; without it they are only listed as unreadable, and `assert_not_notified` fails. A notice's mail is asserted with `assert_mail_queued`.

## Database assertions

In tests, naming a row by some of its columns:

```blood
assert marrow.database_has("posts", [("title", sql.text("Hello"))])?
assert marrow.database_missing("posts", [("user_id", sql.int(2))])?
assert marrow.database_count("posts")? == 3
```

`marrow.assert_database_has`, `assert_database_missing` and `assert_database_count` do the same and say what was found when they fail. `sql.null()` matches NULL, and a column the table does not have is an error rather than a missing row. For one record, `assert models.Post.find(id)? is .None`.

**Upgrading.** Models made earlier keep their code, without `save_reply` and the like, `saving`, `change`, `find_many`, `create_many` or `prune`; copy those from a newly generated model if you want them. `make:resource` and `make:pivot` now write code that needs the current framework: in an app made earlier, copy the new `vendor/marrow/` first. Models made earlier keep their derived `find`, `update` and `delete`, and have no hooks. A list made before keeps its Previous and Next handler code and gets the numbered links by itself; `Paging.links` now gives nothing for a single page. A child list added to a parent page made before is not paged.

## Sessions and CSRF

- Sessions live in a cookie encrypted with `APP_KEY` (at least 32 bytes). Without it `serve` refuses to start, except where `APP_ENV` is `local`, `development` or `testing`: there it uses a temporary key and sessions end on restart. The cookie is encrypted (AES-256-GCM), so the visitor can neither read nor change it. Cookies that earlier versions only signed still work and are encrypted when next saved.
- `session.flash("Saved.")` shows a message on the next page that calls `session.take_notice()`.
- `session.put("cart", "3")` keeps a value; `get`, `pull` and `forget` read and remove it. `session.flash_value("status", "sent")` keeps one until `session.take_flash("status")` reads it (it does not expire after one request, as Laravel's does). `session.reflash()` puts back what this request has read (flashed values, the notice, old input) for another read, and `keep_flash(["status"])` only those values.
- Lists, numbers and `@derive(std.Json)` types are kept as JSON: `put_json("ids", ids)`, `get_json<Vec<i64>>("ids")`, `push("seen", id)` and `increment("visits")`. A value of another type is left as it is and reads as `.None`. JSON fields a type does not have are ignored, though: `get_json` reads a wider struct as a narrower one, and `push` then rewrites the whole list without the extra fields, so use one type per key.
- The whole session must stay under 1.8 KB: `put` and the others return false (`increment` `.None`), and keep nothing new, when there is no room. Signing out forgets everything, as does signing in as a different account.
- `invalidate` and `logout` on the session do not end the server's record of the sign-in, so a copy of an earlier cookie stays signed in; call `marrow.end_sign_in(session)` before them.
- `login` and `logout` (also `invalidate`) change the CSRF token. `session.regenerate()` changes it and keeps everything. A copy of an earlier cookie keeps its old token until it expires; ending its sign-in at `/sessions` ends it. A handler that calls it needs `std.sys.Random` in its `needs` and in those of `dispatch`.
- After a rejected form, `session.remember(..)` keeps the errors and input and `session.old(..)` brings them back.
- Every write needs the session's token: add `marrow.csrf_field(session.token())` to each form, or send an `X-CSRF-Token` header.
- The blog sends the cookie over plain HTTP for localhost. A new app and the blog send it over HTTPS only when `APP_HTTPS` is on or, unset, `APP_URL` starts with `https://`.

## Encryption and key rotation

`marrow key:generate` (on a server, `./app key:generate`) writes a new `APP_KEY` to `.env` in the folder it runs in, creating the file for its owner alone if there is none. Every other line stays, an empty `APP_KEY=` is filled, and a key that is there is replaced only with `--force`. `--show` prints a key and writes nothing, for a server that takes its settings from the environment. An `APP_KEY` in the environment wins over the one in `.env`, and the command says so.

```blood
let secrets = session.encrypter()          // or config.encrypter()
if secrets is .Some(e) {
    let stored = e.encrypt("users.api_secret:$id", secret)?   // needs std.sys.Random
    let back = e.decrypt("users.api_secret:$id", stored)      // Option<str>
}
```

Keep the result in a `TEXT` column; encrypt before writing and decrypt after reading, or make the model's field a [`marrow.Encrypted`](#hidden-columns-fill-hooks-and-casts). The first argument names the place and is authenticated: a value copied to another row or column does not open there.

To replace `APP_KEY`, set the new one and list the old one in `APP_PREVIOUS_KEYS` (comma-separated, each at least 32 bytes). Sessions, signed URLs, verification links, two-factor secrets and encrypted values made with a previous key are still read; everything new is written with the current key. A two-factor secret moves to the current key when next used. Your own columns move only when you write them again, so keep the old key listed until then. Never list a key that leaked: whoever holds it could still make sessions and links. For a key in `.env` that earlier versions read with its quotes or ` #` comment, the old reading is listed for you (UPGRADE.md).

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
  events/listeners.blood   events and their listeners
  models/                  table structs, queries, validation
  bootstrap/providers.blood   where the app is put together
  configuration/           your own typed settings
  embedded/                files carried in the binary (`embed`)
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

## Command arguments and prompts

`marrow.signature(name, about, arguments, options)` describes a command: `help()` writes its usage, `wants_help(std.os.args())` spots `--help`, and `params(std.os.args(), mut errors)` reads the arguments and refuses unknown options. An option is `("days=", help)` when it takes a value, `("weekly", help)` when it is a flag. Plain `command_params` accepts any option.

In `console/commands.blood`, read arguments by type with a `@derive(marrow.Input)` struct (call `errors.check_database()?` if it declares `unique` or `exists`):

```
// send:report <user> [--days=7] [--weekly]
let errors = marrow.Errors.new()
let input = Report.from_params(marrow.command_params(std.os.args(), ["user"], mut errors), mut errors)
if !errors.is_empty() { .. }
```

`marrow.ask(question, default)`, `marrow.confirm(question, default)` and `marrow.choice(question, options, default)` ask in the terminal. When input has ended they answer with the default, and `confirm`'s is no. In a test, `provide { std.sys.Stdio.Capture }` and `std.sys.Stdio.Capture.feed_text` supply the answers.

`marrow.secret(question)` asks without showing what is typed, and answers `.None` when input has ended or Ctrl+C was pressed. It needs `std.sys.Tty`, on `run` in `console/commands.blood` and on `console` in `main.blood`. Piped input is read as it is.

`marrow.text_table(headers, rows)` returns the rows boxed, to write with `std.sys.Stdio`.

**Help.** `marrow help migrate:fresh`, or `--help` after a built-in command, says what it takes and runs nothing. `help` with one of your commands, or `--help` after it, prints its line from `commands.list()` and runs nothing. A command that writes its own help with `marrow.signature` is named in the third argument: `marrow.help_for(std.os.args(), commands.list(), ["report:send"])` in `main.blood`.

**Progress.** `let bar = marrow.progress_bar(total)`, then `bar.advance()` for each step and `bar.finish()`. It draws on stderr; outside a terminal only `finish` writes.

**Calling a command.** `marrow.call_command("queue:retry", ["all"])` runs any command in a process of its own and answers `.None` when it worked, `.Some(why)` when not; `call_command_silently` discards its output. An argument `-h` or `--help` before any `--` is refused, never run as a request for help. It needs `std.sys.Process`, on your function and on `run` in `console/commands.blood`; a test that calls `commands.run` then provides `std.sys.Process.Test`. Call it outside a transaction.

## Generators

Run in the app's folder. None overwrites a file, and a name is lowercase letters, digits and `_`. A Blood keyword, or a name the calling file already uses, is refused. Resource names are singular: one that reads as a plural is refused unless you add `--singular`.

| Command | Makes |
|---|---|
| `marrow make:job send_report` | `jobs/send_report.blood` and its line in `jobs/handle.blood`; a job may read the database, send mail (`marrow.user_by_id(record.user_id)` gives the owner's address) and use files |
| `marrow make:event OrderShipped` | the variant, listener list and `event:list` row in `events/listeners.blood` |
| `marrow make:listener send_receipt OrderShipped` | `events/send_receipt.blood`, its branch of `listen` and its place in the event's list |
| `marrow make:component price_tag` | `resources/views/components/price_tag.blood`: see [Components](#components) |
| `marrow make:mail welcome` | `mail/welcome.blood`: `mail.welcome(address)` returns a `marrow.Mail` |
| `marrow make:policy reports.view` | an ability in `policies/`, defined in `http/abilities.blood` |
| `marrow make:route posts.archive '/posts/{year:integer}/{slug}'` | a route in `routes/web.blood` and `http/handlers/posts_archive.blood`; `--auth` for [signed-in only](#path-parameters-and-routes-by-hand), with the session |
| `marrow make:island counter` | a WebAssembly island; `--sync` for [one that saves](#an-island-that-saves) |
| `marrow make:middleware business_hours` | `http/middleware/business_hours.blood` and its branch in `app.blood` |
| `marrow make:test comments` | `tests/comments_tests.blood` |
| `marrow make:seeder demo_accounts` | `database/seeders/demo_accounts.blood`, listed for `db:seed` |

Apps made earlier get `help` by copying the `marrow.help_for` lines from `starter/main.blood`.

## Contributing

This part is for working on Marrow itself, in this repository; an app needs none of it.

- `marrow/`: the framework: routing, validation, views, sessions and CSRF, accounts, database, cache, queues, scheduling, mail and testing.
- `cli/`, `starter/` and `stubs/`: the `marrow` command, the files `marrow new` writes, and what `--no-accounts` writes in their place.
- `blog/`: an example app: a `Post` model on SQLite, a controller, views, migrations and tests.

```bash
blood pkg lock
blood check
blood test
```

While editing, leave out the tests tagged `slow` (those that take over 1 s, mostly ones that hash many passwords):

```bash
blood test --skip-tag slow
```

Run plain `blood test`, which runs everything, before committing or merging. Give a new test that takes over 1 s `@tag("slow")` on the line above it; `blood test --slowest 80` lists the times. The PostgreSQL tests are skipped unless `MARROW_TEST_PG` is set.

The command carries the files of `starter/` and `marrow/` in `cli/bundle.blood`. After changing either, rebuild that file, check it, and build the command again (`blood run marrow_cli.main` runs the command from source, so it is never stale):

```bash
blood run marrow_cli.main -- bundle
blood run marrow_cli.main -- bundle --check
blood build marrow_cli.main -o ~/.blood/bin/marrow
```

Also run `examples/check-drift.sh` after changing `starter/`: it fails when an app under `examples/` lacks a package or grant a new app declares, or a file of `examples/chirper` that was never changed by hand is no longer the starter's.

### The example blog

```bash
cd blog && APP_ENV=local marrow serve
```

It listens on http://localhost:3000 and keeps its data in `blog.db` in the folder you run it from. Register at `/register` before writing posts. The blog comes without a `.env`, so without `APP_ENV=local` it counts as production, where `serve` needs `APP_KEY`.
