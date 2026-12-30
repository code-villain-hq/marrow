#!/bin/sh
# Fails when an example app has fallen behind `marrow new`, whose files are
# those of starter/. Run it after changing starter/; it builds nothing.
cd "$(dirname "$0")/.." || exit 1

# What chirper changed on purpose. Every other file of starter/ must be the same.
chirper_own=".gitignore README.md database/migrations.blood database/seeders.blood http/handlers/home.blood jobs/handle.blood public/app.css resources/views/home.blood routes/web.blood"

status=0
behind() {
    echo "behind starter/: $1" >&2
    status=1
}

# Every app that carries Marrow in vendor/ needs what a new app declares.
for workspace in examples/*/workspace.blood; do
    grep -q '"vendor/marrow"' "$workspace" || continue
    app=$(dirname "$workspace")
    while IFS= read -r line; do
        grep -qxF -- "$line" "$app/package.blood" || behind "$app/package.blood lacks: $line"
        case $line in
            *'source: .Blood'*)
                name=${line#*name: \"}
                name=${name%%\"*}
                grep -qF -- "name: \"$name\"" "$app/package.lock" || behind "$app/package.lock lacks $name (blood pkg lock --offline)"
                ;;
        esac
    done <<EOF
$(grep 'Dep {' starter/package.blood)
EOF
    while IFS= read -r line; do
        grep -qxF -- "$line" "$workspace" || behind "$workspace lacks: $line"
    done <<EOF
$(grep -e 'toolchain:' -e 'Grant {' starter/workspace.blood)
EOF
done

for file in $(cd starter && find . -type f ! -path '*/.blood/*' | sed 's|^\./||' | sort); do
    case " $chirper_own " in *" $file "*) continue ;; esac
    cmp -s "starter/$file" "examples/chirper/$file" || behind "examples/chirper/$file differs from starter/$file"
done

exit $status
