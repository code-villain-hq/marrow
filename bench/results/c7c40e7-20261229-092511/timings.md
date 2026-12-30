# Build and start-up times

`run command` is `blood run` for Marrow and `cargo run` for Laravel Rust (both dev builds).
Seconds; median of the runs.

| what | app | median s | min-max | runs | load |
|---|---|---|---|---|---|
| dev: clean build | marrow | 16.518 | 16.518-16.518 | 1 | 6.6 |
| dev: rebuild after a one-line change | marrow | 1.694 | 1.689-1.749 | 3 | 7.2 |
| dev: launch a newly built binary -> first response | marrow | 0.182 | 0.171-0.474 | 5 | 6.9 |
| dev: launch it again -> first response | marrow | 0.013 | 0.013-0.013 | 5 | 6.9 |
| dev: launch with an empty database (migrates) -> response | marrow | 0.060 | 0.055-0.061 | 5 | 6.9 |
| dev: launch -> first response of the home page / | marrow | 0.013 | 0.013-0.189 | 5 | 6.9 |
| release: clean build | marrow | 43.955 | 43.955-43.955 | 1 | 4.7 |
| release: rebuild after a one-line change | marrow | 33.868 | 33.537-34.728 | 3 | 14.0 |
| release: launch a newly built binary -> first response | marrow | 0.189 | 0.163-0.460 | 5 | 14.0 |
| release: launch it again -> first response | marrow | 0.013 | 0.013-0.013 | 5 | 14.0 |
| release: launch with an empty database (migrates) -> response | marrow | 0.061 | 0.060-0.064 | 5 | 14.0 |
| release: launch -> first response of the home page / | marrow | 0.013 | 0.013-0.172 | 5 | 13.2 |
| run command, nothing built yet -> first response | marrow | 10.222 | 10.222-10.222 | 1 | 9.5 |
| run command, nothing changed -> first response | marrow | 0.156 | 0.152-0.286 | 3 | 8.9 |
| run command after a one-line change -> first response | marrow | 1.346 | 1.309-1.363 | 3 | 8.6 |
| dev: clean build | laravel | 35.178 | 35.178-35.178 | 1 | 8.9 |
| dev: rebuild after a one-line change | laravel | 0.833 | 0.830-1.189 | 3 | 8.9 |
| dev: launch a newly built binary -> first response | laravel | 0.831 | 0.829-0.937 | 5 | 8.5 |
| dev: launch it again -> first response | laravel | 0.018 | 0.017-0.019 | 5 | 8.5 |
| release: clean build | laravel | 144.370 | 144.370-144.370 | 1 | 4.6 |
| release: rebuild after a one-line change | laravel | 84.546 | 84.269-84.776 | 3 | 2.8 |
| release: launch a newly built binary -> first response | laravel | 0.322 | 0.304-0.612 | 5 | 2.8 |
| release: launch it again -> first response | laravel | 0.009 | 0.009-0.009 | 5 | 2.8 |
| run command, nothing built yet -> first response | laravel | 33.966 | 33.966-33.966 | 1 | 5.7 |
| run command, nothing changed -> first response | laravel | 1.375 | 1.372-1.384 | 3 | 5.4 |
| run command after a one-line change -> first response | laravel | 2.131 | 2.128-2.188 | 3 | 5.2 |
