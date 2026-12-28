# Putting a Marrow app online

Blood is pre-alpha and its cryptography is unaudited. Read [PARITY.md](PARITY.md) first.

## Build

```bash
blood pkg lock
blood test
blood build app.main -o app
./app build
```

`./app build` needs no database. It writes fixed public pages to `dist/` and compiles `islands/` into `public/islands/`; for islands it needs `blood` on the `PATH` (or `BLOOD`) and `wasm-ld` (`BLOOD_WASM_LD`) on the build machine. It exits with an error if a page cannot be prebuilt.

Copy `app` to the server together with `public/` and, if you use them, `lang/` and `dist/`. Run it from that folder: paths are relative to where it starts.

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

## Run

The server listens on localhost only. Put a reverse proxy that terminates HTTPS in front of it. Have it append or set `X-Forwarded-For` (nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`, Caddy does it by default) and set `APP_TRUST_PROXY=true`.

- `./app` serves, applies pending migrations as it starts, and builds the public pages with a fixed address (the home page and resource lists) before it listens.
- `./app queue:work` delivers queued mail and jobs. Keep it running with your process supervisor.
- Cron, once a minute: `* * * * * cd /path/to/app && ./app schedule:run`
- `./app user:admin you@example.com` makes the first administrator, after you register.

## Caching in front of the app

The app already sends the right `Cache-Control`: a proxy or CDN that follows it needs no rules. Public pages are `public, max-age=0, must-revalidate` with `Vary: Cookie`, so the cache must either honour `Vary` or be told to pass requests with a `marrow_session` cookie straight to the app. Never tell it to ignore `private`, `no-store` or cookies.

Serving `dist/` from the proxy is optional. Those files hold the signed-out menu, so serve them only to requests without a session; `public/account.js` also fills in the real menu from `/_account` (never stored) if a signed-in visitor gets one. Add the security headers there yourself, because the app is not involved. For nginx:

```nginx
map $cookie_marrow_session $prebuilt { "" /dist; default /none; }
location / {
    root /path/to/app;
    add_header Cache-Control "public, max-age=0, must-revalidate";
    add_header Vary Cookie;
    add_header Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'";
    add_header X-Content-Type-Options nosniff;
    try_files $prebuilt$uri/index.html @app;
}
location @app { proxy_pass http://127.0.0.1:3000; }
```

A prebuilt page with an island also needs `script-src 'self' 'wasm-unsafe-eval'` in that policy. Run `./app build` again on every deploy. This configuration has not been tried.

## Keep safe

Back up the database file and `storage/` together. The database holds password hashes and encrypted two-factor secrets, so protect the backups.

Keep `APP_KEY` too, apart from the database. If it is lost or changed, users with two-factor on can only sign in with a recovery code, and must set it up again.

## Upgrading

Back up, replace the binary, restart. Two-factor secrets saved unencrypted are encrypted as they are next used, so have the permanent `APP_KEY` set first. Check `./app migrate:status`. `migrate:rollback` deletes data, so restore the backup instead.
