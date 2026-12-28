# Putting a Marrow app online

Blood is pre-alpha and its cryptography is unaudited. Read [PARITY.md](PARITY.md) first.

## Build

```bash
blood pkg lock
blood test
blood build app.main -o app
```

Copy `app` to the server together with `public/` and, if you use them, `lang/`. Run it from that folder: paths are relative to where it starts.

## Settings

Set these in the environment or in `.env` (never commit it):

| Name | Value |
|---|---|
| `APP_KEY` | 32 or more random characters, kept the same across restarts: `openssl rand -hex 32` |
| `APP_HTTPS` | `true`, so the cookie is only sent over HTTPS |
| `APP_URL` | the address visitors use, for mailed links |
| `APP_PORT` | the local port, 3000 unless set |
| `DB_PATH` | where the SQLite file lives |
| `MAIL_PORT`, `MAIL_FROM` | a mail relay on the same machine, and the sender |

## Run

The server listens on localhost only. Put a reverse proxy that terminates HTTPS in front of it.

- `./app` serves, and applies pending migrations as it starts.
- `./app queue:work` delivers queued mail and jobs. Keep it running with your process supervisor.
- Cron, once a minute: `* * * * * cd /path/to/app && ./app schedule:run`
- `./app user:admin you@example.com` makes the first administrator, after you register.

## Keep safe

Back up the database file and `storage/` together. The database holds password hashes and two-factor secrets, so protect the backups.

## Upgrading

Back up, replace the binary, restart. Check `./app migrate:status`. `migrate:rollback` deletes data, so restore the backup instead.
