# A Marrow app

This app has no accounts: nobody signs up or in (`r.without_accounts()` in `routes/web.blood`). Add resources with `anyone`, so that every visitor may write to them.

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
| `marrow make:resource comment author:string body:text anyone` | add a model, pages, routes and tests |
| `marrow build` | release binary `./app` with its islands and public pages (several minutes) |
| `marrow <name>` | any command of this app: `marrow list` names them |
| `marrow help` | every command, grouped |

`marrow` is built once from the Marrow repository (see its `README.md`, which also documents the framework). The `blood` commands keep working too.

`marrow new` wrote a random `APP_KEY` to `.env`, so sessions survive restarts. On another machine, `marrow key:generate` writes one.

To put the app online, see `DEPLOY.md` in the Marrow repository.

- `routes/web.blood`: named URL patterns and which handler answers each (`/up` is the health check); build paths with `routes.url(name, args)`
- `routes/api.blood`: the JSON API under `/api/`; its routes are open, as bearer tokens belong to accounts
- `http/middleware/app.blood`: checks that run before a route
- `http/errors.blood`: error pages
- `http/abilities.blood`: named abilities, which the policies of models ask
- `http/handlers/`: one module per resource. To send mail from a handler, queue a job: see "Using more in a handler" in Marrow's README
- `models/`: table structs, queries, validation
- `database/migrations.blood`: the list of migrations
- `database/seeders.blood`: what `db:seed` runs
- `bootstrap/`, `configuration/`: what is set up at start, and typed settings
- `tests/`: the app's tests
- `resources/views/`: one module per resource
- `vendor/marrow/`: the framework
- `public/`: files served as they are
- public pages: the home page and the lists and record pages of generated resources are built once and served to everyone, with each visitor's message and buttons added per request. Opt in your own with `r.fixed_page(name)` or `r.data_page(name, .{ reads: ["posts"] })` (the tables it reads) in `routes/web.blood`; `marrow build` prebuilds the fixed ones into `dist/`
- `islands/`: WebAssembly islands, from `marrow make:island <name>`
- `jobs/handle.blood`: queued jobs
- `events/listeners.blood`: the app's events and who listens to them
- `console/schedule.blood`, `console/commands.blood`: scheduled work and your own commands

Other commands: `marrow migrate:status`, `migrate:rollback [--step=N]`, `migrate:refresh --force`, `db:seed [name]`, `queue:work`, `queue:drain`, `schedule:run`, `schedule:list`. `marrow help <command>` says what one takes. On a server there is no `marrow`: the binary takes the same names, as `./app migrate`.

`APP_ENV` unset counts as `production`, where `db:seed`, `migrate:rollback` and `queue:flush` ask or need `--force`. `marrow new` wrote `APP_ENV=local` to `.env`, which git ignores: add that line again on another development machine, and never on a server.

Add a resource with `marrow make:resource comment author:string body:text rating:integer anyone`. Use `post:references` to point at another resource, add `cursor` to page its list by cursor and `soft_deletes` to keep deleted rows. Models have `factory(count)` for tests and seeders.

Settings come from the environment or `.env`: `APP_KEY`, `APP_PORT`, `APP_HTTPS` (unset, on when `APP_URL` starts with `https://`), `APP_TRUST_PROXY` (behind your own proxy, limits sign-in forms by client address), `HSTS_MAX_AGE` (off unless set), `DB_PATH`, `HTTP_ALLOW` (your own services that handlers may call, such as `http://127.0.0.1:4100`; other outgoing requests go to public HTTPS only). SQLite is used unless `DB_CONNECTION=pgsql` and `DB_URL=postgres://user:password@host:5432/database` are set. Each generated model has a policy (`can_view`, `can_create`, `can_change`, `can_delete`); with `anyone` they all allow every visitor, so put your rules there. CSRF tokens are asked of every write.

To add accounts later: remove `r.without_accounts()` from `routes/web.blood` and put `marrow.auth_routes(mut b)?` in place of `marrow.broadcast_routes(mut b)?` in `web`. The users' table is migrated already.
