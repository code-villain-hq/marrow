# Flight search

A demo app written with Marrow. Signed-in users search one-way flights by from, to and date, page through them cheapest first, and save searches they can list, run again and delete. The flights come from the fake API in [examples/flight-api](../flight-api), which is public and takes a made-up demo key. Nothing here is real.

## Run it

Needs Blood 0.0.28 and the `marrow` command (see [the root README](../../README.md#install)).

In one terminal, the API (http://127.0.0.1:4100):

```bash
cd examples/flight-api
blood run flight_api.main
```

In another, the app:

```bash
cd examples/flight-search
mkdir -p vendor/marrow
rsync -a --delete --exclude '*_tests.blood' ../../marrow/ vendor/marrow/
printf 'APP_ENV=local\n' > .env    # only if there is no .env yet
marrow key:generate                # once: stay signed in across restarts
marrow build --assets              # the airport island
marrow dev
```

Open http://localhost:3000 (another port: `APP_PORT=3917 marrow dev`) and register. Run `marrow build --assets` again after changing `ui/` or `islands/`: `marrow dev` does not build islands.

| Setting | Default | |
|---|---|---|
| `FLIGHT_API_URL` | `http://127.0.0.1:4100` | where the flight API is |
| `FLIGHT_API_KEY` | `demo-flight-key` | sent as `X-Api-Key`, from the server only |

## What it does

- **Signed in only.** `app.blood` refuses a guest before any route is looked at. Sign-up, sign-in, the forgotten-password pages and the files they load stay open; `tests/access_tests.blood` asks for every route as a guest. There is no `/up` health check for the same reason.
- **The API client** (`services/flight_api.blood`) uses `marrow.Http`: 5 seconds a try, three tries for a lost connection or a 5xx, none again for a 401. A search is cached for five minutes, the airports for ten. A failure is logged without the key, is not cached, and the visitor reads that the service is unavailable.
- **Results** are sorted by price, three a page: the fake API has at most six flights a day.
- **Airports** are drop-downs. The island in `ui/` and `islands/airport/` adds a box that narrows one as you type. It filters the list already on the page, so there is no suggestion endpoint; without JavaScript the drop-down holds every airport. If the API cannot list them, the codes are typed.
- **Saved searches** belong to one account. No one else sees or deletes them, an admin neither.
- `http.Client.Live` refuses `http://` and private addresses, so `main.blood` provides `http.Client.Reactor` with both allowed for the web server. No address comes from a visitor.

## Tests

```bash
marrow test
```

The API is stubbed (`http.Client.Stub`): the tests use no network.

## The copy of the framework

As in [chirper](../chirper/README.md#the-copy-of-the-framework), `vendor/marrow/` is left out of git and copied from `../../marrow`.

## How it was made

```bash
marrow new flight-search
marrow make:resource search origin:string destination:string day:date
marrow make:island airport
```

Then by hand: the API client, the search page and its rules, saved searches narrowed to their owner and to list, save and delete, the sign-in gate, the island, and the tests.
