# Emoji grid

One 10 by 8 grid shared by everyone. Pick an emoji, click a cell, and every open page shows it within about a quarter of a second.

## Run it

From the repository's root, with Blood 0.0.28 on `PATH`. The island is compiled to WebAssembly, which needs `wasm-ld`; rustup ships one, so point `BLOOD_WASM_LD` at it when it is not on `PATH`:

```sh
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_WASM_LD="$(command ls "$HOME"/.rustup/toolchains/*/lib/rustlib/*/bin/gcc-ld/wasm-ld | head -1)"

cd examples/emoji-grid
blood run emoji_grid.main -- build         # public/islands/grid.wasm
APP_ENV=local blood run emoji_grid.main    # http://localhost:3000
```

Open the address in two browsers (or a window and a private window) and click.

Settings, all optional: `APP_PORT` (3000), `DB_PATH` (`grid.db`, created and migrated at start). Outside `APP_ENV=local` set `APP_KEY` (32 characters or more), `APP_URL` to the address visitors use, and `APP_HTTPS=true` behind HTTPS. Behind your own reverse proxy, set `APP_TRUST_PROXY=true` so that each address has its own limit; the proxy must set `X-Forwarded-For`, or visitors could name any address they like.

## Test it

From the repository's root:

```sh
blood check
blood test --timeout 300 examples/emoji-grid
```

## How it works

| File | What it holds |
|---|---|
| `ui/grid.blood` | the board's HTML and how a change is taken in, compiled for both the server and the browser |
| `islands/grid/island.blood` | what runs in the browser: clicks, and events from the server |
| `grid.blood` | `GET /`, `GET /grid`, `POST /cells` |
| `app.blood`, `main.blood` | sessions, CSRF, security headers, `serve_broadcasting` |
| `public/islands.js` | Marrow's loader, as `make:island` writes it |

1. The server draws the grid and puts its cells in the island's props.
2. The island opens a stream on the public `grid` channel, and fetches `GET /grid` whenever the stream opens, so changes made before it opened or while it was down are not missed.
3. A click sends `POST /cells` with the CSRF token. The server saves the cell and broadcasts it in one transaction.
4. Every change has a number, and a page keeps the highest one it has seen for each cell, so answers arriving out of order cannot bring back an older emoji.

## Limits

- Only the 16 emoji of the palette can be written, so the shared page cannot be used to publish text.
- In 10 seconds one session may change 20 cells, one address 60 and all visitors together 300. An IPv6 /64 counts as one address.
- Addresses are known only with `APP_TRUST_PROXY=true`. Without it, a host that drops its cookie for each new session is held only by the limit of 300, and can use it up so that nobody else can write. Put a public copy behind a proxy. Even then, five addresses together can use it up.
- Guests may fill at most half of `BROADCAST_CONNECTIONS` streams (500 open pages by default). A browser refused a stream does not try again until reloaded.
- Without JavaScript the grid can be read, not changed.
- There are no accounts: `marrow.broadcast_routes` declares `/broadcasting` without the sign-in pages.
