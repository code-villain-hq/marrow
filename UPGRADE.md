# Upgrading an app

An app keeps its own copy of the framework in `vendor/marrow/`, so nothing changes until you copy in a newer one. These steps take an app made by the first Marrow (resources on SQLite) to the current one. Accounts, records, signed-in sessions, two-factor sign-in, recovery codes, API tokens, reset links and queued mail carry over. **Keep the same `APP_KEY`.**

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
new=$(mktemp -d) && (cd "$new" && marrow new fresh) && rm -rf vendor/marrow && cp -R "$new/fresh/vendor/marrow" vendor/marrow
```

## 3. `workspace.blood`

In `grants`, **remove** the two lines for `tls`:

```blood
Grant { via: ["http", "tls"], caps: [.Fs] }
Grant { via: ["http", "tls.io"], caps: [.Fs, .Net] }
```

and **add** this one, which is needed on SQLite too:

```blood
Grant { via: ["sql.pg", "pg"], caps: [.Clock, .Fs, .Net, .Random] }
```

Then run `blood pkg lock`. Without these, `blood check` stops at "`tls` exceeds its package.blood edge".

## 4. Your code

| File | Change |
| --- | --- |
| `http/middleware/app.blood` | add `std.sys.Clock` to the `needs` of `run`, if it is not there |
| `routes/web.blood` | add `std.sys.Clock` to the `needs` of `dispatch`, if it is not there |
| `main.blood` | `marrow.deliver_job(job, mail_port()?, ..)` becomes `marrow.deliver_job(job, marrow.mail_config()?)` |
| `main.blood` | every `sql.migrate(database.migrations())` becomes `marrow.migrate(database.migrations())` |

**Do not skip the last one.** `sql.migrate` refuses the new migrations below, because your own (101 and up) have already run, and stops with only `sql.Error`.

If your own code calls `marrow.send_mail`, `failed_jobs`, `retry_failed` or `finish_job`, `blood check` names what to add to its `needs`. `smtp_send` now takes a `marrow.MailConfig`.

### Breaking changes

These also apply to an app made by a later Marrow than the first.

- **`APP_ENV` unset now means `production`.** On your own machine add `APP_ENV=local` to `.env`. Without it `migrate:rollback`, `db:seed` and `queue:flush` ask or need `--force`, `APP_DEBUG` shows nothing, and scheduled tasks limited to `local` do not run.
- **Turning on two-factor sign-in needs a verified email address**, and a password reset no longer turns it off. An account that already has it keeps it; if its owner is locked out, call `marrow.disable_two_factor` for that account.
- **`marrow.once` and `marrow.reset_password` take the app's hash cost** as their last argument, such as `config.hashing`.
- **`marrow.nested`'s body returns a `Result`**, as `marrow.transaction`'s does; `.Err` rolls that part back.
- **`marrow.cache_flexible` needs `std.sys.Random`** and fails with `std.os.Errno`: add both wherever it is called.
- **WebSockets and event streams that send an `Origin` need this site's, with the scheme of `APP_URL`.** Behind HTTPS set `APP_URL` to the `https://` address, or browsers are refused.
- **Behind a proxy that rewrites `Host`, add `forwarded: marrow.trusted_forwarded()` to the `SessionConfig`** in `main.blood`, and name `host` in `APP_TRUST_FORWARDED`. The CSRF, origin and `Referer` checks then compare with the host your proxy names (README.md, the forwarded headers).
- **Naming a route that does not exist now stops the app at start.** This covers `r.protect`, `max_body`, `without_csrf`, `cache_headers` and the `public_*` options; add the routes before the options that name them.

## 5. `database/migrations.blood`

Add these after `marrow.workflow_migrations(20)`, above your own:

```blood
all.append_move(marrow.token_migrations(21))
all.append_move(marrow.queue_migrations(24))
all.append_move(marrow.feature_scope_migrations(26))
all.append_move(marrow.queue_name_migrations(27))
all.append_move(marrow.job_timeout_migrations(28))
all.append_move(marrow.failed_time_migrations(29))
all.append_move(marrow.job_control_migrations(30))
all.append_move(marrow.job_context_migrations(32))
all.append_move(marrow.locale_migrations(33))
```

`blood run -- migrate:status` lists any that are still missing from the file. If one is, the app builds and pages work, but API requests and the queue fail with `Error.Usage`. A line added later, even after the others have run, is run by the next `migrate`.

## 6. Check, migrate, start

```bash
blood check
blood test
blood run -- migrate
blood run -- migrate:status
```

`migrate` reports how many migrations were missing: 13 for an app made by the first Marrow. Then start the server and workers again.

`migrate:rollback` undoes the highest version, which is one of **your** tables, not the upgrade, and deletes its rows. To go back, restore the backup and the old `vendor/marrow/`.

## Making new resources

- Add `// marrow:api` to `routes/api.blood`, on its own line above the final `fail marrow.Abort`, before using `make:resource ... api`.
- Without public pages (no `// marrow:pages` in `routes/web.blood`), new resources are built without them.
- A new resource that `references` one made before the upgrade has a factory test that fails (two if the new resource has file columns), because the older model has no `factory` to make the parent with. Add a `factory` to the older model, copied from a new one, or edit the test.

## Optional

A request without an `X-Request-Id` gets a new one. To stop `App.Web` drawing random bytes for each, add `let ids: marrow.RequestIds = marrow.RequestIds.new()` to its state in `app.blood` and call `ids.log_context(req)` in place of `marrow.log_context(req)`, as `starter/app.blood` does.

### Build the route table once

An app made earlier builds and behaves as before with a newer `vendor/marrow/`. It calls `table()` several times in each request; a new app builds it once, when `App.Web` is provided, which saves some CPU. To do the same, make these edits together, as `starter/` has them:

| File | Change |
| --- | --- |
| `app.blood` | in `App.Web` add `let table: marrow.Routes = routes.table()`; pass `table` through `through_global` to `answer`, use it there in place of every `routes.table()`, and pass it to `api.handle` and `routes.dispatch` |
| `routes/web.blood` | `dispatch` and `answer` take a last argument, `built: marrow.Routes`; use `built` in place of `table()` in both, including `table().parents(..)` in the blocks `make:resource` added |
| `routes/api.blood` | `handle`, `dispatch` and `answer` take `built: marrow.Routes`; use it in place of `routes.table()` |

Keep that name: `make:resource` looks for `built: marrow.Routes` on the line of `fn answer` to write `built.parents(..)`, and writes `table().parents(..)` otherwise. `url` still calls `table()`.

Copying `dispatch` or `handle` from `starter/` for another reason brings the new argument, so make the `app.blood` edit with it.

To let handlers and jobs do what a new app's can, copy the `needs` and `fails` of `dispatch` and `answer` from `starter/routes/web.blood`, the `IoError` and `Errno` arms from `starter/app.blood`, and the signature of `handle` from `starter/jobs/handle.blood`. An app with a background worker also needs `work_with`, `work_background` and `record_background` from `starter/main.blood`.

For syslog sending (`LOG_SYSLOG_ADDR`), trace export (`OTEL_EXPORTER_OTLP_ENDPOINT`) and spans for jobs and commands, copy from `starter/main.blood`: `observed_console` and the two calls to it in `main`; the `shipper` thread, `std.sys.Dns` and `std.sys.TlsRoots` in `serve_app`; `work_with`, `work_background`, `record_background` and `report_keys`; and `work` and `run_job`. Without them nothing is sent and jobs and commands get no span.

For `uploads:prune`, which deletes uploaded files that no row names (README.md says when not to use it), add the `uploads:prune` branch of `console` in `starter/main.blood` to your `main.blood`.

The steps above keep the app behaving as before, with these differences: form fields other than passwords are trimmed, and queued mail is encrypted with `APP_KEY`. Newer features (CORS, trusted hosts, public pages, `_method`, the mail settings check, request logging and so on) need their wiring copied from `starter/`; [README.md](README.md) says what each needs under "Apps made earlier".

## PostgreSQL

The first Marrow had only SQLite. README.md, "PostgreSQL", says how to switch an app; Marrow has no tool that moves existing rows from SQLite.

## Negative numbers in typed input

An `i64` field of a `@derive(marrow.Input)` struct now takes negative numbers; before, it refused them unless the field said otherwise. Add `@marrow.Input(min: 0)` to a field that must not be negative, such as a quantity or an amount, and check command arguments read the same way. A field with a `min` of its own is unchanged, and one with only a `max` now needs `min: 0` as well.

## Password hashing cost

New passwords are hashed with Argon2id at 64 MiB and 4 passes (before: 19 MiB and 2). This applies to any app once it has the new `vendor/marrow/`; nothing needs to change in your code, and there is no migration.

- Stored hashes still sign in, and each is replaced the next time its owner signs in by the form or `POST /api/tokens`.
- A hash now takes roughly ten times as long, so a server signs in far fewer people a second. Each takes 64 MiB while it runs. `PASSWORD_HASHES`, the number at once, is now by default one per CPU but at most 512 MiB in all (8). Check that the server has the memory.
- A value of your own in `ARGON_MEMORY` or `ARGON_TIME` is still used, even where it is now below the default. Remove it unless you mean it.
- An empty password is now refused by `once`, `auth.basic`, sign-in and password confirmation without being checked, even against a hash of an empty password.
- `marrow.needs_rehash` is now true for any cost other than the one asked for, not only a lower one, and for a string that is not a hash it can read.
- To keep the old cost, set `ARGON_MEMORY=19456` and `ARGON_TIME=2`. Going back to the old `vendor/marrow/` also works: it reads the new hashes.
- A test build is slow at hashing: about a second a hash at the new cost, against a 30 second limit per test. `marrow.testing_config()` now hashes at the old cost; in tests, also pass `marrow.testing_cost()` to `marrow.hash_password`.
