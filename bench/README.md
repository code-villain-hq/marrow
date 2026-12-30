# Marrow vs Laravel Rust

## Results of 2026-12-28 (provisional, loaded laptop, M3 Pro, 12 cores)

Laravel Rust is benchmarked at its own defaults. These and all other runs saved
up to 2026-12-30 07:45, including the `c164348` ones, set `BCRYPT_ROUNDS=8`
instead of its default 12, so **their Laravel sign-in rows (and JSON during
sign-ins) are not comparable** with new runs.

Full tables: `results/0b844d6-20261228-233609/` (feature/marrow-new, with build and
start-up times) and `results/df1258a-20261228-235457/` (marrow/concurrency).
The two branches were measured in separate runs, each next to Laravel Rust.

| req/s, keep-alive | Marrow 0b844d6 (1 thread) | Marrow df1258a (60 threads) | Laravel Rust |
|---|---|---|---|
| page, c=500 (`ab`-bound) | 73k | 67k | 57-60k |
| JSON, c=500 (`ab`-bound) | 109k | 109k | 147k |
| 20 posts, c=50 | 22k | 77k | 44-50k |
| write, c=50 | 26k | 25k | 28k |
| sign-in, c=50 | 108 | 425 | 783-788 |
| sign-in, c=500 | 100 | 476 | 797-800 |

```bash
./run.sh                 # main
./run.sh marrow/concurrency
TIMINGS=0 ./run.sh df1258a     # load tests only
LOAD=0 ./run.sh                # build and start-up times only
APPS=marrow TIMINGS=0 ./run.sh # Marrow only; no Laravel build or run
```

`APPS=marrow` skips every Laravel variant and `marrow-1w`. To set such a run
beside the saved Laravel Rust figures (the two `c164348` runs of 2026-12-30) and
an earlier Marrow run, matched by section, endpoint and c:

```bash
python3 -I compare.py results/<new> results/<baseline>
```

The saved figures were not measured alongside the new run, so compare load,
duration and toolchain (printed first) before reading small differences.

Each run writes `results/<sha>-<time>/`: `summary.md` and `results.json` (load),
`timings.md` and `timings.json` (builds and start-up). The Marrow ref is exported
with `git archive`, so uncommitted edits are not measured. Ports 3161 and 3162
must be free. Needs Blood 0.0.26, Rust 1.99+, `ab`, `sqlite3`, Python 3, and
Laravel Rust's crates already downloaded (the first `cargo build --locked` does it).
A full run takes about 30 minutes for load and 10 for timings.

**Numbers taken on 2026-12-28/29 are provisional**: other agents were compiling on
the same laptop (load averages between 4 and 50 on 12 cores). Every row of
`results.json` records the load. Run it again on an idle machine before quoting it.

## The two apps

- Marrow: `marrow new`, then `marrow-app/patch.py` adds `marrow-app/bench.blood`.
  Built with `blood build --release --lto full --opt 3`.
- Laravel Rust: `laravel-app/`, the published `laravel-rust` 0.7.0 with
  `minijinja` and `database-sqlite`. `opt-level=3`, fat LTO, one codegen unit.

Neither sets a native CPU target (both target `apple-m1`).

| endpoint | what it does |
|---|---|
| `GET /page` | static page in a layout, through the web stack (sessions) |
| `GET /posts` | 20 newest of 1000 posts from SQLite, rendered to HTML |
| `GET /stateless/json` | small JSON, no session |
| `POST /stateless/notes` | form body, validation, one insert, 201 |
| `POST /stateless/signin` | look up a user and verify the password |

Both use the schema in `shared/schema.sql` and the same rows. Before loading,
`bench.py` checks every endpoint's content, a wrong password, an invalid write,
the stored row and WAL mode. SQLite: WAL, `synchronous=NORMAL`,
`busy_timeout` 5 s, foreign keys on (both frameworks' defaults). Both run with
`APP_ENV=production`, debug off and log level `error`. Request logging is off on
both; Marrow's query log and telemetry are off (never configured).

## Differences that remain

- **Password hashes differ.** Published Laravel Rust 0.7.0 hashes with bcrypt only
  (its repository's main branch has Argon2id; that is not on crates.io). Marrow
  uses Argon2id, 19 MiB, 2 passes, 1 lane. Laravel runs bcrypt at its default cost
  12 (about 205 ms a verify, against about 10 ms for Marrow's). Sign-in therefore
  compares each framework's default password cost as much as its speed; it is not
  a like-for-like speed test. Argon2id also uses 19 MiB per concurrent verify where
  bcrypt uses almost none. `BCRYPT_ROUNDS` overrides the cost.
- Sign-in is a bare endpoint in both, without the frameworks' login throttle.
- Laravel encrypts its cookies and sets two on every web page; Marrow signs one.
  From `0b844d6` Marrow sets none for a visitor who only reads, so `/page` and
  `/posts` do less session work there.
- Marrow sends four security headers, `Cache-Control: private, no-store`,
  `X-Request-Id` and, on pages, a `Link` preload for the stylesheet; Laravel two
  security headers and `x-request-id`.
- Marrow's page links `/app.css?v=<hash>` and has one more style rule, so
  `/page` and `/posts` bodies differ in size (760 and 4687 bytes against 703 and
  4670 at `cf711f8`).
- From `cf711f8`, `marrow serve` also runs a background job thread that asks the
  jobs table for work four times a second, on the same database pool. Laravel Rust
  has no such poller here.
- Templates: Marrow's compile into the binary; Laravel uses MiniJinja at run time.
- Queries: Marrow's query builder; Laravel's models. The exception is Marrow's
  insert, which is SQL with `RETURNING id`, as `marrow make:resource` writes it:
  the builder at `c164348` has no insert that returns the id. Runs saved up to
  2026-12-30 07:45 also used SQL for Marrow's sign-in lookup and did not check
  that email and password were present.
- Laravel's database pool is its default 10. Marrow before the concurrency branch
  has one connection; with it, one writer and a reader per CPU.
- On threaded refs a write that returns rows must use `returning_one`: `scalar`
  goes to a read-only connection and fails with `Error.Transaction`.
- Marrow's page cache is not used: these routes are not declared public.
- `marrow-1w` (threaded refs only) is `WEB_THREADS=1`.
- `laravel-1w` sets `TOKIO_WORKER_THREADS=1`. It is **not** a one-core server:
  database work and hashing still run on other threads.

## Method and limits

- Load: macOS `ab` 2.3 with keep-alive, 1, 50 and 500 connections, 5 s per cell
  (sign-in: a fixed count), 3 repeats interleaved between apps; medians and ranges.
  A fresh server and database for each cell.
- `ab` is one thread. Where its CPU column is near 1.0, **`ab` is the limit, not the
  server**; read the "four ab processes" table for those. Even four may not load a
  many-core server fully.
- `ab` aborts on slow endpoints at 500 connections (`apr_socket_connect`, macOS
  listen backlog of 128). Sign-in at 500 uses the small Python client in `bench.py`.
- Without keep-alive the 16k ephemeral ports limit a run to a few thousand
  requests, so those figures are short samples from one run.
- `ab` reports percentiles of whole requests; over loopback, so no network cost.
- Server CPU is CPU time over wall time (1.0 = one core). Peak memory is RSS
  sampled every 100 ms.
- Timings: each build has its own copy of the app and empty caches
  (`BLOOD_CACHE_DIR`, `CARGO_TARGET_DIR`), so nothing of yours is cleared. Cargo
  runs offline: downloading crates is not counted. "Nothing built yet" for Blood
  means an empty cache with the toolchain installed and packages locked.
