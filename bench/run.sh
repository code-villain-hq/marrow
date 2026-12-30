#!/usr/bin/env bash
# Builds both apps in release mode and benchmarks them.
#
#   ./run.sh [marrow-git-ref]      default ref: main
#
# Settings (environment): REPS=3 DURATION=5 BCRYPT_ROUNDS=12 CONC=1,50,500
# ENDPOINTS=page,json,posts,write,signin MARROW_REPO=.. TIMINGS=1 LOAD=1
# APPS=all; APPS=marrow builds and measures only Marrow (compare.py adds the
# saved Laravel Rust figures).
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
repo="${MARROW_REPO:-$here/..}"
ref="${1:-main}"
export PATH="$HOME/.blood/bin:$PATH"
export APPS="${APPS:-all}"
case "$APPS" in all|marrow) ;; *) echo "APPS must be all or marrow, not $APPS" >&2; exit 2 ;; esac

sha="$(git -C "$repo" rev-parse --short "$ref^{commit}")"
work="$here/.work/$sha"
rm -rf "$work"
mkdir -p "$work/src"
echo "== marrow $ref ($sha)"
git -C "$repo" archive "$sha" | tar -x -C "$work/src"
(cd "$work/src" && blood pkg lock && blood build marrow_cli.main -o "$work/marrow")
(cd "$work" && ./marrow new benchapp)
python3 -I "$here/marrow-app/patch.py" "$work/benchapp"
(cd "$work/benchapp" && blood pkg lock && blood check &&
    blood build app.main -o "$work/server" --release --lto full --opt 3 2>&1 | grep -v 'is not a recognized feature')

if [ "$APPS" = all ]; then
    echo "== laravel rust"
    (cd "$here/laravel-app" && cargo build --release --locked)
fi

stamp="$(date +%Y%m%d-%H%M%S)"
out="$here/results/$sha-$stamp"
mkdir -p "$out"
# Build and start-up times first, then the load tests. TIMINGS=0 / LOAD=0 skip one.
if [ "${TIMINGS:-1}" = 1 ]; then
    python3 -I "$here/timings.py" --here "$here" --work "$work" --out "$out"
fi
[ "${LOAD:-1}" = 1 ] || exit 0
python3 -I "$here/bench.py" --here "$here" --work "$work" --out "$out" --ref "$ref" --sha "$sha"
