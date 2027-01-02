# Putting a Marrow app online

Blood is pre-alpha and its cryptography is unaudited. Read [PARITY.md](PARITY.md) first.

## Build

Build with Blood 0.0.30, on the same operating system and CPU type as the server (cross-building has not been tried).

**Which CPU the binary needs.** As Blood 0.0.30 documents it (`blood guide perf`), a build for your own system targets `x86-64-v3` on x86-64 and `apple-m1` on Apple silicon Macs, whatever the build machine has. So an x86-64 server needs AVX2 and the rest of that level, which older processors and some virtual machines lack. On Linux, this lists `avx2` if the server has it: `grep -o -m1 avx2 /proc/cpuinfo`. For a server without it, build with `BLOOD_CPU=generic marrow build`, which sets no CPU target. Blood also advises `generic` for older arm64 CPUs on Linux. None of this has been tried: no x86-64 build, no `generic` build, and no run on an older processor.

Linux needs Clang and its linker, `lld`, on the build machine, Clang 18 or newer on arm64 and 16 or newer on x86-64; the server needs neither. macOS on Apple silicon needs Apple Clang 17 or newer. Check `clang --version`: on Debian 12 (bookworm) `apt install clang` gives version 14, which is too old. There, install `clang-19 lld-19` and put them first on the path:

```bash
apt install clang-19 lld-19
export PATH="/usr/lib/llvm-19/bin:$PATH"
```

A release build made this way on Debian 12 arm64 has been run; x86-64 has not been tried. Build on the server's distribution or an older one, as the binary uses its C library.

In the app's folder:

```bash
marrow test
marrow build
```

`marrow build` locks the packages if the app has no `package.lock`, runs `blood build --release --opt 3 --lto full -o app`, then `./app build`. `--opt 3 --lto full` made requests about 15% faster than a plain `blood build`. `--lto full` is slow to rebuild: in a new app on a busy 12-CPU Mac, a rebuild after a one-line change took over 7 minutes with it and under 30 seconds with `--lto thin`, whose binary was 6% larger (times on an idle machine are much shorter). Use `marrow build --thin` while you try things out on a release build. Request speed with `thin` has not been measured, so ship `full`.

`./app build` needs no database. It writes fixed public pages to `dist/`, data pages too when the database is there and migrated (`--require-database` to insist; see [Prebuild and prefetch](README.md#prebuild-and-prefetch), and run it with the production settings), and compiles `islands/` into `public/islands/`; for islands it needs `blood` on the `PATH` (or `BLOOD`) and `wasm-ld` (`BLOOD_WASM_LD`) on the build machine. It exits with an error if a page cannot be prebuilt.

Copy `app` to the server together with `public/`, any file your code reads as it runs (such as `resources/terms.pdf` attached with `marrow.attach_path`) and, if you use them, `lang/`, `dist/` and `database/schema/` (the dump `schema:dump` writes: a new database is made from it, so ship it if you have one, above all if you have removed old migrations; on PostgreSQL the server then needs `psql`). Or run `marrow embed` after `marrow build` and then `marrow build` once more: the binary then carries `public/` and `lang/` (nothing else) and writes them out where it starts (see [One binary](README.md#settings-packages-ticks-and-one-binary)). **Run it, and every command, from that folder**: paths are relative to where it starts. Started elsewhere, it silently reads no `.env`, creates an empty `app.db` there (unless `DB_PATH` is absolute) and serves a site with no users or data.

## Settings

Set these in the environment or in `.env` (never commit it):

| Name | Value |
|---|---|
| `APP_ENV` | `production`, or leave it unset, which means the same. Do not copy your development `.env`, which says `local` |
| `APP_KEY` | `serve` will not start without it. 32 or more random characters, kept the same across restarts. `./app key:generate` writes one to `.env`; `./app key:generate --show` only prints one, for a server that takes it from the environment. It encrypts sessions, two-factor secrets and your encrypted values, and signs links. To replace it, put the old one in `APP_PREVIOUS_KEYS` |
| `APP_HTTPS` | whether the cookie is only sent over HTTPS. Unset, it is when `APP_URL` starts with `https://`; `false` turns it off |
| `HSTS_MAX_AGE` | seconds browsers are to use only HTTPS; unset sends nothing. `HSTS_INCLUDE_SUBDOMAINS=true` covers subdomains. Start short |
| `APP_TRUST_PROXY` | `true` once your proxy sets `X-Forwarded-For`, to limit sign-in, register and forgot-password by client address |
| `APP_URL` | the address visitors use, for mailed links |
| `APP_PORT` | the local port, 3000 unless set |
| `DB_PATH` | where the SQLite file lives, `app.db` in the working folder unless set |
| `DB_WAL_AUTOCHECKPOINT` | off unless set: SQLite then copies its write-ahead log into the database file every 1000 pages. A larger number, such as `10000`, makes writes faster at a cost: see [Keep safe](#keep-safe) |
| `DB_CONNECTION`, `DB_URL` | `pgsql` and `postgres://user:password@host:5432/database` to use [PostgreSQL](README.md#postgresql) instead. The URL holds the password: keep it out of the repository |
| `MAIL_MAILER`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_ENCRYPTION`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`, `MAIL_CA_FILE` | the mail server and sender, see [Sending mail](README.md#sending-mail). With mail on, `APP_KEY` is required by `serve` and `queue:work`; when replacing it, list the old one in `APP_PREVIOUS_KEYS` until queued mail has gone. Keep the password out of the repository. Outgoing TLS is 1.3 only |
| `LOG_REQUESTS` | `false` if the proxy already logs requests |
| `LOG_LEVEL`, `LOG_CHANNEL` | `info` and `stderr` suit a process manager that collects output; `daily` also writes files to `LOG_PATH` (`storage/logs`), kept `LOG_DAILY_DAYS` days |
| `LOG_WEBHOOK_URL` | with `webhook` in `LOG_CHANNEL`, errors are posted there (Slack or Mattermost incoming webhook) |
| `WEB_THREADS`, `DB_READERS`, `PASSWORD_HASHES`, `WEB_MAX_CONNECTIONS` and the time limits | see [Serving](README.md#serving) |

## Run

The server listens on localhost only. Put a reverse proxy that terminates HTTPS in front of it. With `APP_URL` set, a request for another host gets a 400, so the proxy must pass the visitor's `Host` through (nginx does not by default: `proxy_set_header Host $host;`; Caddy does), or set `APP_TRUST_FORWARDED` ([Body limits and proxies](README.md#body-limits-and-proxies)). Have it append or set `X-Forwarded-For` (nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`, Caddy does it by default) and set `APP_TRUST_PROXY=true`.

- `./app` serves, applies pending migrations as it starts, and builds the public pages with a fixed address (the home page and resource lists) before it listens. SIGTERM lets open requests finish.
- Let the proxy keep connections to the app open (nginx: see below).
- Many new connections at once can be refused by the system's listen queue. Raise it on a busy server (`net.core.somaxconn` on Linux, `kern.ipc.somaxconn` on macOS, where it is 128).
- Allow memory for sign-ins: each password being checked takes about 64 MiB (less if you lower `ARGON_MEMORY`), and it is not all given back. At most `PASSWORD_HASHES` requests with a password are handled at once, by default one per CPU and at most 8, so allow up to about 600 MB. A few more wait; the rest are answered 503. Without `APP_TRUST_PROXY=true` one client can fill these places and shut out every sign-in from a browser that has not signed in before; set it, and limit connections and requests per address in the proxy. The places kept for returning browsers do not hold against someone who registers a few accounts of their own: behind the proxy they also need several addresses (see [Serving](README.md#serving)), without it they do not. Limit registrations in the proxy too. On a small server lower `PASSWORD_HASHES` first: it costs sign-ins per second, not strength.
- One serving process uses several CPUs through its threads; there is no need to start several. This has been measured on macOS only.
- `./app queue:work` delivers queued mail and jobs. Keep it running with your process supervisor, set to restart it when it exits. On SIGTERM it finishes the job in hand first, so give the supervisor's stop timeout more than your longest job (systemd: `TimeoutStopSec`). After deploying a new build run `./app queue:restart`: each worker stops after its job and the supervisor starts the new one (systemd: `Restart=always`).
- Cron, once a minute: `* * * * * cd /path/to/app && ./app schedule:run`. Without cron, keep `./app schedule:work` running under the supervisor instead, one of them for the app.
- Failed jobs and expired cache entries stay until removed, and the new app's schedule does neither. Add daily cron lines (or scheduled tasks): `cd /path/to/app && ./app queue:prune-failed --hours=168` and `cd /path/to/app && ./app cache:prune`; if you use batches, also `./app queue:prune-batches`.
- With `APP_URL` set, a health check must send that host, or `/up` answers 400: `curl -fsS -H 'Host: example.com' http://127.0.0.1:3000/up`.
- `./app user:admin you@example.com` makes the first administrator, after you register.

### If it panics

A panic in a request handler, or in a job the server's own worker runs, ends the server (exit status 101) and drops every open connection; Blood cannot catch it. Overflowing integer arithmetic, division by zero, an index out of bounds, a bad string slice and a false `assert` all panic (see [Logging](README.md#logging)). Use typed errors and checked access in handlers, and have a supervisor restart the server and the workers. Until it is back the proxy answers 502. `queue:work` ends the same way, and its jobs are taken again once their reservations lapse.

### Containers

Tried with a Docker-compatible runtime on arm64, on Debian 12, with a small test proxy; not with Compose, Kubernetes or nginx.

- The app listens on `127.0.0.1` inside its container, so publishing its port (`-p 3000:3000`) reaches nothing. Give the proxy and the app one network namespace: publish the proxy's port and start the others with `--network container:<proxy>` (Compose: `network_mode: "service:proxy"`; Kubernetes: containers of one pod). When the proxy's container is restarted or replaced, restart those that joined it.
- Run `./app`, `./app queue:work` and `./app schedule:work` as three containers with a restart policy, sharing the folder as a volume. Commands run in any of them: `docker exec <app> ./app migrate:status`.
- Start them with `--init` (Compose: `init: true`). Without it the program is process 1, which ignores signals it does not handle, such as a `kill -9` from inside the container.
- A SQLite database, `storage/` and `.env`, if you use one, must be on the volume, or they go with the container.
- Give the worker a stop timeout longer than your longest job (`--stop-timeout`).

### systemd

`/etc/systemd/system/app.service`, for a user `app` that owns `/srv/app` (not tried):

```ini
[Unit]
StartLimitIntervalSec=0

[Service]
User=app
WorkingDirectory=/srv/app
ExecStart=/srv/app/app
Restart=always
RestartSec=1

[Install]
WantedBy=multi-user.target
```

`app-worker.service` is the same with `ExecStart=/srv/app/app queue:work` and, under `[Service]`, `KillMode=mixed` (a stop then goes to the worker alone, which finishes its job, and not to the process of a job with a timeout) and a `TimeoutStopSec` longer than your longest job (keep the `[Unit]` section and `RestartSec=1`). `RestartSec=1` waits a second before each restart, and `StartLimitIntervalSec=0` keeps systemd from giving up on a unit that fails many times in a row, so one that cannot start is tried every second until you fix or stop it. Neither has been tried: restarts under systemd are untested. Enable both with `systemctl enable --now app app-worker`.

### nginx

This goes inside `http`. Put your own name and certificate in. It has not been tried.

```nginx
upstream marrow {
    server 127.0.0.1:3000;
    keepalive 32;
}
map $http_upgrade $connection_upgrade {
    default upgrade;
    "" "";
}
server {
    listen 443 ssl;
    server_name example.com;
    ssl_certificate /etc/ssl/example.com.pem;
    ssl_certificate_key /etc/ssl/example.com.key;

    # nginx's default is 1 MB; upload routes take 6 MB. Raise this with `max_body`.
    client_max_body_size 10m;

    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header Connection "";

    location / {
        proxy_pass http://marrow;
    }

    # Broadcasting: WebSockets and server-sent events. Only if you use it.
    location /broadcasting {
        proxy_pass http://marrow;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_buffering off;
        proxy_read_timeout 1h;
    }
}
```

## Caching in front of the app

The app already sends the right `Cache-Control`: a proxy or CDN that follows it needs no rules. No CDN is needed. Public pages are `public, max-age=0, must-revalidate` with an `ETag`, so a cache in front asks each time and stays correct. A signed-in visitor's page is `private, no-store`. A route with `shared_max_age` adds `s-maxage`, which lets it answer alone. A page with the account menu (the default) adds `Vary: Cookie`, which the cache must honour, so it keeps a copy per cookie header. Never tell it to ignore `private`, `no-store` or cookies.

Serving `dist/` from the proxy is optional. With [`require_sign_in`](README.md#routing), `marrow build` writes files there only for the paths you left open. Those files hold the signed-out menu and no message, so serve them only to requests without a session. Add the security headers there yourself, because the app is not involved. Only `dist/static/` is for a file server: the rest of `dist/` is copies `serve` checks against the database, which a file server cannot. A CDN needs no setup: public pages are revalidated, and a route with `shared_max_age` may be answered by the CDN alone. For nginx (not tried in this version), put the `map` inside `http` and these two locations in place of `location /` in the server block above:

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
    proxy_pass http://marrow;
}
```

A prebuilt page with an island also needs `script-src 'self' 'wasm-unsafe-eval'` in that policy. Run `marrow build` (or, on the server, `./app build`) again on every deploy. This configuration has not been tried.

## Keep safe

**Power cuts.** SQLite runs with `synchronous=NORMAL`: a commit survives the app crashing, but is only flushed to disk by SQLite at the next checkpoint, so a power cut or a crash of the server's system can lose the latest ones. SQLite checkpoints every 1000 pages of its write-ahead log.

**Fewer checkpoints** are off unless you ask. `DB_WAL_AUTOCHECKPOINT=10000` checkpoints a tenth as often:

- Writes are faster: measured on macOS, about 1.5 to 3 times as many per second. Linux has not been measured.
- A power cut or a crash of the system can lose more of the latest commits, up to about ten times as many.
- Reads are slower while writes go on: about 7% at 2000 writes a second.
- The `-wal` file is about 40 MB instead of 4, and stays that size if the app is killed, until it is opened again. A server stopped with SIGTERM leaves nothing behind.

Back up the database and `storage/` together. The database holds password hashes and encrypted two-factor secrets, so protect the backups.

SQLite runs in write-ahead (WAL) mode: committed rows can still be in `app.db-wal`. **Never copy only `app.db` while the app runs**, as the copy can miss rows or be unreadable. Use SQLite's own backup, which is safe while the app serves:

```bash
sqlite3 app.db ".backup 'backup.db'"
```

`sqlite3 app.db "VACUUM INTO 'backup.db'"` works too (the target must not exist). Or stop the server, workers and cron, and copy `app.db`, `app.db-wal` and `app.db-shm` together. To restore a backup, stop them all, remove `app.db-wal` and `app.db-shm`, and copy the backup over `app.db`. For PostgreSQL, use `pg_dump`.

Keep `APP_KEY` too, apart from the database. If it is lost, or changed without listing the old one in `APP_PREVIOUS_KEYS`, encrypted values cannot be read and users with two-factor on can only sign in with a recovery code, and must set it up again.

## Upgrading

First change and test the app as [UPGRADE.md](UPGRADE.md) says, then build it. On the server:

1. Back up (above).
2. Stop the server, the workers and cron. An old worker cannot read mail queued by the new server.
3. Replace the binary and the files copied with it. Keep the same `APP_KEY`.
4. Run `./app migrate`, then `./app migrate:status`.
5. Start the server, the workers and cron.

`migrate:rollback` deletes data: to go back, restore the backup and the old binary.
