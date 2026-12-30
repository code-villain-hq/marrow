# Build and start-up times

`run command` is `blood run` for Marrow and `cargo run` for Laravel Rust (both dev builds).
Seconds; median of the runs.

| what | app | median s | min-max | runs | load |
|---|---|---|---|---|---|
| dev: clean build | marrow | 16.496 | 16.496-16.496 | 1 | 5.8 |
| dev: rebuild after a one-line change | marrow | 1.671 | 1.618-1.863 | 3 | 5.6 |
| dev: launch a newly built binary -> first response | marrow | 0.168 | 0.162-0.333 | 5 | 5.6 |
| dev: launch it again -> first response | marrow | 0.006 | 0.005-0.008 | 5 | 5.6 |
| dev: launch with an empty database (migrates) -> response | marrow | 0.047 | 0.043-0.052 | 5 | 5.6 |
| dev: launch -> first response of the home page / | marrow | 0.005 | 0.005-0.167 | 5 | 5.6 |
| release: clean build | marrow | 49.602 | 49.602-49.602 | 1 | 6.7 |
| release: rebuild after a one-line change | marrow | 36.083 | 35.980-37.192 | 3 | 6.8 |
| release: launch a newly built binary -> first response | marrow | 0.198 | 0.160-0.262 | 5 | 6.8 |
| release: launch it again -> first response | marrow | 0.005 | 0.005-0.005 | 5 | 6.8 |
| release: launch with an empty database (migrates) -> response | marrow | 0.042 | 0.039-0.046 | 5 | 6.8 |
| release: launch -> first response of the home page / | marrow | 0.005 | 0.005-0.167 | 5 | 6.8 |
| run command, nothing built yet -> first response | marrow | 11.127 | 11.127-11.127 | 1 | 6.4 |
| run command, nothing changed -> first response | marrow | 0.171 | 0.142-0.277 | 3 | 6.4 |
| run command after a one-line change -> first response | marrow | 1.341 | 1.297-1.347 | 3 | 6.4 |
| dev: clean build | laravel | 44.263 | 44.263-44.263 | 1 | 10.6 |
| dev: rebuild after a one-line change | laravel | 0.805 | 0.791-1.185 | 3 | 10.9 |
| dev: launch a newly built binary -> first response | laravel | 0.868 | 0.847-1.107 | 5 | 10.9 |
| dev: launch it again -> first response | laravel | 0.017 | 0.016-0.028 | 5 | 10.9 |
| release: clean build | laravel | 162.880 | 162.880-162.880 | 1 | 5.9 |
| release: rebuild after a one-line change | laravel | 92.979 | 92.502-111.432 | 3 | 5.4 |
| release: launch a newly built binary -> first response | laravel | 0.310 | 0.295-0.472 | 5 | 5.4 |
| release: launch it again -> first response | laravel | 0.009 | 0.009-0.012 | 5 | 5.4 |
| run command, nothing built yet -> first response | laravel | 37.273 | 37.273-37.273 | 1 | 9.1 |
| run command, nothing changed -> first response | laravel | 1.365 | 1.344-1.388 | 3 | 8.6 |
| run command after a one-line change -> first response | laravel | 2.357 | 2.179-2.411 | 3 | 8.2 |
