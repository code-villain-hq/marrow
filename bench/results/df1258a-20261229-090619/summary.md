# Marrow df1258a (df1258a) vs Laravel Rust 0.7.0, 2026-12-29 09:06:19 +0100

```json
{"marrow_ref": "df1258a", "marrow_sha": "df1258a", "date": "2026-12-29 09:06:19 +0100", "machine": "Apple M3 Pro", "cores": 12, "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O", "blood": "blood 0.0.26 (#26b18274, store vintage #33f2e756)", "rustc": "rustc 1.100.1 (20ddd0171 2026-11-25)", "somaxconn": "128", "bcrypt_rounds": "8", "reps": 3, "duration_s": 5, "load_at_start": [3.54736328125, 7.90673828125, 8.3564453125], "hash": {"marrow": "argon2id:c0a1c6cef32956f8c8ea9...", "laravel": "$2y$08$2DgBQ/n8rk6hsbk/D5IsdeI..."}, "threads": {"marrow": 62, "laravel": 14, "laravel-1w": 3}, "load_at_end": [4.5791015625, 6.57568359375, 7.734375]}
```

| app | startup to first response ms | idle MB |
|---|---|---|
| marrow | 7.1 | 18 |
| laravel | 8.9 | 18 |
| laravel-1w | 9.0 | 17 |

## Keep-alive, one ab process (median of runs)

| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |
|---|---|---|---|---|---|---|---|---|---|
| write | 1 | marrow | 17,885 (17,846-17,924) | 0.04 | 0.06 | 0 / 0 | 0.4 | 0.2 | 34 |
| write | 1 | laravel | 15,526 (15,484-15,660) | 0.06 | 0.08 | 0 / 0 | 0.8 | 0.1 | 24 |
| write | 1 | laravel-1w | 16,401 (16,397-17,027) | 0.06 | 0.08 | 0 / 0 | 0.7 | 0.1 | 23 |
| write | 50 | marrow | 29,312 (28,203-29,417) | 0.61 | 18.75 | 0 / 0 | 0.8 | 0.3 | 46 |
| write | 50 | laravel | 32,830 (32,549-33,041) | 1.24 | 2.90 | 0 / 0 | 1.9 | 0.3 | 29 |
| write | 50 | laravel-1w | 26,515 (26,211-26,607) | 1.70 | 6.01 | 0 / 0 | 1.1 | 0.2 | 26 |
| write | 500 | marrow | 29,103 (29,064-29,250) | 18.04 | 58.90 | 0 / 0 | 0.8 | 0.3 | 51 |
| write | 500 | laravel | 29,679 (29,371-29,858) | 16.58 | 20.16 | 0 / 0 | 1.9 | 0.3 | 57 |
| write | 500 | laravel-1w | 24,434 (24,430-24,440) | 20.20 | 25.84 | 0 / 0 | 1.2 | 0.2 | 54 |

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
| marrow | page | 702 | 1019 |
| marrow | posts | 4629 | 1020 |
| marrow | json | 359 | 355 |
| marrow | write | 8 | 353 |
| marrow | signin | 36 | 354 |
| laravel | page | 703 | 1336 |
| laravel | posts | 4670 | 1337 |
| laravel | json | 359 | 219 |
| laravel | write | 8 | 217 |
| laravel | signin | 36 | 218 |
