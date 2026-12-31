#!/bin/sh
# Generates a new app, turns broadcasting on as the README's "Broadcasting" says,
# makes a handler call another service and builds it: `blood check` alone does
# not see what stops such a build.
cd "$(dirname "$0")/.." || exit 1
tmp=$(mktemp -d) || exit 1
trap 'rm -rf "$tmp"' EXIT

blood build marrow_cli.main -o "$tmp/marrow" >/dev/null || exit 1
cd "$tmp" && ./marrow new live >/dev/null && cd live || exit 1

# edit <file> <sed script>: fails when the script changes nothing.
edit() {
    sed "$2" "$1" >"$tmp/edited" || exit 1
    if cmp -s "$1" "$tmp/edited"; then
        echo "nothing to change in $1" >&2
        exit 1
    fi
    cat "$tmp/edited" >|"$1"
}

edit database/migrations.blood 's|^    // marrow:migrations|    all.append_move(marrow.broadcast_migrations(36))\
&|'
edit main.blood 's|bootstrap.Ticking } { marrow.serve_ticking(options, bootstrap.ticks(), |marrow.Channels.Refuse } { marrow.serve_broadcasting(options, config, |'
# The generated tests run first: the handler below would ask the stubbed client
# for an answer no test gives it.
blood test || exit 1

# A page handler that calls another service, which the build must allow beside
# the live updates.
edit http/handlers/home.blood 's|^pub fn up() .*|pub fn up() -> http.Response needs { sql.Db, http.Client } fails { sql.Error, http.ClientError } {\
    let _ = http.Client.get("https://example.com", http.RequestOptions {})?|'

blood build --dev app.main -o "$tmp/app"
