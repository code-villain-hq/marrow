# Marrow dd699d3 (dd699d3) vs Laravel Rust 0.7.0, 2026-12-29 09:09:40 +0100

```json
{"marrow_ref": "dd699d3", "marrow_sha": "dd699d3", "date": "2026-12-29 09:09:40 +0100", "machine": "Apple M3 Pro", "cores": 12, "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O", "blood": "blood 0.0.26 (#26b18274, store vintage #33f2e756)", "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)", "somaxconn": "128", "bcrypt_rounds": "8", "reps": 3, "duration_s": 5, "load_at_start": [3.34033203125, 5.8359375, 7.3759765625], "hash": {"marrow": "argon2id:0fefc2bfb7c5dd757eb7b...", "laravel": "$2y$08$edK6S2c0nYSwRoKp3ekus.Q..."}, "threads": {"marrow": 62, "laravel": 14, "laravel-1w": 3}, "load_at_end": [4.3837890625, 5.28076171875, 6.908203125]}
```

| app | startup to first response ms | idle MB |
|---|---|---|
| marrow | 13.4 | 18 |
| laravel | 9.0 | 18 |
| laravel-1w | 9.1 | 17 |

## Keep-alive, one ab process (median of runs)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| write | 1 | marrow | 13,588 (13,552-13,671) | 0.04 | 0.06 | 0 / 0 | 0.3 | 0.1 | 33 |
| write | 1 | laravel | 15,516 (15,470-15,545) | 0.06 | 0.08 | 0 / 0 | 0.8 | 0.1 | 24 |
| write | 1 | laravel-1w | 16,349 (16,305-16,406) | 0.06 | 0.08 | 0 / 0 | 0.7 | 0.1 | 23 |
| write | 50 | marrow | 18,617 (18,532-18,635) | 1.02 | 18.73 | 0 / 0 | 0.6 | 0.2 | 44 |
| write | 50 | laravel | 32,887 (32,701-32,897) | 1.25 | 2.89 | 0 / 0 | 1.9 | 0.3 | 29 |
| write | 50 | laravel-1w | 26,313 (26,068-26,485) | 1.71 | 6.12 | 0 / 0 | 1.1 | 0.2 | 26 |
| write | 500 | marrow | 19,095 (19,032-19,118) | 23.85 | 78.23 | 0 / 0 | 0.6 | 0.3 | 50 |
| write | 500 | laravel | 29,454 (29,334-29,500) | 16.70 | 20.34 | 0 / 0 | 1.9 | 0.3 | 57 |
| write | 500 | laravel-1w | 24,634 (24,434-25,900) | 20.05 | 25.95 | 0 / 0 | 1.2 | 0.2 | 54 |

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
