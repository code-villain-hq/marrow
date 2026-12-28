# Putting a Marrow app online

Blood is pre-alpha and its cryptography is unaudited. Read [PARITY.md](PARITY.md) first.

## Build

```bash
blood pkg lock
blood test
blood build app.main --release --opt 3 --lto full -o app
```

The last two flags made requests about 15% faster than a plain `blood build`.

Copy `app` to the server together with `public/` and, if you use them, `lang/`. Run it from that folder: paths are relative to where it starts.

## Settings

Set these in the environment or in `.env` (never commit it):

| Name | Value |
|---|---|
| `APP_KEY` | 32 or more random characters, kept the same across restarts: `openssl rand -hex 32`. It signs sessions and links and encrypts two-factor secrets |
| `APP_HTTPS` | `true`, so the cookie is only sent over HTTPS |
| `APP_TRUST_PROXY` | `true` once your proxy sets `X-Forwarded-For`, to limit sign-in, register and forgot-password by client address |
| `APP_URL` | the address visitors use, for mailed links |
| `APP_PORT` | the local port, 3000 unless set |
| `DB_PATH` | where the SQLite file lives |
| `MAIL_PORT`, `MAIL_FROM` | a mail relay on the same machine, and the sender |
| `LOG_REQUESTS` | `false` if the proxy already logs requests |
| `WEB_THREADS`, `DB_READERS`, `WEB_MAX_CONNECTIONS` and the time limits | see [Serving](README.md#serving) |

## Run

The server listens on localhost only. Put a reverse proxy that terminates HTTPS in front of it. Have it append or set `X-Forwarded-For` (nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`, Caddy does it by default) and set `APP_TRUST_PROXY=true`.

- `./app` serves, and applies pending migrations as it starts. SIGTERM lets open requests finish.
- Let the proxy keep connections to the app open (nginx: an `upstream` with `keepalive`, `proxy_http_version 1.1` and `proxy_set_header Connection ""`).
- Many new connections at once can be refused by the system's listen queue. Raise it on a busy server (`net.core.somaxconn` on Linux, `kern.ipc.somaxconn` on macOS, where it is 128).
- Allow memory for sign-ins: each password being checked takes about 19 MiB, and it is not all given back. With 60 threads, expect up to several hundred MB.
- One serving process uses several CPUs through its threads; there is no need to start several. This has been measured on macOS only.
- `./app queue:work` delivers queued mail and jobs. Keep it running with your process supervisor.
- Cron, once a minute: `* * * * * cd /path/to/app && ./app schedule:run`
- `./app user:admin you@example.com` makes the first administrator, after you register.

## Keep safe

Back up the database file and `storage/` together. The database holds password hashes and encrypted two-factor secrets, so protect the backups.

Keep `APP_KEY` too, apart from the database. If it is lost or changed, users with two-factor on can only sign in with a recovery code, and must set it up again.

## Upgrading

Back up, replace the binary, restart. Two-factor secrets saved unencrypted are encrypted as they are next used, so have the permanent `APP_KEY` set first. Check `./app migrate:status`. `migrate:rollback` deletes data, so restore the backup instead.
