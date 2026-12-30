# Marrow fe990c9 (fe990c9) only (APPS=marrow), 2026-12-30 19:53:37 +0100

```json
{"marrow_ref": "fe990c9", "marrow_sha": "fe990c9", "date": "2026-12-30 19:53:37 +0100", "machine": "Apple M3 Pro", "cores": 12, "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O", "blood": "blood 0.0.28 (#43475fb3, store vintage #b6a0044a)", "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)", "somaxconn": "128", "bcrypt_rounds": "12", "reps": 1, "duration_s": 1, "load_at_start": [3.54150390625, 3.44921875, 3.6494140625], "hash": {"marrow": "argon2id:65536:4:9f462e9618250..."}, "threads": {"marrow": 63}, "load_at_end": [3.568359375, 3.45556640625, 3.6416015625]}
```

| app | startup to first response ms | idle MB |
|---|---|---|
| marrow | 25.6 | 34 |

## Keep-alive, one ab process (median of runs)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| page | 1 | marrow | 25,688 (25,688-25,688) | 0.04 | 0.07 | 0 / 0 | 0.5 | 0.3 | 34 |

## No keep-alive (5000 requests, one run)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| page | 50 | marrow | 20,719 (20,719-20,719) | 2.39 | 2.95 | 0 / 0 | 5.7 | 0.6 | 37 |

## JSON at c=10 while 50 clients sign in

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|

## Four ab processes, 200 connections in all (req/s summed, p99 worst)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| page | 200 | marrow | 127,370 (127,370-127,370) | 1.54 | 2.26 | 0 / 0 | 3.1 | 1.8 | 36 |

## Response sizes (bytes)

| app | endpoint | body | headers |
|---|---|---|---|
| marrow | page | 760 | 505 |
| marrow | posts | 4687 | 506 |
| marrow | json | 359 | 437 |
| marrow | write | 8 | 435 |
| marrow | signin | 36 | 436 |
