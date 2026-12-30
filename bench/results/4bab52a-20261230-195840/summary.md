# Marrow 4bab52a (feature/marrow-new) only (APPS=marrow), 2026-12-30 19:58:40 +0100

```json
{"marrow_ref": "feature/marrow-new", "marrow_sha": "4bab52a", "date": "2026-12-30 19:58:40 +0100", "machine": "Apple M3 Pro", "cores": 12, "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O", "blood": "blood 0.0.28 (#43475fb3, store vintage #b6a0044a)", "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)", "somaxconn": "128", "bcrypt_rounds": "12", "reps": 1, "duration_s": 1, "load_at_start": [5.3076171875, 4.85595703125, 4.24560546875], "hash": {"marrow": "argon2id:65536:4:c2c55cf2989bb..."}, "threads": {"marrow": 63}, "load_at_end": [5.75048828125, 5.0888671875, 4.36181640625]}
```

| app | startup to first response ms | idle MB |
|---|---|---|
| marrow | 14.1 | 22 |

## Keep-alive, one ab process (median of runs)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| page | 1 | marrow | 25,888 (25,888-25,888) | 0.04 | 0.05 | 0 / 0 | 0.5 | 0.3 | 23 |

## No keep-alive (5000 requests, one run)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| page | 50 | marrow | 20,474 (20,474-20,474) | 2.42 | 2.90 | 0 / 0 | 5.7 | 0.6 | 25 |

## JSON at c=10 while 50 clients sign in

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|

## Four ab processes, 200 connections in all (req/s summed, p99 worst)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| page | 200 | marrow | 125,291 (125,291-125,291) | 1.55 | 2.03 | 0 / 0 | 3.1 | 1.8 | 25 |

## Response sizes (bytes)

| app | endpoint | body | headers |
|---|---|---|---|
| marrow | page | 760 | 505 |
| marrow | posts | 4687 | 506 |
| marrow | json | 359 | 437 |
| marrow | write | 8 | 435 |
| marrow | signin | 36 | 436 |
