# Marrow 5426086 (feature/marrow-new) only (APPS=marrow), 2026-12-30 19:20:42 +0100

```json
{"marrow_ref": "feature/marrow-new", "marrow_sha": "5426086", "date": "2026-12-30 19:20:42 +0100", "machine": "Apple M3 Pro", "cores": 12, "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O", "blood": "blood 0.0.28 (#43475fb3, store vintage #b6a0044a)", "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)", "somaxconn": "128", "bcrypt_rounds": "12", "reps": 4, "duration_s": 4, "load_at_start": [3.96044921875, 4.8623046875, 5.6884765625], "hash": {"marrow": "argon2id:65536:4:2ba94c9a5065b..."}, "threads": {"marrow": 63}, "load_at_end": [3.52197265625, 4.70751953125, 5.61328125]}
```

| app | startup to first response ms | idle MB |
|---|---|---|
| marrow | 27.0 | 34 |

## Keep-alive, one ab process (median of runs)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| write | 50 | marrow | 17,305 (16,905-17,576) | 0.96 | 22.69 | 0 / 0 | 0.7 | 0.2 | 57 |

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
