# A Marrow app

Needs Blood 0.0.30 (`blood toolchain install 0.0.30`). `workspace.blood` names it, so `blood` switches to it by itself; other versions may not build it.

Run these in this folder:

```bash
marrow dev
```

Then open http://localhost:3000. `marrow dev` runs the server and queue worker, and rebuilds and restarts them when you change the source. The first build takes a few minutes; later ones are quicker.

| Command | What it does |
|---|---|
| `marrow dev` | run the app, rebuilding as you edit |
| `marrow test` | run the tests (`marrow test -k register` for those whose name holds the word) |
| `marrow migrate` | apply new migrations (`dev` does this itself) |
| `marrow make:resource comment author:string body:text` | add a model, pages, routes and tests |
| `marrow build` | release binary `./app` with its islands and public pages (several minutes) |
| `marrow <name>` | any command of this app: `marrow list` names them |
| `marrow help` | every command, grouped |

`marrow` is built once from the Marrow repository (see its `README.md`, which also documents the framework). The `blood` commands keep working too.

`marrow new` wrote a random `APP_KEY` to `.env`, so sessions survive restarts. On another machine, `marrow key:generate` writes one.

Until `MAIL_PORT` is set, mail is not sent but printed in the terminal: look there for the link that verifies an address or resets a password. `marrow dev` does not run the scheduler: scheduled tasks (such as pruning API tokens) need `marrow schedule:work` beside it, or `schedule:run` from cron once a minute. To put the app online, see `DEPLOY.md` in the Marrow repository.

## The basics

| To | Do |
|---|---|
| add a page for signed-in users | `marrow make:route notes.show '/notes/{id:integer}' --auth` |
| make part of a page answer at once, and save | `marrow make:island counter --sync`, then change the files it wrote |
| push events to open pages | `marrow install:broadcasting`, then `marrow.broadcast_private("users.7", "changed", "{}")?` (needs `sql.Db` and `std.sys.Clock`; turn `marrow.BroadcastRefused` into a `marrow.Abort`) |
| read your own SQL | `@derive(sql.Row)` a struct, then `sql"SELECT .. WHERE id = $id".query_as<Row>()?` |
| answer JSON | `http.Response.json(200, value)`: the value itself, not `std.json.encode(value)`, which would be encoded twice |
| write markup | `html"<p>$name</p>"` on one line, or `html""" """` with the text starting on the next |

To add a column to a generated resource: `marrow make:migration add_pages_to_books pages:integer:default=0`, then name it wherever the model (struct, `INSERT`, `UPDATE`, `dirty`, `patched`, `validate`, `from_form`, `fill`, `fake`), the handler (`FIELDS` and the two `views..form` calls), the views and the tests name the other columns.

The framework's full documentation is the [Marrow README](https://github.com/code-villain-hq/marrow#readme).

## Layout

- `routes/web.blood`: named URL patterns and which handler answers each (`/up` is the health check); build paths with `routes.url(name, args)`
- `routes/api.blood`: the JSON API under `/api/`; a route asks for a bearer token with the `token` middleware (see the `api` group in `routes/web.blood`), and `scope:<name>` to limit which tokens may; users manage theirs at `/tokens`, and apps get one from `POST /api/tokens`
- `http/middleware/app.blood`: checks that run before a route
- `http/errors.blood`: error pages
- `http/abilities.blood`: named abilities for `can:` middleware
- `http/handlers/`: one module per resource. To send mail from a handler, call `marrow.send_mail`: see "Using more in a handler" in Marrow's README
- `models/`: table structs, queries, validation
- `database/migrations.blood`: the list of migrations
- `database/seeders.blood`: what `db:seed` runs
- `bootstrap/`, `configuration/`: what is set up at start, and typed settings
- `tests/`: the app's tests
- `resources/views/`: one module per resource
- `vendor/marrow/`: the framework
- `public/`: files served as they are
- public pages: the home page and the lists and record pages of generated resources are built once and served to everyone, with each visitor's menu, message and owner buttons added per request. Opt in your own with `r.fixed_page(name)` or `r.data_page(name, .{ reads: ["posts"] })` (the tables it reads) in `routes/web.blood`; `marrow build` prebuilds the fixed ones into `dist/`
- `islands/`: WebAssembly islands, from `marrow make:island <name>`
- `jobs/handle.blood`: queued jobs
- `events/listeners.blood`: the app's events and who listens to them
- `console/schedule.blood`, `console/commands.blood`: scheduled work and your own commands

Other commands: `marrow migrate:status`, `migrate:rollback [--step=N]`, `migrate:refresh --force`, `db:seed [name]`, `queue:work`, `queue:drain`, `schedule:run`, `schedule:list`, `token:create`, `token:revoke`, `token:prune`. `marrow help <command>` says what one takes. On a server there is no `marrow`: the binary takes the same names, as `./app migrate`.

`APP_ENV` unset counts as `production`, where `db:seed`, `migrate:rollback` and `queue:flush` ask or need `--force`. `marrow new` wrote `APP_ENV=local` to `.env`, which git ignores: add that line again on another development machine, and never on a server.

Add a resource with `marrow make:resource comment author:string body:text rating:integer`. Use `post:references` to point at another resource, add `cursor` to page its list by cursor and `soft_deletes` to keep deleted rows. Models have `factory(count, user_id)` for tests and seeders.

Settings come from the environment or `.env`: `APP_KEY`, `APP_PORT`, `APP_HTTPS` (unset, on when `APP_URL` starts with `https://`), `APP_TRUST_PROXY` (behind your own proxy, limits sign-in forms by client address), `HSTS_MAX_AGE` (off unless set), `DB_PATH`, `HTTP_ALLOW` (your own services that handlers may call, such as `http://127.0.0.1:4100`; other outgoing requests go to public HTTPS only). SQLite is used unless `DB_CONNECTION=pgsql` and `DB_URL=postgres://user:password@host:5432/database` are set. Guests can read resources; signing in (`/register`) is needed to change them, and only a record's owner or an admin can change it (`marrow user:admin <email>`). Each generated model has a policy (`can_view`, `can_create`, `can_change`, `can_delete`); before `can_view` refuses anyone, make the model's `open()` return false so its pages are no longer shared.
