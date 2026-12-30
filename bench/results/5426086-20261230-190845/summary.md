# Marrow 5426086 (feature/marrow-new) only (APPS=marrow), 2026-12-30 19:08:45 +0100

```json
{"marrow_ref": "feature/marrow-new", "marrow_sha": "5426086", "date": "2026-12-30 19:08:45 +0100", "machine": "Apple M3 Pro", "cores": 12, "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O", "blood": "blood 0.0.28 (#43475fb3, store vintage #b6a0044a)", "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)", "somaxconn": "128", "bcrypt_rounds": "12", "reps": 2, "duration_s": 4, "load_at_start": [5.43408203125, 6.734375, 6.78125], "hash": {"marrow": "argon2id:65536:4:51c37ead51676..."}, "threads": {"marrow": 63}, "load_at_end": [8.07421875, 6.525390625, 6.6298828125]}
```

| app | startup to first response ms | idle MB |
|---|---|---|
| marrow | 25.1 | 34 |

## Keep-alive, one ab process (median of runs)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| page | 1 | marrow | 24,663 (24,478-24,849) | 0.04 | 0.06 | 0 / 0 | 0.5 | 0.3 | 34 |
| page | 50 | marrow | 108,466 (107,959-108,972) | 0.43 | 0.88 | 0 / 0 | 2.3 | 1.0 | 35 |
| json | 1 | marrow | 31,232 (31,159-31,305) | 0.03 | 0.04 | 0 / 0 | 0.5 | 0.4 | 34 |
| json | 50 | marrow | 106,868 (106,837-106,899) | 0.45 | 0.92 | 0 / 0 | 1.6 | 1.0 | 35 |
| posts | 1 | marrow | 13,921 (13,880-13,961) | 0.07 | 0.09 | 0 / 0 | 0.7 | 0.2 | 36 |
| posts | 50 | marrow | 87,765 (87,286-88,244) | 0.45 | 1.09 | 0 / 0 | 7.5 | 1.0 | 43 |
| write | 1 | marrow | 12,457 (12,327-12,586) | 0.04 | 0.08 | 0 / 0 | 0.4 | 0.1 | 47 |
| write | 50 | marrow | 18,428 (18,056-18,800) | 0.91 | 21.21 | 0 / 0 | 0.7 | 0.2 | 58 |

## No keep-alive (5000 requests, one run)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| json | 50 | marrow | 20,621 (20,621-20,621) | 2.38 | 3.52 | 0 / 0 | 5.3 | 0.6 | 36 |
| page | 50 | marrow | 20,135 (20,135-20,135) | 2.46 | 2.87 | 0 / 0 | 6.2 | 0.6 | 37 |
| posts | 50 | marrow | 19,182 (19,182-19,182) | 2.54 | 4.28 | 0 / 0 | 5.9 | 0.6 | 51 |

## JSON at c=10 while 50 clients sign in

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|

## Four ab processes, 200 connections in all (req/s summed, p99 worst)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| json | 200 | marrow | 133,556 (130,624-136,487) | 1.44 | 2.27 | 0 / 0 | 2.2 | 1.8 | 36 |
| page | 200 | marrow | 122,893 (122,872-122,915) | 1.60 | 2.06 | 0 / 0 | 3.5 | 1.9 | 36 |
| posts | 200 | marrow | 88,325 (88,244-88,405) | 1.97 | 16.07 | 0 / 0 | 8.2 | 2.0 | 50 |

## Response sizes (bytes)

| app | endpoint | body | headers |
|---|---|---|---|
| marrow | page | 760 | 505 |
| marrow | posts | 4687 | 506 |
| marrow | json | 359 | 437 |
| marrow | write | 8 | 435 |
| marrow | signin | 36 | 436 |
