# Build and start-up times

`run command` is `blood run` for Marrow and `cargo run` for Laravel Rust (both dev builds).
Seconds; median of the runs.

| what | app | median s | min-max | runs | load |
|---|---|---|---|---|---|
| dev: clean build | marrow | 22.368 | 22.368-22.368 | 1 | 4.5 |
| dev: rebuild after a one-line change | marrow | 1.922 | 1.912-1.963 | 3 | 5.2 |
| dev: launch a newly built binary -> first response | marrow | 0.183 | 0.167-0.431 | 5 | 4.9 |
| dev: launch it again -> first response | marrow | 0.015 | 0.015-0.015 | 5 | 4.9 |
| dev: launch with an empty database (migrates) -> response | marrow | 0.069 | 0.068-0.071 | 5 | 4.9 |
| dev: launch -> first response of the home page / | marrow | 0.015 | 0.015-0.157 | 5 | 4.9 |
| release: clean build | marrow | 68.395 | 68.395-68.395 | 1 | 3.3 |
| release: rebuild after a one-line change | marrow | 54.329 | 54.322-54.500 | 3 | 2.6 |
| release: launch a newly built binary -> first response | marrow | 0.169 | 0.160-0.455 | 5 | 2.6 |
| release: launch it again -> first response | marrow | 0.015 | 0.015-0.015 | 5 | 2.6 |
| release: launch with an empty database (migrates) -> response | marrow | 0.071 | 0.068-0.072 | 5 | 2.6 |
| release: launch -> first response of the home page / | marrow | 0.015 | 0.015-0.160 | 5 | 2.6 |
| run command, nothing built yet -> first response | marrow | 12.227 | 12.227-12.227 | 1 | 3.3 |
| run command, nothing changed -> first response | marrow | 0.350 | 0.180-0.354 | 3 | 3.3 |
| run command after a one-line change -> first response | marrow | 1.515 | 1.489-1.557 | 3 | 3.1 |
| dev: clean build | laravel | 32.190 | 32.190-32.190 | 1 | 6.0 |
| dev: rebuild after a one-line change | laravel | 0.830 | 0.825-0.915 | 3 | 6.0 |
| dev: launch a newly built binary -> first response | laravel | 0.790 | 0.783-0.895 | 5 | 5.6 |
| dev: launch it again -> first response | laravel | 0.016 | 0.016-0.017 | 5 | 5.6 |
| release: clean build | laravel | 141.553 | 141.553-141.553 | 1 | 4.2 |
| release: rebuild after a one-line change | laravel | 83.352 | 83.268-83.365 | 3 | 2.3 |
| release: launch a newly built binary -> first response | laravel | 0.246 | 0.236-0.472 | 5 | 2.3 |
| release: launch it again -> first response | laravel | 0.009 | 0.009-0.012 | 5 | 2.3 |
| run command, nothing built yet -> first response | laravel | 33.158 | 33.158-33.158 | 1 | 5.6 |
| run command, nothing changed -> first response | laravel | 1.314 | 1.300-1.349 | 3 | 5.3 |
| run command after a one-line change -> first response | laravel | 2.137 | 2.091-2.248 | 3 | 6.1 |
