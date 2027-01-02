# Upgrading an app

An app keeps its own copy of the framework in `vendor/marrow/`, so nothing changes until you copy in a newer one. These steps take an app made by the first Marrow (resources on SQLite) to the current one. Accounts, records and signed-in sessions carry over, and so does whatever else a later app has stored: two-factor sign-in, recovery codes, API tokens, reset links and queued mail. **Keep the same `APP_KEY`.**

**You need Blood 0.0.30**, for the app and for the `marrow` command:

```bash
blood toolchain install 0.0.30
blood toolchain default 0.0.30
export PATH="$HOME/.blood/bin:$PATH"
```

On PostgreSQL, read [PostgreSQL](#postgresql) below before you start.

**Calls that changed shape.** Where a function took a run of texts or flags, it now takes a named struct or an enum. Newer `vendor/marrow/` stops `blood check` at each old call:

| Before | Now |
|---|---|
| `errors.upload_field(req, "photo", true, true)` | `errors.upload_field(req, "photo", marrow.UploadField { required: true, image: true })` |
| `marrow.select_box(name, items, true, wrong, attrs)` | `marrow.select_box(name, items, marrow.SelectState { required: true, invalid: wrong }, attrs)` (in `resources/views/components/field.blood` too) |
| `old.text_field(name, label, "", "email")` | `old.text_field(name, label, "", .Email)` |
| `marrow.prune_uploads(3600, true)` | `marrow.prune_uploads(marrow.PruneOptions { age: 3600, pretend: true })` |
| `marrow.smtp_message(mail, from, name, date, id)` | `marrow.smtp_message(mail, marrow.SmtpHeader { from, from_name: name, date, message_id: id })` |
| `marrow.request_line(json, time, id, method, path, status, ms)` | `marrow.request_line(json, marrow.FinishedRequest { time, id, method, path, status, ms })` |
| `marrow.span_line(service, ..)` | `marrow.span_line(service, marrow.FinishedSpan { .. })` |
| `marrow.parse_log_options(level, channels, format, path, days)` | `marrow.parse_log_options(marrow.LogSettings { level, channels })` |
| `marrow.input_str(p, errors, key, min, max, email, url)` | `marrow.input_str(p, errors, key, marrow.TextRules { min, max, email, url })` |
| `marrow.model_query(table, key, gone)`, `model_find`, `model_all`, `model_update`, `model_delete` | they take one `marrow.ModelTable { name, key, gone }`; `@derive(marrow.Model)` needs no change |

**Redis and Valkey** (optional, see the README): Marrow now depends on Blood's `redis` package, so after copying in a newer `vendor/marrow/` run `blood pkg lock` in the app, or `blood check` stops with "`redis` exceeds its package.blood edge". Nothing else changes: the cache and queue stay on the database.

**Your own frame, flash on your own pages, shared files** (all optional): for `frame()`, copy it from `starter/app.blood` with the `session.use_frame(frame())` line, pass `frame()` as the last argument of `marrow.public_response`, and pass `app.frame()` to `marrow.prebuild` in `main.blood`. Without these an app looks as before. In handlers, `session.page(..)` in place of `marrow.page(..)` shows the flash message and sign-out without JavaScript; newly generated forms use it. In a generated `file` handler, add `marrow.serve_upload`'s third argument (`!models.X.sees_none(.None) && record.can_view(.None).allowed()`) to let shared caches keep files anyone may see; unchanged code stays `private, no-store`. A 409 or 422 a handler answered as text is now the `message` of the JSON a script gets.

**No "API tokens" link in an app without an API:** in `app.blood`, end `without_environment` with `bare.for_routes(routes.table())` in place of `bare`, as a new app does (or set `api_tokens: false` in the `SessionConfig` of `main.blood`). Without the edit the menu shows the link, as before. Tables and page links are now styled by the built-in layout, and the links are in `<nav class="pages">`; a test that looked for a bare `<nav>` around them needs the class.

**Live updates and outgoing calls together:** a broadcasting app may need `http.Client` again, so handlers can call other services. If you deleted it from the `needs` lists of `app.blood`, `routes/` and `events/listeners.blood` to make `serve_broadcasting` build, copy in the newer `vendor/marrow/` and put it back as `starter/` has it, with the `http.ClientError` entries and arms beside it.

**Apps without accounts, live updates, component attributes** (all optional): `make:resource ... anyone` and `r.guest_writes` need only the newer `vendor/marrow/`. So that `auth` in an app without sign-in says so, end `without_environment` in `app.blood` with `for_sign_in`, as `starter/app.blood` does. Copy `public/channels.js`, and `public/marrow.js` with it, for `Marrow.channel`. For `attrs` on components, copy `button.blood` and `field.blood` from `starter/resources/views/components/` over yours if you have not changed them.

**Drop-downs, whole resources, list rows** (all optional): a `<select>` or `<optgroup>` written in `html"..."` with `$options` inside renders empty, so use `marrow.select_box` and `marrow.option_group`. `r.protect_resource("bookings", "admin")` replaces a loop of `r.protect` over a resource's route names. Newly generated list pages title a row by text or a date, and otherwise as "Membership 3"; views generated earlier are yours and stay, so change their `<li>` if they show bare numbers.

**Components** (optional until you generate a resource): copy in the newer `vendor/marrow/`, then `marrow install:components` adds `resources/views/components/` and its styles at the end of `public/app.css`, over nothing you have. `make:resource` now builds its pages from them (and runs that step in an app without the folder). Views generated earlier are yours and stay.

**Error messages read with labels:** a form's list of errors now says "Title can't be blank" and "Category can't be blank" where it said `title` and `category_id`, and a test that looks for the old text needs the new one. `FieldError.field` and `message`, and the JSON answers, are unchanged, except that text which is no number at all is now told "must be a whole number" without the range. Pages and handlers generated earlier are yours and keep their raw names.

**An app made before Blood 0.0.30** also follows [Blood 0.0.30](#blood-0030) below, and one made before Blood 0.0.28 follows [Blood 0.0.28](#blood-0028) first.

**Your own users' table and columns** are opt-in (see the README): an app that says nothing keeps `users` and its columns, its migrations and its data, and needs no edit. Several public functions gained a last argument `users`, with that default, so only code that passes one of them around as a value needs a change. To use it in an app made before, add `configuration/users.blood` from `starter/`, pass `configuration.users()` where `starter/database/migrations.blood`, `app.blood`, `main.blood` and `console/commands.blood` do, and replace `INSERT INTO users` in tests with `marrow.add_user`. It names a table, it does not rename one: with data already under `users`, rename by a migration of your own first.

**One connection for all tabs** (optional): with six tabs of a live page open, a browser loads no seventh. Copy in the newer `vendor/marrow/`, `public/channels.js` (from `starter/`) and, with islands, `public/islands.js` (from an example), replacing yours if you have not changed them. A script of your own that opens an `EventSource` on `/broadcasting` keeps its connection: move it to `Marrow.channel`. The new scripts also work with an older `vendor/marrow/`, one stream per tab.

**Islands** (optional): replace `public/islands.js` as below to follow list items by `data-key`, keep typed text, and get keys and drag and drop. To use components in `ui/`, run `marrow make:island` once more for any island: it moves those that need no Marrow into `resources/views/components/shared/` (see [the README](README.md#islands)).

**Drop positions** (optional): an island with drag and drop shows where the item will land once `public/islands.js` is written anew (below). A drop zone without `data-drag` now passes a drop on to the zones inside it.

**Instant navigation** (optional): copy `public/marrow.js` from a new app over yours and add `r.instant_navigation()` to `table()` in `routes/web.blood`. Pages are then fetched when a link is pointed at, and links and forms swap pages in without loading the document again (see [the README](README.md#instant-navigation)). Before turning it on, go through your own scripts: one in the body runs again on every visit unless it has `data-navigate-once`, `DOMContentLoaded` does not fire again, and `marrow:navigated` and `marrow:navigating` are where to set up and close what belongs to one page. Also look for `GET` handlers that change something, and links to them. An app with islands also replaces `public/islands.js`: move yours aside, run `marrow make:island` once in a scratch copy and take the new file. A test that looked for `<meta name="marrow-prefetch">` looks for `<meta name="marrow-navigate"` instead.

**A second guard and breached passwords** are opt-in (see the README): nothing changes without them. Password hashes of the `$argon2id$` form, as PHP and Laravel write, can now be copied into `users.password`; each is replaced by Marrow's own at the next sign-in. bcrypt hashes cannot be read.

**`model:prune`, `schedule:test`, `--connection`:** copy `console/pruning.blood` and, in `main.blood`, `on_queue_database`, `operate`, `test_schedule`, `prune_models`, their branches and `scheduled_failed` from a new app. A loop of your own around `ScheduleRun.finish` now also needs `std.sys.Env` and `std.sys.Fs`.

**Sign-in for the whole app** (optional): in `through_global` of `app.blood`, replace `.None => answer(mut req, config, pages, table)` with the `match marrow.sign_in_wall(..)` of `starter/app.blood`, copy `starter/tests/access_tests.blood`, then call `r.require_sign_in()` in `routes/web.blood`. Without the `app.blood` lines the call does nothing, so run that test. Copy the tests of `starter/tests/` too where yours are still the ones the app came with: the older ones expect guests to get `/` and `/up`. See README, "Sign-in for the whole app".

**Fewer SQLite checkpoints** (optional, off unless set): `DB_WAL_AUTOCHECKPOINT=10000` makes writes faster, but a power cut or a crash of the system can lose more recent commits, and reads are slower while writes go on (see [Keep safe](DEPLOY.md#keep-safe)). For the setting to be read, copy in the newer `vendor/marrow/`, call `marrow.set_wal_autocheckpoint()?` first inside each `provide { sql.sqlite.Open(..) }` of `main.blood` that writes, as `starter/main.blood` does (the serving pool, `run_console` and the queue's own database), and add `marrow.BadDatabase` to `main`'s `fails` if it is not there.

**Lists with `exists`** on a derived `Input` field without a `max` now hold at most 1,000 items; declare a `max` for more.

**Route table mistakes** need no edit. A table the server would refuse now also fails `./app build` and `marrow dev`, and `protect_reads` of a resource that is not mounted is refused where it was ignored: remove the line, or fix the name. `marrow dev` needs the rebuilt `marrow` command and the `route:list` branch in `main.blood` for this; without them the server still says why when it starts.

**Catch a mistyped middleware name at start** (optional): add `pub fn names() -> Vec<str>` from `starter/http/middleware/app.blood` to `http/middleware/app.blood`, list in it every name of your own that `run` handles (`"tenant"` for `tenant:north`, those of packages included), and end `routes.table()` with `r.own_middleware(middleware.names())`. Without these an app works as before.

**HSTS** (optional, off unless `HSTS_MAX_AGE` is set): in `serve_app` of `main.blood`, add `let hsts = marrow.hsts_setting()?` beside `allowed_hosts`, and `marrow.Hsts(hsts)` after `marrow.TrustHosts(..)` in its `provide`.

**Errors to a webhook** (optional) needs no edit: set `LOG_CHANNEL=stderr,webhook` and `LOG_WEBHOOK_URL` (README, "Logging").

**New default styles** for the built-in layout need no edit: pages fit a phone and follow the visitor's light or dark setting. `public/app.css` still comes after them. An `app.css` that sets light colours of its own should add `:root { color-scheme: light; }` (or set both text and background), or a visitor in dark mode gets a mix of the two.

**Faster, smaller starts:** in `serve` of `main.blood`, pass `build: marrow.serving_identity()` in place of `marrow.build_identity()` (`build` keeps the latter), and put the `start_again` loop inside `if marrow.needs_wal_switch(path) { ... }`, as in a new app. Without these edits an app works as before.

**A faster start on SQLite:** copy the `serve` lines of `main.blood` from `let path` through the opening of the pool with `readers` from a new app: a database that is already there is then migrated on the serving pool, not on one of its own that is closed again. Without the edit an app works as before.

**A long queue:** add `all.append_move(marrow.job_index_migrations(34))` to `database/migrations.blood` and run `migrate`, so that taking a job does not read the whole `jobs` table. It needs the queue and queue name migrations. Building the indexes holds up writes while it runs.

**Outgoing requests from an app made earlier.** An app works as before without these edits, and new tests that the `marrow` command writes compile either way. To have what a new app has, copy from one:

1. In `main.blood`: add `http.Client`, `http.HostLookup` to the `needs` of `serve_app` and `marrow.BadSetting` to its `fails`; read `let allowed = marrow.allowed_hosts()?` before `marrow.stop_signals()` and provide `marrow.AllowHosts(allowed)` with `App.Web(config)`; add `marrow.AllowHosts(marrow.allowed_hosts()?)` where `run_console` is provided.
2. Add `http.Client` to the `needs`, and `http.ClientError` to the `fails`, of `dispatch` and `answer` in `routes/web.blood` and of `handle` (`needs` only), `dispatch` and `answer` in `routes/api.blood`; add `http.Client` to the `needs` of `App.Web`, `through_global` and `answer` in `app.blood`, and the `http.ClientError` arms to the `catch` in `app.blood` and `routes/api.blood`.
3. In tests that provide `App.Web`, also provide `http.Client.Stub(http.ClientStubConfig.empty())`.

For jobs, scheduled tasks, console commands and listeners, copy from a new app `jobs/handle.blood`'s `handle` and `run_named` (keeping your own jobs in `run_named`), `listen` and `listener_rows` of `events/listeners.blood`, `run_own` and `run_one_task` of `main.blood`, and add `http.Client` (with `std.sys.Clock`) to the `needs` the compiler then names, and `http.ClientError` to the `fails` of `commands.run` and `scheduled.run_task`. Tests that dispatch an event or run a command then also provide the stub.

If you gave the server `http.Client.Reactor` with `allow_private_ips: true` to reach a service of your own, provide `http.Client.Live` again and list that service in `HTTP_ALLOW`.

**Own account fields:** nothing to do. To let users change a registration field on `/account`, add `profile: true` to its `marrow.RegisterField`. A registration field with a unique index of your own is now answered as already registered, not with a server error.

## 1. Back up and stop

Stop the server, the `queue:work` workers and cron, then copy the database:

```bash
sqlite3 app.db ".backup 'app-before-upgrade.db'"
```

An old worker cannot read mail queued by the new server, so do not leave one running.

## 2. Copy the framework and build the command

In the Marrow folder:

```bash
blood build marrow_cli.main -o ~/.blood/bin/marrow
```

Then take `vendor/marrow/` from a new project, which leaves the framework's own tests out. This replaces any change you made inside `vendor/marrow/`:

```bash
new=$(mktemp -d) && (cd "$new" && marrow new fresh --no-lock) && rm -rf vendor/marrow && cp -R "$new/fresh/vendor/marrow" vendor/marrow
```

## 3. `workspace.blood`

In `grants`, **remove** the two lines for `tls`:

```blood
Grant { via: ["http", "tls"], caps: [.Fs] }
Grant { via: ["http", "tls.io"], caps: [.Fs, .Net] }
```

and **add** this one, which is needed on SQLite too:

```blood
Grant { source: .Blood, via: ["sql.pg", "pg"], caps: [.Clock, .Fs, .Net, .Random] }
```

Then run `blood pkg lock`. Without these, `blood check` stops at "`tls` exceeds its package.blood edge".

## 4. Your code

An app made by a later Marrow has some of this already: make only the changes it still needs.

### `routes/web.blood`

`marrow.resources` is gone, and so is `action.writes()`. Resources are now listed by name in a function `table()`, which also gives them their `auth` middleware, and `dispatch` has to run it. For an app with the resources `posts` and `comments`, add `table` and `url`, and change `web`:

```blood
/// Every resource, by name.
pub fn table() -> marrow.Routes {
    let r = marrow.Routes.new()
    r.resource("posts", "/posts", POSTS)
    r.resource("comments", "/comments", COMMENTS)
    // marrow:routes
    r
}

/// The path of a named route.
pub fn url(name: str, args: [str]) -> str { table().url(name, args) }

pub fn web(mut b: http.RouterBuilder) fails { http.RouteConflict } {
    marrow.auth_routes(mut b)?
    b.add(.Get, "/", HOME)?
    b.add(.Get, "/up", HEALTH)?
    table().register(mut b)?
}
```

Keep your own `b.add` lines in `web`. Each `marrow.resources(mut b, "/things", THINGS)?` becomes `r.resource("things", "/things", THINGS)` (a fourth argument of `true`, for uploads, stays last). **Move `// marrow:routes` into `table`**, above the final `r`.

In `dispatch`, change the signature to

```blood
pub fn dispatch(req: http.Request, mut session: marrow.Session) -> http.Response needs { sql.Db, std.sys.Clock, std.sys.Fs, std.sys.Random, std.sys.Stdio } fails { sql.Error, marrow.Abort, std.sys.IoError, std.os.Errno } {
```

and put this first in its body:

```blood
    for name in table().middleware(req.route_id()) {
        if marrow.route_middleware(req, name, mut session)? is .Some(refusal) { return refusal }
    }
```

**Do not leave the loop out.** Without it, resources you make from now on let guests create records.

Then delete each of these from `dispatch`, since `auth` now does it:

```blood
        if action.writes() && marrow.current_user(session)? is .None {
            session.flash("Sign in first.")
            return marrow.redirect("/login")
        }
```

### `app.blood`

`marrow.auth(req, mut session)` becomes `marrow.auth(req, mut session, config)`.

In the `catch` around `routes.dispatch`, add these arms above `e => ..`, which stays as it is:

```blood
                marrow.Abort { status, message, errors, .. } => marrow.abort_page(req, session, status, message, errors)
                std.sys.IoError { path, kind } => {
                    std.sys.Stdio.eprintln("request failed: file error: $kind at $path")
                    marrow.server_error()
                }
                std.os.Errno { .. } => {
                    std.sys.Stdio.eprintln("request failed: no random bytes")
                    marrow.server_error()
                }
```

### `http/handlers/`

`session.owns` is gone. In every handler file, `session.owns(record.user_id)` becomes

```blood
(session.user_id() != 0 && session.user_id() == record.user_id)
```

### `main.blood` and `tests/`

Every `sql.migrate(database.migrations())` becomes `marrow.migrate(database.migrations())`, in `main.blood` **and in every file in `tests/`**. `sql.migrate` refuses the new migrations below, because your own (101 and up) have already run, and stops with only `sql.Error`.

### Apps made after the first

- `marrow.deliver_job(job, mail_port()?, ..)` becomes `marrow.deliver_job(job, marrow.mail_config()?)`.
- If your own code calls `marrow.send_mail`, `failed_jobs`, `retry_failed` or `finish_job`, `blood check` names what to add to its `needs`. `smtp_send` now takes a `marrow.MailConfig`.

### Breaking changes

These also apply to an app made by a later Marrow than the first.

- **`APP_ENV` unset now means `production`.** On your own machine add `APP_ENV=local` to `.env`. Without it `migrate:rollback`, `db:seed` and `queue:flush` ask or need `--force`, `APP_DEBUG` shows nothing, and scheduled tasks limited to `local` do not run.
- **Turning on two-factor sign-in needs a verified email address**, and a password reset no longer turns it off. An account that already has it keeps it; if its owner is locked out, call `marrow.disable_two_factor` for that account.
- **The email address cannot be changed while two-factor sign-in is on.** The account page says to turn it off first. An account moved to another address before this, with two-factor on, still asks the owner of that address for the second step: check they are who they say, then call `marrow.disable_two_factor` for it. `SELECT id, email FROM users WHERE totp_enabled = 1 AND verified_at = 0` lists candidates.
- **`marrow.forwarded_for` gives the address without a port or brackets**, IPv4-mapped addresses as IPv4, and `"unknown"` for a value that is no address. If your proxy writes IPv6 with a port, it must use brackets.
- **`marrow.once` and `marrow.reset_password` take the app's hash cost** as their last argument, such as `config.hashing`.
- **`marrow.nested`'s body returns a `Result`**, as `marrow.transaction`'s does; `.Err` rolls that part back.
- **`marrow.cache_flexible` needs `std.sys.Random`** and fails with `std.os.Errno`: add both wherever it is called.
- **WebSockets and event streams that send an `Origin` need this site's, with the scheme of `APP_URL`.** Behind HTTPS set `APP_URL` to the `https://` address, or browsers are refused.
- **Behind a proxy that rewrites `Host`, add `forwarded: marrow.trusted_forwarded()` to the `SessionConfig`** in `main.blood`, and name `host` in `APP_TRUST_FORWARDED`. The CSRF, origin and `Referer` checks then compare with the host your proxy names (README.md, the forwarded headers).
- **Naming a route that does not exist now stops the app at start.** This covers `r.protect`, `max_body`, `without_csrf`, `cache_headers` and the public page options; add the routes before the options that name them.
- **`marrow.log_options` and `marrow.server_options` need `std.sys.Stdio`**, to name a setting they cannot read. A function of yours that lists its own `needs` and calls one must list it too.
- **To have more failures reported** (optional; the old calls still work): in `app.blood` use `marrow.auth_reported` and `marrow.auth_api_reported` in place of `marrow.auth` and `marrow.auth_api_heard`; in `main.blood` copy `report_lost` and its call in `work_background`, and the `schedule:clear-cache` branch, from `starter/main.blood`.
- **`first_or_create` and `update_or_create` no longer find a soft-deleted row** (`deleted_at`). They insert a new one, or fail with `sql.Error.UniqueViolation` where a unique index still holds the deleted one.
- **Models made earlier keep their code.** In one with `timestamps`, add `.stamped()` to the query in `query()`, so that bulk `update`, `increment` and `delete` move `updated_at`. On PostgreSQL, add `marrow.lock_row("<table>", id)?` before the first read in `patched`, `rewritten`, `quietly_rewritten` (`record.id` there), `removed`, `quietly_removed`, `revived`, `purged`, `pruned` and, in a model that holds files, `files_of`. Without it in the two `quietly_` functions, `update_quietly` and `delete_quietly` stay unlocked. A handler that keeps an uploaded file needs the same line before it reads the old name.
- **`marrow.upsert` and `marrow.update_or_create` now set `updated_at`** on a row they change, unless you give it a value, where the column holds text. A column of another type, such as Unix seconds, is left as it was.
- The `APP_KEY` rule on a server and how `main.blood` reads yes/no settings changed too: see "`.env`, `APP_KEY` and mail on a server" and "Console and settings fixes" below.

## Public pages and the page cache

For an app with public pages (`public_fixed` or `public_live` in `routes/web.blood`, as every app had since public pages came in). This is a breaking change: after step 2, `blood check` refuses until the edits below are made. Skip it for an app without public pages. **Make them in your own files**: copying `routes/web.blood` from `starter/` would replace all your routes. The examples use a resource `posts`.

Take the two new files from a new project, as in step 2:

```bash
new=$(mktemp -d) && (cd "$new" && marrow new fresh --no-lock) && cp "$new/fresh/public/marrow.js" public/marrow.js && rm -f public/account.js
```

Without `public/marrow.js` the app builds and runs, but record buttons never appear on shared pages.

### `routes/web.blood`

1. Above `// marrow:ids`, add `const CONTROLS: u32 = 4`. Use another number if a route of yours has 4.
2. In `table()`, rename the options. Keep the `if models.Post.open()` blocks around them, and `also_vary` as it is.

   | Before | After |
   | --- | --- |
   | `r.public_fixed("about")` | `r.fixed_page("about")` |
   | `r.public_live("posts.show")` | `r.data_page("posts.show")` |
   | `r.public_live("posts.index", ["q", "page"])` | `r.data_page("posts.index", .{ vary: ["q", "page"] })` |

   And above `// marrow:routes` add the part that shows the record buttons:

   ```blood
   r.personal_part("record.controls", "/_part/controls/{resource}/{id}", CONTROLS)
   ```

3. Rename `live_pages` to `data_pages`.
4. A page's `body` is now a list, and `tail` is gone: `body: x` becomes `body: [.Html(x)]`, and `body: x, tail: y` becomes `body: [.Html(x), .Html(y)]`. Do this in `fixed_pages`, `data_pages` and every handler that makes a `marrow.PublicPage`.
5. Replace `own_parts` with these three functions, keeping `// marrow:own` in `personal_parts`:

   ```blood
   pub fn shared_parts(visit: marrow.Visit) -> Option<html.Html> needs { sql.Db } fails { sql.Error } {
       .None
   }

   pub fn personal_parts(visit: marrow.Visit, viewer: marrow.Viewer) -> Option<html.Html> needs { sql.Db } fails { sql.Error } {
       if visit.route == CONTROLS && visit.param(0) == "posts" { return .Some(posts.controls(visit.number(1), viewer.user, viewer.token)?) }
       // marrow:own
       .None
   }

   pub fn page_paths(route: u32) -> Vec<Vec<str>> needs { sql.Db } fails { sql.Error } {
       []
   }
   ```

   Each line of `own_parts` for a resource, `if visit.route == POSTS + 3 { .. }`, becomes one `CONTROLS` line like the one above. For a resource with a `route_key`, load the record with `find_by_<column>(visit.param(1))` and pass its `id`. A part of your own needs its own `r.personal_part` and a `marrow.lazy` or `.Inline` where the page shows it (README.md, "Parts").
6. In `dispatch` or `answer`, `marrow.page_for` lost its last argument: `marrow.page_for(mut session, .Some(page), html.Html.empty())?` becomes `marrow.page_for(mut session, .Some(page))?`.

### `http/handlers/`, for each resource

In `show_page`, take the buttons as a last argument, and put them (or their place) between the record and its lists:

```blood
pub fn show_page(id: i64, user: Option<marrow.User>, asked: marrow.Asked, move buttons: Option<html.Html> = .None) -> Option<marrow.PublicPage> needs { sql.Db } fails { sql.Error } {
    // .. as before, then:
    let controls_place = buttons ?? marrow.lazy(routes.url("record.controls", ["posts", "$id"]))
    .Some(marrow.PublicPage { title: "Post", body: [.Html(views.posts.show(record)), .Html(controls_place), .Html(html.Html.concat(related.view_of()))], keep })
}
```

Keep `asked: marrow.Asked, move buttons:` on that one line: `make:resource` looks for it. A resource with a `route_key` passes `record.route_key()` in place of `"$id"`. `show` then gives its visitor their buttons directly, so they need no JavaScript:

```blood
pub fn show(record: models.Post, asked: marrow.Asked, mut session: marrow.Session) -> http.Response needs { sql.Db } fails { sql.Error } {
    let user = marrow.current_user(session)?
    let buttons = controls(record.id, user, session.token())?
    marrow.page_for(mut session, show_page(record.id, user, asked, .Some(buttons))?)?
}
```

### `app.blood`

1. In `layer App.Pages`, replace `live` and `own` with:

   ```blood
   fn data(visit: marrow.Visit) -> Option<marrow.PublicPage> fails { sql.Error } { routes.data_pages(visit)? }

   fn part(visit: marrow.Visit) -> Option<html.Html> fails { sql.Error } { routes.shared_parts(visit)? }

   fn personal(visit: marrow.Visit, viewer: marrow.Viewer) -> Option<html.Html> fails { sql.Error } { routes.personal_parts(visit, viewer)? }

   fn paths(route: u32) -> Vec<Vec<str>> fails { sql.Error } { routes.page_paths(route)? }
   ```

2. `marrow.PageCache.new()` becomes `marrow.PageCache.for_server(config)`.
3. Delete `let kind = table.kind(visit.route)`, and call `marrow.public_response(req, table, visit, pages, config)?`.
4. In the `catch` of `marrow.account_fragment`, put this arm above `e => ..`:

   ```blood
   std.os.Errno { .. } => {
       marrow.report_error(config, "no random bytes")
       marrow.failed(req, config, "no random bytes")
   }
   ```

5. Only for islands that send requests: copy the `/_token` branch from `starter/app.blood`.

### `main.blood`

1. Replace the body of `if command == "build" { .. }` with `build(std.os.args().contains("--require-database"), std.os.args().contains("--fast"))?` and `return`, and copy the functions `build`, `build_on_postgres`, `build_data` and `cache_limits` from `starter/main.blood`.
2. Add `build: marrow.build_identity(), page_cache: cache_limits()` to the `marrow.SessionConfig` of `serve`.
3. In `serve_app`, add `marrow.check_page_reads(routes.table())?` right after `bootstrap.boot()?`, and `marrow.BuildRefused` to the function's `fails`.

### `tests/`

A signed-in visitor's page still holds their menu, so tests of it stand. Two other things change:

- The buttons of a shared record page are no longer in its HTML. In a generated resource test, `http.call(.Get, "/posts/1", marrow.acting_as(1))` followed by `.contains("/posts/1/delete")` becomes the same check of `"/_part/controls/posts/1"`.
- A test that looks for `<link rel="prefetch" href="/about">` should look for `<meta name="marrow-prefetch" content="/about ">`.

### What behaves differently

- A page that read the database expired after 60 seconds. A `data_page` is kept until a table changes, so one that shows the time, or a value from the `cache` table, needs `.{ max_age: 60 }` or `purge` (README.md, "Public pages"). Naming its tables with `reads` keeps it longer; left out, any write rebuilds it.
- Record buttons on a shared page need JavaScript.
- Run `./app build` again: what an earlier build left in `dist/` is replaced.

## 5. `database/migrations.blood`

Under `all.append_move(marrow.service_migrations(3))`, make the list of Marrow's migrations this one, above your own. The first app has none of these lines; a later app adds those it lacks:

```blood
    all.append_move(marrow.role_migrations(5))
    all.append_move(marrow.account_migrations(6))
    all.append_move(marrow.verify_migrations(9))
    all.append_move(marrow.limit_migrations(11))
    all.append_move(marrow.feature_migrations(13))
    all.append_move(marrow.notification_migrations(14))
    all.append_move(marrow.two_factor_migrations(15))
    all.append_move(marrow.sign_in_migrations(19))
    all.append_move(marrow.workflow_migrations(20))
    all.append_move(marrow.token_migrations(21))
    all.append_move(marrow.queue_migrations(24))
    all.append_move(marrow.feature_scope_migrations(26))
    all.append_move(marrow.queue_name_migrations(27))
    all.append_move(marrow.job_timeout_migrations(28))
    all.append_move(marrow.failed_time_migrations(29))
    all.append_move(marrow.job_control_migrations(30))
    all.append_move(marrow.job_context_migrations(32))
    all.append_move(marrow.locale_migrations(33))
    all.append_move(marrow.job_index_migrations(34))
    all.append_move(marrow.limit_index_migrations(35))
    all.append_move(marrow.limit_cleanup_migrations(37))
    all.append_move(marrow.owner_index_migrations(42))
```

Some of these change tables that others make. With the earlier ones missing, `blood test` and `migrate` stop with only `sql.Error`. `marrow migrate:status` lists any that are still missing from the file. A line added later, even after the others have run, is run by the next `migrate`.

## 6. Check, migrate, start

```bash
blood check
marrow test
marrow migrate
marrow migrate:status
```

`migrate` reports how many migrations were missing: 32 for an app made by the first Marrow. Then start the server and workers again.

`migrate:rollback` undoes the highest version, which is one of **your** tables, not the upgrade, and deletes its rows. To go back, restore the backup and the old `vendor/marrow/`.

## Making new resources

- **`private` now means the owner's alone** (and admins'): another signed-in user gets a 404 and does not find the record in lists or drop-downs. Before, any signed-in user could read it; that is now `signed_in`. **Resources you already generated keep the old rule and can be read by every signed-in user.** To make one owner-only, in its model let `sees_all` return `user is .Some(found) && found.is_admin()` and `can_view` return `if marrow.owns_or_admin(user, record.user_id) { .Allow } else { .NotFound }` (behind the gate, pass that as the default of `decide`), and run its tests: one that lets a second user read a record now expects the 404. A list then reads every record and filters; for a large table copy `readable_by` and the private `listed` from a resource generated now.
- **New resources index the columns they are looked up by:** `user_id` of a private one, each `references` column, and the second column of a `make:pivot` table. Tables generated earlier have no such index, so an owner's or a parent's list reads the whole table. For each, run `marrow make:migration index_notes_by_owner`, give it `up: "CREATE INDEX notes_user_id_index ON notes(user_id, id)"` and uncomment its line in `database/migrations.blood`.
- **A new child's drop-down stops at 500 records** (and the chosen one), and its `*_choices` take the chosen value. Generated earlier, they read every parent row on each create and edit page; generate one anew in a scratch app to copy from.
- `ownerless` resources are as before: signed-in users read, admins write. `private ownerless` is now admins only.
- `--only=` and `--except=` leave actions out; see [Generated resources](README.md#generated-resources).
- `make:resource` needs `table`, `url` and the middleware loop from step 4.
- Without public pages (no `// marrow:pages` in `routes/web.blood`), new resources are built without them.
- A new resource that `references` one made before the upgrade does not compile ("no trait impl providing `fake`"), because the older model has no `fake` for the new factory to make the parent with. Add one to the older model, giving every field, for example in `models/post.blood`:

  ```blood
  pub fn Post.fake(user_id: i64, n: i64) -> Post {
      Post { id: 0, user_id, title: "title $n", body: "body $n" }
  }
  ```

- `make:resource ... api` needs `routes/api.blood` with `// marrow:api` on its own line above the final `fail marrow.Abort`. The first app has no such file, and these steps do not add the JSON API: its wiring is in a new app's `app.blood`, `routes/` and `http/middleware/`.

## Optional

A request without an `X-Request-Id` gets a new one. To stop `App.Web` drawing random bytes for each, add `let ids: marrow.RequestIds = marrow.RequestIds.new()` to its state in `app.blood` and call `ids.log_context(req)` in place of `marrow.log_context(req)`, as `starter/app.blood` does.

### Read the signed-in user once a request

`current_user` is asked by each middleware, policy and handler that needs it, and reads the database each time. To read once, add `marrow.ReadOnce` to the `provide` around `through_global` in `handle` of `app.blood`, right after `marrow.QueryLog(..)`:

```blood
provide { marrow.Logger(config.log, context.clone()), marrow.Context.Logged, marrow.Context.Live(""), marrow.QueryLog(config.log, context), marrow.ReadOnce, errors.Reporter } {
```

An app whose `handle` provides nothing wraps its body in `provide { marrow.ReadOnce } { .. }`, as `blog/app.blood` does. Provide it for one request only: around the server or a long-running job it would not see what other processes change.

### Build the route table once

An app made earlier builds and behaves as before with a newer `vendor/marrow/`. It calls `table()` several times in each request; a new app builds it once, when `App.Web` is provided, which saves some CPU. To do the same, make these edits together, as `starter/` has them:

| File | Change |
| --- | --- |
| `app.blood` | in `App.Web` add `let table: marrow.Routes = routes.table()`; pass `table` through `through_global` to `answer`, use it there in place of every `routes.table()`, and pass it to `api.handle` and `routes.dispatch` |
| `routes/web.blood` | `dispatch` and `answer` take a last argument, `built: marrow.Routes`; use `built` in place of `table()` in both, including `table().parents(..)` in the blocks `make:resource` added |
| `routes/api.blood` | `handle`, `dispatch` and `answer` take `built: marrow.Routes`; use it in place of `routes.table()` |

Keep that name: `make:resource` looks for `built: marrow.Routes` on the line of `fn answer` to write `built.parents(..)`, and writes `table().parents(..)` otherwise. `url` still calls `table()`.

Copying `dispatch` or `handle` from `starter/` for another reason brings the new argument, so make the `app.blood` edit with it.

To let jobs do what a new app's can, copy the signature of `handle` from `starter/jobs/handle.blood`. An app with a background worker also needs `work_with`, `work_background` and `record_background` from `starter/main.blood`.

For syslog sending (`LOG_SYSLOG_ADDR`), trace export (`OTEL_EXPORTER_OTLP_ENDPOINT`) and spans for jobs and commands, copy from `starter/main.blood`: `observed_console` and the two calls to it in `main`; the `shipper` thread, `std.sys.Dns` and `std.sys.TlsRoots` in `serve_app`; `work_with`, `work_background`, `record_background` and `report_keys`; and `work` and `run_job`. Without them nothing is sent and jobs and commands get no span.

For `uploads:prune`, which deletes uploaded files that no row names (README.md says when not to use it), add the `uploads:prune` branch of `console` in `starter/main.blood` to your `main.blood`.

To read `.env` once at start rather than at every lookup, add `marrow.DotEnv` to the `provide` at the top of `main` in `main.blood`, and around the loop in `work_background`, as `starter/main.blood` does. The running program then reads an edit to `.env` when it is restarted (a `queue:work` worker too). Without this, the log, server and mail settings are still read in one go each, and every other lookup reads the file again.

The steps above keep the app behaving as before, with these differences: form fields other than passwords are trimmed, and queued mail is encrypted with `APP_KEY`. Newer features (CORS, trusted hosts, public pages, `_method`, the mail settings check, request logging and so on) need their wiring copied from `starter/`; [README.md](README.md) says what each needs under "Apps made earlier".

## `key:generate` writes `.env`

`key:generate` now writes `APP_KEY` to `.env` instead of printing it. It keeps a key that is there unless given `--force`. A script that reads the key from its output must call `key:generate --show`. After copying `vendor/marrow/`, replace the `key:generate` branch in your `main.blood`, which still only prints, with:

```blood
if command == "key:generate" {
    if !marrow.key_command(std.os.args())? { fail Unconfirmed {} }
    return
}
```

`Unconfirmed` is in `starter/main.blood`; an app without it needs the struct, and its name in `main`'s `fails`.

## `.env`, `APP_KEY` and mail on a server

A development machine is one with `APP_ENV` `local`, `development` or `testing`. Every other value, and none, is a server.

- **A server does not start without an `APP_KEY` of 32 bytes or more.** In `main.blood`, delete `app_key()` and use `key: marrow.serving_key()?` in `SessionConfig`.
- **A server does not start with mail half set up**: `MAIL_HOST`, `MAIL_USERNAME` or `MAIL_PASSWORD` without `MAIL_PORT`. This needs no change in your code.
- **Mail that is not sent is printed in full only on a development machine.** A server logs the recipient and subject. Add `print_mail: marrow.developing()` to `SessionConfig` in `main.blood`, or account mail prints no link on your machine either. A test that reads a link from printed mail needs `print_mail: true`, or `APP_ENV=testing` when it calls `send_mail` itself.
- **A `.env` that cannot be read stops start-up**: unreadable, not UTF-8, or with a line that is not `NAME=value`. In `main.blood`, call `marrow.check_env_file()?` before `bootstrap.register()?`, inside the same `try`.
- `.env` lines are now read as Laravel reads them: `export NAME=value`, spaces around `=`, single quotes and a byte order mark work, `\"`, `\\`, `\$` and `\n` are escapes inside double quotes, and ` #` starts a comment after a value without quotes (quote a value that holds one). A quoted value may not run over several lines, and `$OTHER` is not expanded.
- **An `APP_KEY` in `.env` that this reads differently** (single quotes, ` #`, or an escape in double quotes) keeps working with nothing to change: `marrow.setting("APP_PREVIOUS_KEYS", ..)` also lists the old reading, so what it sealed (sessions, two-factor secrets, queued mail, encrypted columns) still opens, and new values use the key as read now. This needs `previous_keys: marrow.parse_keys(marrow.setting("APP_PREVIOUS_KEYS", ""))` in the `SessionConfig` in `main.blood`, as `starter/main.blood` has; add it if yours lacks it. Only the line the key is read from now is looked at. If an `export APP_KEY=..` or `APP_KEY = ..` line stands above an `APP_KEY=..` line, the first versions ran with the lower one, which is not listed for you: put that key in `APP_PREVIOUS_KEYS` yourself, unless it is a placeholder or has leaked. Keep the line in `.env` as it is. If you move the key to the environment or rewrite the line, first put the old text, everything after `APP_KEY=`, in double quotes in `APP_PREVIOUS_KEYS` (with a `\` before each `"` and `\` inside).
- A single-quoted key that is under 32 bytes without its quotes is still used with them. A key made under 32 bytes by a ` #` comment stops a server, which says to put double quotes around everything after `APP_KEY=`.

## Blood 0.0.30

Install it (`blood toolchain install 0.0.30`), rebuild the `marrow` command, copy the new `vendor/marrow/`, then:

1. In `workspace.blood`, set `toolchain: "0.0.30"`.
2. `blood pkg update`.
3. `blood check`, then `marrow test`. A new or newly copied app needs no other edit.

What can stop your own code:

- `std.os.from_raw` now needs `std.os.Libc`, which asks for FFI. In tests use `std.os.Fd.virtual(id)`.
- `marrow.autocomplete` now needs `std.sys.Fs` beside `std.sys.Stdio` and `std.sys.Tty`: add it to the `needs` of functions that call it, and provide a file system in their tests.
- `pub` on an `impl` or its methods is a syntax error: remove it. A `priv impl` that names only public types is refused: drop `priv`.
- Blood 0.0.29 removed or renamed several package functions (`log.OwnedRecord` is `std.log.Record`, among others). `blood rewrite --to 0.0.30 --from 0.0.28` lists and rewrites what your code uses.

Building for arm64 now needs Clang 18 or newer, or Apple Clang 17 or newer (see [DEPLOY.md](DEPLOY.md)).

## Blood 0.0.28

Install it (`blood toolchain install 0.0.28`), copy the new `vendor/marrow/` (step 2), then:

1. In `workspace.blood`, add `toolchain: "0.0.28"` above `members`. `blood` and `marrow` then use that version by themselves, whatever the default is. Put `source: .Blood,` in every `Grant`, and add `.Random` to the caps of the `["sql.sqlite", "bsqlite"]` one.
2. In `package.blood`, add `.Random` to the caps of `sql.sqlite`, and add `Dep { name: "tls", source: .Blood, caps: [.Fs] }`. If `main.blood` uses `sql.pg`, also add `Dep { name: "crypto", source: .Blood }`; an app made by `marrow new` does, even one that runs on SQLite.
3. `blood pkg update`.
4. In `main.blood`, provide `tls.Unaudited` before `http.Client.Live`, and if `main.blood` uses `sql.pg`, `crypto.Unaudited` as well: `provide { std.sys.Host, std.tasks.PoolTasks, http.DnsLookup, tls.Unaudited, crypto.Unaudited, http.Client.Live, marrow.Events.Live } {`. These are the same pure-Blood implementations Blood used before without being asked; neither is audited. `tls.awslc` and `crypto.awslc` are the native alternatives.
5. Add `tls.Tls` to every `needs` that names `std.sys.TlsRoots` (`serve_app`, `work`, `run_console`, `scheduled_failed` and the like in `main.blood`, and your own). If `main.blood` uses `sql.pg`, also add `crypto.Crypto` to the `needs` of `build` and `build_on_postgres`. `blood check` names any others.
6. In tests, provide `std.sys.Random.Fixed` before `sql.sqlite.Memory` where nothing else provides randomness, and `tls.Unaudited` wherever mail, outgoing HTTP or PostgreSQL is used, and `crypto.Unaudited` too where a test uses `sql.pg`.
7. `http.serve_file` now answers 404 for names that start with a dot. Marrow's own file helpers behave as before. Where your code calls `http.serve_file` itself, pass `http.FileOptions { dotfiles: .WellKnown }` to keep serving `.well-known`.

Passwords, sessions and encrypted values need no change: Argon2id stays at 64 MiB and 4 passes.

## PostgreSQL

The first Marrow had only SQLite. README.md, "PostgreSQL", says how to switch an app; Marrow has no tool that moves existing rows from SQLite.

A later app already on PostgreSQL: `create_table` now puts `.unique(..)` after all the columns, so that SQLite takes it. If a migration **that has run** calls `.unique(..)` before a column or `.id()`, its SQL no longer matches what was recorded, and `migrate` and `serve` stop with `sql.Error` (`MigrationMismatch`). Keep the old SQL. **Before step 2**, print it by putting this first inside `main`'s `provide { std.sys.Host }`, then running `blood run -- migrate:status` (use your migration's name):

```blood
std.sys.Stdio.eprintln(migrations.create_gadgets().up)
```

Remove the line, and replace that migration's `up: marrow.create_table(..)...build()` with the printed text as a string, exactly: `up: r#"CREATE TABLE ..."#`.

## Console and settings fixes

Copying `vendor/marrow/` gives some of these. The rest are in `main.blood`, which is yours: copy them from `starter/main.blood`.

- **A mistyped command** such as `migrate:statsu` applied pending migrations and exited 0. In `main.blood`, add `UnknownCommand`, `listed` and `unknown`, use them in the last branch of `console` before `migrate_from_schema`, and add the error to the `fails` of `console`, `observed_console` and `main`. **Each command of your own then needs its line in `commands.list()`**, as `make:command` writes.
- **A bad `days` in `token:create`** (`30d`, `-1`) made a token with full access that never expired. Copy `token_days`, `BadArgument` and the `token:create` branch. Then look for such tokens: `SELECT id, user_id, name FROM api_tokens WHERE expires = 0`. An unknown email or a missing name now also fails, in `user:admin`, `user:role`, `token:*` and `feature:*`.
- **`APP_HTTPS=1` or `yes` left the session cookie without `Secure`**, and `APP_TRUST_PROXY=1` left proxy trust off. Copy `flag` and use it for `APP_HTTPS`, `APP_TRUST_PROXY` and `LOG_REQUESTS`; a value that is no yes or no now stops the app. Check what yours are set to: a `1` that did nothing starts to count.
- **A database error in one scheduled task** ended the whole `schedule:run`. Copy `run_schedule` and `scheduled_failed`.
- **`--help` after one of your own commands** now prints its line from `commands.list()` and does not run it. If a command writes its own help with `marrow.signature`, name it: `marrow.help_for(std.os.args(), commands.list(), ["report:send"])`.
- A task whose `cron` or window cannot be read is now named on stderr by `schedule:run`.
- `.gitignore`: add `/app` and `/dist/`, and `.env` and `*.db*` if you started from `blog/`.
- An app copied from `blog/`: add `hashing: marrow.hash_cost()` to the `SessionConfig`, or `ARGON_MEMORY` and `ARGON_TIME` are ignored.

## Negative numbers in typed input

An `i64` field of a `@derive(marrow.Input)` struct now takes negative numbers; before, it refused them unless the field said otherwise. Add `@marrow.Input(min: 0)` to a field that must not be negative, such as a quantity or an amount, and check command arguments read the same way. A field with a `min` of its own is unchanged, and one with only a `max` now needs `min: 0` as well.

## Commands that fail, and senders

Nothing needs changing: `send_mail` takes its delay as an optional third argument, and existing `notifications_for(id)` calls still get the latest 50.

Queued mail is now printed by `queue:work` when `MAIL_PORT` is 0, so `marrow.deliver_job` needs `std.sys.Stdio`; add it where `blood check` asks, if code of your own calls it.

For a command of your own to fail with `marrow.CommandFailed`:

- add it to the `fails` of `run` in `console/commands.blood` (and in `bootstrap/providers.blood`, for packages' commands), and of `main`, `observed_console` and `console` in `main.blood`;
- copy `run_console` from `starter/main.blood`, and call it where `main` calls `observed_console`.

## Password hashing cost

New passwords are hashed with Argon2id at 64 MiB and 4 passes (before: 19 MiB and 2). This applies to any app once it has the new `vendor/marrow/`; nothing needs to change in your code, and there is no migration.

- Stored hashes still sign in, and each is replaced the next time its owner signs in by the form or `POST /api/tokens`.
- A hash now takes roughly ten times as long, so a server signs in far fewer people a second. Each takes 64 MiB while it runs. `PASSWORD_HASHES`, the number at once, is now by default one per CPU but at most 512 MiB in all (8). Check that the server has the memory.
- A value of your own in `ARGON_MEMORY` or `ARGON_TIME` is still used, even where it is now below the default. Remove it unless you mean it.
- An empty password is now refused by `once`, `auth.basic`, sign-in and password confirmation without being checked, even against a hash of an empty password.
- `marrow.needs_rehash` is now true for any cost other than the one asked for, not only a lower one, and for a string that is not a hash it can read.
- **A JSON body nested more than 64 levels deep is a 422**, and **password requests beyond a few waiting ones are a 503** with `Retry-After`; a client that signs in many times at once should retry. One client address behind your proxy (`APP_TRUST_PROXY`), or one signed-in browser, now holds at most 2 such requests at once, and a sign-in also sets a `marrow_device` cookie (see [Serving](README.md#serving)).
- To keep the old cost, set `ARGON_MEMORY=19456` and `ARGON_TIME=2`. Going back to the old `vendor/marrow/` also works: it reads the new hashes.
- A test build is slow at hashing: about a second a hash at the new cost, against a 30 second limit per test. `marrow.testing_config()` now hashes at the old cost; in tests, also pass `marrow.testing_cost()` to `marrow.hash_password`.

## Stopping while starting

A SIGTERM sent after "warmed" but before the server listens ends the process without a drain, and on Linux the background threads started in `serve_app` can take the signal that way at any time. In `main.blood`, in `serve_app`, add `let signals = marrow.stop_signals()?` just after `bootstrap.boot()?` and pass `.Some(signals)` as the last argument of `marrow.serve_ticking` (or of `marrow.serve` or `marrow.serve_broadcasting`).

## Servers started together

On a new SQLite file, servers started at the same moment could all stop after five seconds with `Error.Busy`. In `main.blood`, in the `serve` branch, copy the two lines with `marrow.start_again` from `starter/main.blood` to just before the `provide` block that migrates.

## `make:event` and `make:listener`

They write above four comments in `events/listeners.blood`: `// marrow:events` as the last line of `enum Event`, `// marrow:listeners` as the last of the `match` in `listeners`, `// marrow:listen` before the `abort` in `listen`, and `// marrow:list` in `list`, which builds its rows with `all.push`. Copy those from `starter/events/listeners.blood`; its `list` also shows the listeners of sign-ins.

## Security fixes

- **`session.login` is gone.** A sign-in it made was never recorded, so signing out and "Sign out everywhere else" left a copy of its cookie signed in. Call `marrow.sign_in(req, mut session, user, version, remember)` instead. Cookies `login` already made keep working until they expire; `marrow.sign_out_others` or a password change ends them.
- **An `https://` `APP_URL` without `APP_HTTPS` sent the session cookie without `Secure`.** In `main.blood`, use `flag("APP_HTTPS", marrow.served_over_https())`, as `starter/main.blood` does. An `APP_HTTPS=false` you have set stays off.
- An account can change its email address three times an hour. Nothing to change.
- "Send it again" mails a verification link three times an hour, and a NUL character in a request is a 400. Nothing to change beyond the new `vendor/marrow`.
- **A private resource mounted under a parent told guests which records exist.** In `routes/web.blood`, in each resource's dispatch, before `placed` (and before `id_for_route`, where there is one), add `marrow.access_if(!models.Photo.sees_none(marrow.current_user(session)?)).authorize()?`. Replace the two `r.protect("photos.index", "auth")` and `r.protect("photos.show", "auth")` lines of its guest block with `r.protect_reads("photos", "auth")`, which also lets the app start when you leave one of those pages out. A public resource's `r.data_page` lines and a file resource's `r.max_body` lines take `if r.routed("photos.show")` and the like for the same reason.

## Flags switched off

`feature:off` now overrides stored per-scope values and resolvers. A flag that an app switched off earlier, and gave to some users with `activate_feature`, is off for them too: run `feature:on name` or `feature:purge name`.

## Middleware that changes the request, and `queue:work --concurrency`

Both are opt-in: an app keeps working as it is, and its `main.blood` goes on refusing the new flags.

- For `marrow.set_input` and `marrow.set_header` in route middleware: give `run` in `http/middleware/app.blood`, `dispatch` in `routes/web.blood` and `handle` and `dispatch` in `routes/api.blood` `mut req: http.Request`, pass `mut req` to them (in `app.blood` too), and copy the `marrow.received` and `marrow.restore` lines at the top of each `dispatch` from `starter/`.
- For `queue:work --concurrency` and `--connection`: copy `queue_process`, `beside`, `queued`, `work`, `work_next`, `work_lanes`, `lane_with`, `lane` and `run_job`, and the `queue:work` and `queue:run` branches, from `starter/main.blood`. Add `marrow.Connections` where `blood check` asks and `crypto.Crypto` to `run_console`, `observed_console` and `console`.
- For a worker that waits out a busy database: copy `open_pool`, `busy_wait`, `work_next`, `lane`, the `open_url` and `sqlite.Open` calls in `main` and `queue_process` from `starter/main.blood`; add `Dep { name: "pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }` to `package.blood`, remove the `Grant` with `via: ["sql.pg", "pg"]` from `workspace.blood`, and run `blood pkg lock`.

## A group's `/` route

It answers both `/prefix` and `/prefix/`. An app that also declares `/prefix/` itself, beside such a group, now has two routes for one path and does not start: remove one.

## Links without the route table

`routes.url(..)` builds the route table on every call. Apps made now have `make:resource` and `route:urls` write typed URL functions that hold the path itself, and their views call them. An app made earlier gains nothing by copying a newer `vendor/marrow/`: its views and handlers still call `routes.url`, as hand-written ones may. To speed up a list, call `routes.posts_show_url(id)` there and write that function with the path, or delete `routes/urls.blood` and run `marrow route:urls` again, with no hand-written function of the same name. Change the written paths when you move a route; the tests beside them say which.

## Listeners inside a transaction

A `marrow.listener` now waits for the transaction around the dispatch to commit, as in Laravel Rust; before, it ran at once. Nothing changes outside a transaction, or for queued listeners. Where your code dispatches inside a transaction, `events.dispatch` now fails with `sql.Error.Transaction` if the event has a `marrow.listener`. It cannot hold the listener there, so it refuses. For each such place, do one of these:

- In `marrow.transaction`: copy `dispatch_in` and `run_held` from `starter/events/listeners.blood`, call `events.dispatch_in(mut work, event)`, and give the payloads named `marrow.LISTENER_JOB` to `events.run_held` in the transaction's last closure. A closure that leaves them out runs nothing for them, so check every transaction that dispatches.
- In `sql.tx_write`: dispatch after it returns.
- To keep the old behaviour: name the listener with `marrow.at_dispatch_listener`.

## Files to check after `require_sign_in`, and `.gitignore`

- **`.gitignore` left part of Marrow out of the repository.** Its line `storage/` also matched `vendor/marrow/storage/`, so a fresh clone did not build. Change it to `/storage/`, then `git add vendor/marrow/storage` and commit.
- **A closed app's public pages were written for the proxy.** With `require_sign_in`, `marrow build` put fixed pages in `dist/static/` although guests may not open them, and a proxy serving that folder handed them to anyone. Copy in the newer `vendor/marrow/` and build again, which removes those files.

## Sending mail without the queue, and from the background queue

`marrow.send_mail(mail, false)` only printed the message. It now sends it through the configured mailer before it returns, and fails with `marrow.MailNotSent` when it could not; it still prints when `MAIL_PORT` is unset, or with `MAIL_MAILER=log`. A development machine with a real server in `.env` therefore now sends that mail.

An app that never calls `marrow.send_mail` compiles unchanged. One that does, with either value of `queued`, needs:

- `marrow.Mailer` in the `needs`, and `marrow.MailNotSent` in the `fails`, of each function that calls it and of those calling them. Code that only queues can call `marrow.queue_mail(mail, marrow.JobOptions {})` instead and changes nothing.
- A provider in `main.blood`, as `starter/main.blood` has: `marrow.Mailer.Configured(marrow.mail_settings())` beside `App.Web(config)` in `serve_app`, in the `provide` of `run_job` and of `record_background`, and around `run_own` in `console` for commands of your own.
- For handlers: `marrow.Mailer` in the `needs` of `App.Web`, `through_global` and `answer` in `app.blood`, with the `marrow.MailNotSent` arm beside the other arms around `routes.dispatch`; and in `dispatch` and `answer` in `routes/web.blood`, with `marrow.MailNotSent` in their `fails`.
- For jobs: the same in `handle` and `run_named` in `jobs/handle.blood`, with the `marrow.MailNotSent` arm of `starter/jobs/handle.blood`.
- In tests: `marrow.Mailer.Log` in the `provide` that has `App.Web` (the `make:` commands add it) or that calls `send_mail` or `jobs.handle`.

For `serve` to send the mail and notifications on `marrow.BACKGROUND_QUEUE`, which it used to fail, copy `work_with`, `work_background` and `record_background` from `starter/main.blood`: they call `marrow.deliver_background_job` before `marrow.refuse_background`, and need the network services. Mail on any other queue still needs `queue:work`.

For `MAIL_MAILER=log` to print account mail in full, set `print_mail: marrow.mail_config()?.print_text` in the `marrow.SessionConfig` of `main.blood`.
