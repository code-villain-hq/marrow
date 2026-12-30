# Build and start-up times

`run command` is `blood run` for Marrow and `cargo run` for Laravel Rust (both dev builds).
Seconds; median of the runs.

| what | app | median s | min-max | runs | load |
|---|---|---|---|---|---|
| dev: clean build | marrow | 21.035 | 21.035-21.035 | 1 | 6.4 |
| dev: rebuild after a one-line change | marrow | 1.764 | 1.757-1.818 | 3 | 6.2 |
| dev: launch a newly built binary -> first response | marrow | 0.116 | 0.110-0.323 | 5 | 5.9 |
| dev: launch it again -> first response | marrow | 0.013 | 0.013-0.013 | 5 | 5.9 |
| dev: launch with an empty database (migrates) -> response | marrow | 0.061 | 0.060-0.063 | 5 | 5.9 |
| dev: launch -> first response of the home page / | marrow | 0.013 | 0.013-0.119 | 5 | 5.9 |
| release: clean build | marrow | 61.951 | 61.951-61.951 | 1 | 5.6 |
| release: rebuild after a one-line change | marrow | 47.663 | 47.562-47.988 | 3 | 4.8 |
| release: launch a newly built binary -> first response | marrow | 0.138 | 0.135-0.343 | 5 | 4.7 |
| release: launch it again -> first response | marrow | 0.013 | 0.013-0.013 | 5 | 4.7 |
| release: launch with an empty database (migrates) -> response | marrow | 0.061 | 0.060-0.064 | 5 | 4.7 |
| release: launch -> first response of the home page / | marrow | 0.013 | 0.013-0.143 | 5 | 4.7 |
| run command, nothing built yet -> first response | marrow | 11.829 | 11.829-11.829 | 1 | 4.9 |
| run command, nothing changed -> first response | marrow | 0.185 | 0.181-0.340 | 3 | 4.9 |
| run command after a one-line change -> first response | marrow | 1.393 | 1.390-1.427 | 3 | 4.6 |
| dev: clean build | laravel | 37.058 | 37.058-37.058 | 1 | 7.1 |
| dev: rebuild after a one-line change | laravel | 0.951 | 0.894-1.001 | 3 | 6.9 |
| dev: launch a newly built binary -> first response | laravel | 0.793 | 0.786-0.907 | 5 | 6.5 |
| dev: launch it again -> first response | laravel | 0.017 | 0.017-0.018 | 5 | 6.5 |
| release: clean build | laravel | 152.495 | 152.495-152.495 | 1 | 4.4 |
| release: rebuild after a one-line change | laravel | 87.547 | 87.462-87.859 | 3 | 4.6 |
| release: launch a newly built binary -> first response | laravel | 0.244 | 0.243-0.478 | 5 | 4.6 |
| release: launch it again -> first response | laravel | 0.011 | 0.010-0.011 | 5 | 4.6 |
| run command, nothing built yet -> first response | laravel | 38.209 | 38.209-38.209 | 1 | 7.8 |
| run command, nothing changed -> first response | laravel | 1.285 | 1.284-1.290 | 3 | 7.6 |
| run command after a one-line change -> first response | laravel | 2.143 | 2.116-2.265 | 3 | 7.5 |
