# Marrow e708c88 (perf2/all) only (APPS=marrow), 2026-12-30 19:13:46 +0100

```json
{"marrow_ref": "perf2/all", "marrow_sha": "e708c88", "date": "2026-12-30 19:13:46 +0100", "machine": "Apple M3 Pro", "cores": 12, "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O", "blood": "blood 0.0.28 (#43475fb3, store vintage #b6a0044a)", "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)", "somaxconn": "128", "bcrypt_rounds": "12", "reps": 2, "duration_s": 4, "load_at_start": [4.8095703125, 5.8564453125, 6.3564453125], "hash": {"marrow": "argon2id:65536:4:584112f479b16..."}, "threads": {"marrow": 63}, "load_at_end": [8.271484375, 5.935546875, 6.2275390625]}
```

| app | startup to first response ms | idle MB |
|---|---|---|
| marrow | 27.7 | 34 |

## Keep-alive, one ab process (median of runs)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| page | 1 | marrow | 25,564 (24,889-26,239) | 0.04 | 0.09 | 0 / 0 | 0.5 | 0.3 | 34 |
| page | 50 | marrow | 108,557 (105,909-111,205) | 0.43 | 0.90 | 0 / 0 | 2.1 | 1.0 | 35 |
| json | 1 | marrow | 32,786 (31,510-34,061) | 0.03 | 0.04 | 0 / 0 | 0.5 | 0.4 | 34 |
| json | 50 | marrow | 112,372 (107,225-117,519) | 0.42 | 0.87 | 0 / 0 | 1.6 | 1.0 | 35 |
| posts | 1 | marrow | 14,844 (13,870-15,817) | 0.06 | 0.17 | 0 / 0 | 0.7 | 0.2 | 36 |
| posts | 50 | marrow | 90,582 (88,208-92,956) | 0.45 | 1.03 | 0 / 0 | 6.4 | 1.0 | 42 |
| write | 1 | marrow | 12,309 (12,040-12,579) | 0.04 | 0.07 | 0 / 0 | 0.4 | 0.1 | 47 |
| write | 50 | marrow | 17,062 (16,317-17,807) | 0.94 | 22.90 | 0 / 0 | 0.7 | 0.2 | 57 |

## No keep-alive (5000 requests, one run)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| json | 50 | marrow | 20,945 (20,945-20,945) | 2.40 | 3.28 | 0 / 0 | 5.2 | 0.7 | 36 |
| page | 50 | marrow | 21,234 (21,234-21,234) | 2.35 | 2.76 | 0 / 0 | 6.1 | 0.6 | 37 |
| posts | 50 | marrow | 19,433 (19,433-19,433) | 2.55 | 3.24 | 0 / 0 | 6.2 | 0.6 | 51 |

## JSON at c=10 while 50 clients sign in

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|

## Four ab processes, 200 connections in all (req/s summed, p99 worst)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| json | 200 | marrow | 134,623 (133,283-135,962) | 1.45 | 2.07 | 0 / 0 | 2.2 | 1.7 | 36 |
| page | 200 | marrow | 122,913 (119,906-125,920) | 1.56 | 2.32 | 0 / 0 | 3.1 | 1.9 | 36 |
| posts | 200 | marrow | 89,290 (88,614-89,966) | 2.22 | 3.98 | 0 / 0 | 6.9 | 2.0 | 50 |

## Response sizes (bytes)

| app | endpoint | body | headers |
|---|---|---|---|
| marrow | page | 760 | 505 |
| marrow | posts | 4687 | 506 |
| marrow | json | 359 | 437 |
| marrow | write | 8 | 435 |
| marrow | signin | 36 | 436 |
