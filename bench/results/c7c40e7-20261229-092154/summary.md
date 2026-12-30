# Marrow c7c40e7 (feature/marrow-new) vs Laravel Rust 0.7.0, 2026-12-29 09:21:54 +0100

```json
{"marrow_ref": "feature/marrow-new", "marrow_sha": "c7c40e7", "date": "2026-12-29 09:21:54 +0100", "machine": "Apple M3 Pro", "cores": 12, "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O", "blood": "blood 0.0.26 (#26b18274, store vintage #33f2e756)", "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)", "somaxconn": "128", "bcrypt_rounds": "8", "reps": 3, "duration_s": 5, "load_at_start": [5.37255859375, 4.2568359375, 5.28955078125], "hash": {"marrow": "argon2id:499e60a5515c66513ecd7...", "laravel": "$2y$08$IwP9kOei61D9yJw.z9Lr5eR..."}, "threads": {"marrow": 62, "laravel": 14, "laravel-1w": 3}, "load_at_end": [4.6220703125, 4.1533203125, 5.06640625]}
```

| app | startup to first response ms | idle MB |
|---|---|---|
| marrow | 13.4 | 18 |
| laravel | 9.5 | 18 |
| laravel-1w | 9.3 | 17 |

## Keep-alive, one ab process (median of runs)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| write | 1 | marrow | 13,360 (13,172-13,483) | 0.04 | 0.07 | 0 / 0 | 0.3 | 0.1 | 33 |
| write | 1 | laravel | 14,530 (14,440-14,583) | 0.07 | 0.09 | 0 / 0 | 0.9 | 0.1 | 24 |
| write | 1 | laravel-1w | 15,044 (14,959-15,233) | 0.07 | 0.10 | 0 / 0 | 0.8 | 0.1 | 23 |
| write | 50 | marrow | 18,708 (18,607-18,732) | 0.96 | 19.15 | 0 / 0 | 0.6 | 0.2 | 44 |
| write | 50 | laravel | 28,984 (26,438-29,015) | 1.25 | 4.59 | 0 / 0 | 1.8 | 0.3 | 28 |
| write | 50 | laravel-1w | 23,666 (22,629-23,773) | 1.63 | 5.88 | 0 / 0 | 1.2 | 0.2 | 26 |
| write | 500 | marrow | 18,926 (18,011-19,119) | 23.57 | 96.44 | 0 / 0 | 0.6 | 0.2 | 50 |
| write | 500 | laravel | 24,938 (24,396-25,107) | 19.68 | 23.86 | 0 / 0 | 1.7 | 0.2 | 58 |
| write | 500 | laravel-1w | 20,750 (20,226-20,775) | 23.64 | 32.10 | 0 / 0 | 1.2 | 0.2 | 56 |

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
| marrow | page | 721 | 457 |
| marrow | posts | 4648 | 458 |
| marrow | json | 359 | 389 |
| marrow | write | 8 | 387 |
| marrow | signin | 36 | 388 |
| laravel | page | 703 | 1336 |
| laravel | posts | 4670 | 1337 |
| laravel | json | 359 | 219 |
| laravel | write | 8 | 217 |
| laravel | signin | 36 | 218 |
