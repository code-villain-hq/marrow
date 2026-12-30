# A Marrow app

Needs Blood 0.0.26 (`blood toolchain install 0.0.26`, then `blood toolchain default 0.0.26`); other versions may not build it.

```bash
blood pkg lock
```

```bash
blood test
```

```bash
blood run
```

`marrow dev` runs the server and queue worker instead, and rebuilds and restarts them when you change the source.

Then open http://localhost:3000. To keep sessions across restarts, make a key with `blood run -- key:generate` and add it to `.env` as `APP_KEY=...`.

Until `MAIL_PORT` is set, mail is not sent but printed in the terminal: look there for the link that verifies an address or resets a password. With the server alone (`blood run`), queued jobs need `blood run -- queue:work`; scheduled tasks (such as pruning API tokens) need `blood run -- schedule:work`, or `schedule:run` from cron once a minute. To put the app online, see `DEPLOY.md` in the Marrow repository; its `README.md` documents the framework.

- `routes/web.blood`: named URL patterns and which handler answers each (`/up` is the health check); build paths with `routes.url(name, args)`
- `routes/api.blood`: the JSON API under `/api/`; a route asks for a bearer token with the `token` middleware (see the `api` group in `routes/web.blood`), and `scope:<name>` to limit which tokens may; users manage theirs at `/tokens`, and apps get one from `POST /api/tokens`
- `http/middleware/app.blood`: checks that run before a route
- `http/errors.blood`: error pages
- `http/abilities.blood`: named abilities for `can:` middleware
- `http/handlers/`: one module per resource
- `models/`: table structs, queries, validation
- `database/migrations.blood`: the list of migrations
- `database/seeders.blood`: what `db:seed` runs
- `bootstrap/`, `configuration/`: what is set up at start, and typed settings
- `tests/`: the app's tests
- `resources/views/`: one module per resource
- `vendor/marrow/`: the framework
- `public/`: files served as they are
- public pages: the home page and the lists and record pages of generated resources are built once and served to everyone, with each visitor's menu, message and owner buttons added per request. Opt in your own with `r.public_fixed(name)` or `r.public_live(name, vary)` in `routes/web.blood`; `./app build` prebuilds the fixed ones into `dist/`
- `islands/`: WebAssembly islands, from `marrow make:island <name>`
- `jobs/handle.blood`: queued jobs
- `events/listeners.blood`: the app's events and who listens to them
- `console/schedule.blood`, `console/commands.blood`: scheduled work and your own commands

Commands: `blood run -- migrate`, `migrate:status`, `migrate:rollback [--step=N]`, `migrate:refresh --force`, `db:seed [name]`, `queue:work`, `queue:drain`, `schedule:run`, `schedule:work`, `schedule:list`, `token:create`, `token:revoke`, `token:prune`. `blood run -- list` names them all.

`APP_ENV` unset counts as `production`, where `db:seed`, `migrate:rollback` and `queue:flush` ask or need `--force`. `marrow new` wrote `APP_ENV=local` to `.env`, which git ignores: add that line again on another development machine, and never on a server.

Add a resource with `marrow make:resource comment author:string body:text rating:integer`. Use `post:references` to point at another resource, add `cursor` to page its list by cursor and `soft_deletes` to keep deleted rows. Models have `factory(count, user_id)` for tests and seeders.

Settings come from the environment or `.env`: `APP_KEY`, `APP_PORT`, `APP_HTTPS`, `APP_TRUST_PROXY` (behind your own proxy, limits sign-in forms by client address), `DB_PATH`. SQLite is used unless `DB_CONNECTION=pgsql` and `DB_URL=postgres://user:password@host:5432/database` are set. Guests can read resources; signing in (`/register`) is needed to change them, and only a record's owner or an admin can change it (`blood run -- user:admin <email>`). Each generated model has a policy (`can_view`, `can_create`, `can_change`, `can_delete`); before `can_view` refuses anyone, make the model's `open()` return false so its pages are no longer shared.
