# Task board

A demo app written with Marrow. Signed-in users keep boards with columns and cards, move cards by dragging, with the keyboard or with plain buttons, attach files, search as they type, and see each other's changes live on a shared board.

## Run it

Needs Blood 0.0.28, the `marrow` command (see [the root README](../../README.md#install)) and `wasm-ld` for the island.

```bash
cd examples/task-board
mkdir -p vendor/marrow
rsync -a --delete --exclude '*_tests.blood' ../../marrow/ vendor/marrow/
printf 'APP_ENV=local\n' > .env    # only if there is no .env yet
marrow key:generate                # once: stay signed in across restarts
marrow db:seed                     # two made-up accounts and a shared board
marrow dev
```

Open http://localhost:3000 and sign in as one of the accounts in [database/seeders.blood](database/seeders.blood), or register. To see live updates, sign in as the other one in a second browser (or a private window). On another port, set both: `APP_PORT=3931 APP_URL=http://localhost:3931 marrow dev`.

## What it does

- **Signed in only** (`r.require_sign_in()`).
- **Own boards only.** A board, its cards and files are seen by its owner and by the accounts it is shared with; anyone else, an admin too, gets a 404. Only the owner renames, shares or deletes it. Every read goes through `services/store.blood`.
- **Without JavaScript** every action is a form or a link: cards move with a column drop-down and Up and Down buttons, open on their own page, and `?q=` searches.
- **With it** (`public/board.js`): a card dialog, drag and drop, Shift with an arrow key on a focused card, moves and new cards shown before the server answers (and taken back if it refuses), and toasts.
- **Live updates** go over the private channel `board.{id}` (`services/channels.blood`). The other windows fetch the columns again, keeping what is being typed. Ending a share ends its updates and sends that window back to the list.
- **Search** is the island in `ui/finder.blood` and `islands/finder/`.

Each open board holds one stream. Over HTTP/1.1 a browser allows six connections to a site, so more than five boards open in tabs of one browser would stall; put a proxy that speaks HTTP/2 in front.

The web app has no `http.Client`: Blood does not build an app that has one with `marrow.serve_broadcasting`, so an app like this calls other services from queued jobs.

## Tests

```bash
marrow test
```

## How it was made

`marrow new task-board`, `marrow make:resource` for boards, lanes, cards and attachments, and `marrow make:island finder`. The generated models and pages were then replaced by hand: access here follows the board, not each record's owner.
