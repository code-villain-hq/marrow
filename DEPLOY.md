# Putting a Marrow app online

Blood is pre-alpha and its cryptography is unaudited. Read [PARITY.md](PARITY.md) first.

## Build

```bash
blood pkg lock
blood test
blood build app.main --release --opt 3 --lto full -o app
./app build
```

The last two flags made requests about 15% faster than a plain `blood build`. `--lto full` is slow to rebuild: in a new app on a busy 12-CPU Mac, a rebuild after a one-line change took over 7 minutes with it and under 30 seconds with `--lto thin`, whose binary was 6% larger (times on an idle machine are much shorter). Use `thin` while you try things out on a release build. Request speed with `thin` has not been measured, so ship `full`.

`./app build` needs no database. It writes fixed public pages to `dist/`, data pages too when the database is there and migrated (`--require-database` to insist; see [Prebuild and prefetch](README.md#prebuild-and-prefetch), and run it with the production settings), and compiles `islands/` into `public/islands/`; for islands it needs `blood` on the `PATH` (or `BLOOD`) and `wasm-ld` (`BLOOD_WASM_LD`) on the build machine. It exits with an error if a page cannot be prebuilt.

Copy `app` to the server together with `public/` and, if you use them, `lang/`, `dist/` and `database/schema/` (the dump `schema:dump` writes: a new database is made from it, so ship it if you have one, above all if you have removed old migrations). Or run `blood run -- embed` after `./app build` and build once more: the binary then carries `public/` and `lang/` and writes them out where it starts (see [One binary](README.md#settings-packages-ticks-and-one-binary)). Run it from that folder: paths are relative to where it starts.

## Settings

Set these in the environment or in `.env` (never commit it):

| Name | Value |
|---|---|
| `APP_ENV` | `production`, or leave it unset, which means the same. Do not copy your development `.env`, which says `local` |
| `APP_KEY` | 32 or more random characters, kept the same across restarts: `openssl rand -hex 32`. It encrypts sessions, two-factor secrets and your encrypted values, and signs links. To replace it, put the old one in `APP_PREVIOUS_KEYS` |
| `APP_HTTPS` | `true`, so the cookie is only sent over HTTPS |
| `APP_TRUST_PROXY` | `true` once your proxy sets `X-Forwarded-For`, to limit sign-in, register and forgot-password by client address |
| `APP_URL` | the address visitors use, for mailed links |
| `APP_PORT` | the local port, 3000 unless set |
| `DB_PATH` | where the SQLite file lives |
| `DB_CONNECTION`, `DB_URL` | `pgsql` and `postgres://user:password@host:5432/database` to use [PostgreSQL](README.md#postgresql) instead. The URL holds the password: keep it out of the repository |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_ENCRYPTION`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`, `MAIL_CA_FILE` | the mail server and sender, see [Sending mail](README.md#sending-mail). With mail on, `APP_KEY` is required by `serve` and `queue:work`; when replacing it, list the old one in `APP_PREVIOUS_KEYS` until queued mail has gone. Keep the password out of the repository. Outgoing TLS is 1.3 only |
| `LOG_REQUESTS` | `false` if the proxy already logs requests |
| `LOG_LEVEL`, `LOG_CHANNEL` | `info` and `stderr` suit a process manager that collects output; `daily` also writes files to `LOG_PATH` (`storage/logs`), kept `LOG_DAILY_DAYS` days |
| `WEB_THREADS`, `DB_READERS`, `PASSWORD_HASHES`, `WEB_MAX_CONNECTIONS` and the time limits | see [Serving](README.md#serving) |

## Run

The server listens on localhost only. Put a reverse proxy that terminates HTTPS in front of it. With `APP_URL` set, a request for another host gets a 400, so the proxy must pass the visitor's `Host` through (nginx does not by default: `proxy_set_header Host $host;`; Caddy does), or set `APP_TRUST_FORWARDED` ([Body limits and proxies](README.md#body-limits-and-proxies)). Have it append or set `X-Forwarded-For` (nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`, Caddy does it by default) and set `APP_TRUST_PROXY=true`.

- `./app` serves, applies pending migrations as it starts, and builds the public pages with a fixed address (the home page and resource lists) before it listens. SIGTERM lets open requests finish.
- Let the proxy keep connections to the app open (nginx: an `upstream` with `keepalive`, `proxy_http_version 1.1` and `proxy_set_header Connection ""`).
- Many new connections at once can be refused by the system's listen queue. Raise it on a busy server (`net.core.somaxconn` on Linux, `kern.ipc.somaxconn` on macOS, where it is 128).
- Allow memory for sign-ins: each password being checked takes about 64 MiB (less if you lower `ARGON_MEMORY`), and it is not all given back. At most `PASSWORD_HASHES` requests with a password are handled at once, by default one per CPU and at most 8, so allow up to about 600 MB. On a small server lower `PASSWORD_HASHES` first: it costs sign-ins per second, not strength.
- One serving process uses several CPUs through its threads; there is no need to start several. This has been measured on macOS only.
- `./app queue:work` delivers queued mail and jobs. Keep it running with your process supervisor, set to restart it when it exits. On SIGTERM it finishes the job in hand first, so give the supervisor's stop timeout more than your longest job (systemd: `TimeoutStopSec`). After deploying a new build run `./app queue:restart`: each worker stops after its job and the supervisor starts the new one (systemd: `Restart=always`).
- Cron, once a minute: `* * * * * cd /path/to/app && ./app schedule:run`
- Failed jobs stay until removed: run `./app queue:prune-failed --hours=168` from cron, once a day.
- `./app user:admin you@example.com` makes the first administrator, after you register.

## Caching in front of the app

The app already sends the right `Cache-Control`: a proxy or CDN that follows it needs no rules. No CDN is needed. Public pages are `public, max-age=0, must-revalidate` with an `ETag`, the same for every visitor, so a cache in front asks each time and stays correct. A route with `shared_max_age` adds `s-maxage`, which lets it answer alone. A page with an inline account menu adds `Vary: Cookie`, which the cache must honour. Never tell it to ignore `private`, `no-store` or cookies.

Serving `dist/` from the proxy is optional. Those files hold the signed-out menu and no message, so serve them only to requests without a session; `public/marrow.js` puts the menu of a signed-in visitor in from `/_account` (never stored). Add the security headers there yourself, because the app is not involved. Only `dist/static/` is for a file server: the rest of `dist/` is copies `serve` checks against the database, which a file server cannot. A CDN needs no setup: public pages are revalidated, and a route with `shared_max_age` may be answered by the CDN alone. For nginx (not tried in this version):

```nginx
map $cookie_marrow_session $prebuilt { "" /dist/static; default /none; }
location / {
    root /path/to/app;
    add_header Cache-Control "public, max-age=0, must-revalidate";
    add_header Vary Cookie;
    add_header Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'";
    add_header X-Content-Type-Options nosniff;
    try_files $prebuilt$uri/index.html @app;
}
location @app {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

A prebuilt page with an island also needs `script-src 'self' 'wasm-unsafe-eval'` in that policy. Run `./app build` again on every deploy. This configuration has not been tried.

## Keep safe

Back up the database (the SQLite file, or `pg_dump` for PostgreSQL) and `storage/` together. The database holds password hashes and encrypted two-factor secrets, so protect the backups.

Keep `APP_KEY` too, apart from the database. If it is lost, or changed without listing the old one in `APP_PREVIOUS_KEYS`, encrypted values cannot be read and users with two-factor on can only sign in with a recovery code, and must set it up again.

## Upgrading

Apps made before mail had TLS need two edits to build: remove the `["http", "tls"]` and `["http", "tls.io"]` grants from `workspace.blood` (then `blood pkg lock`); and in `main.blood` call `marrow.deliver_job(job, marrow.mail_config()?)`, add `std.sys.TlsRoots` to the `needs` of the functions that run jobs, and use `marrow.mail_config()?.port != 0` for `queue_mail`.

An unset `APP_ENV` now counts as `production`: a server that is not one (staging, say) needs its name set, or `db:seed`, `migrate:rollback` and `queue:flush` there ask or need `--force`.

Back up, replace the binary, restart. Two-factor secrets saved unencrypted are encrypted as they are next used, so have the permanent `APP_KEY` set first. Check `./app migrate:status`. `migrate:rollback` deletes data, so restore the backup instead.
