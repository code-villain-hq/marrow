# Marrow e708c88 (perf2/all) only (APPS=marrow), 2026-12-30 19:18:46 +0100

```json
{"marrow_ref": "perf2/all", "marrow_sha": "e708c88", "date": "2026-12-30 19:18:46 +0100", "machine": "Apple M3 Pro", "cores": 12, "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O", "blood": "blood 0.0.28 (#43475fb3, store vintage #b6a0044a)", "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)", "somaxconn": "128", "bcrypt_rounds": "12", "reps": 4, "duration_s": 4, "load_at_start": [4.302734375, 5.27978515625, 5.939453125], "hash": {"marrow": "argon2id:65536:4:c45e6e871534c..."}, "threads": {"marrow": 63}, "load_at_end": [3.87548828125, 5.11572265625, 5.86474609375]}
```

| app | startup to first response ms | idle MB |
|---|---|---|
| marrow | 25.2 | 34 |

## Keep-alive, one ab process (median of runs)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| write | 50 | marrow | 18,839 (8,978-18,999) | 0.94 | 19.51 | 0 / 0 | 0.7 | 0.2 | 59 |

## No keep-alive (5000 requests, one run)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|

## JSON at c=10 while 50 clients sign in

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|

## Four ab processes, 200 connections in all (req/s summed, p99 worst)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|

## Response sizes (bytes)

| app | endpoint | body | headers |
|---|---|---|---|
| marrow | page | 760 | 505 |
| marrow | posts | 4687 | 506 |
| marrow | json | 359 | 437 |
| marrow | write | 8 | 435 |
| marrow | signin | 36 | 436 |
