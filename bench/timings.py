"""Build, rebuild and start-up times for both apps. Called by run.sh after the two
release builds; writes timings.md next to the load results.

Each build here uses its own copy of the app and its own empty caches, so nothing
of yours is cleared. Crates must already be downloaded (cargo runs --offline)."""
import argparse, base64, json, os, shutil, signal, statistics, subprocess, time, urllib.request

ap = argparse.ArgumentParser()
for name in ("here", "work", "out"):
    ap.add_argument("--" + name, required=True)
A = ap.parse_args()

T = os.path.join(A.work, "timing")
shutil.rmtree(T, ignore_errors=True)
os.makedirs(T)
ROWS = []


def base_env(**extra):
    return {"PATH": os.environ["PATH"], "HOME": os.environ["HOME"], **extra}


APPS = {
    "marrow": {
        "source": os.path.join(A.work, "benchapp"), "port": 3161,
        "dir": os.path.join(T, "marrow"), "cache": os.path.join(T, "blood-cache"),
        "edit": "http/handlers/bench.blood",
    },
    "laravel": {
        "source": os.path.join(A.here, "laravel-app"), "port": 3162,
        "dir": os.path.join(T, "laravel"), "cache": os.path.join(T, "cargo-target"),
        "edit": "src/main.rs",
    },
}


def build_env(name):
    if name == "marrow":
        return base_env(BLOOD_CACHE_DIR=APPS[name]["cache"])
    return base_env(CARGO_TARGET_DIR=APPS[name]["cache"])


def build_command(name, profile):
    if name == "marrow":
        out = os.path.join(T, f"server-{profile}")
        flags = ["--release", "--lto", "full", "--opt", "3"] if profile == "release" else []
        return ["blood", "build", "app.main", "-o", out, *flags], out
    flags = ["--release"] if profile == "release" else []
    out = os.path.join(APPS[name]["cache"], "release" if profile == "release" else "debug", "bench-laravel")
    return ["cargo", "build", "--offline", "--locked", *flags], out


def run_command(name):
    return ["blood", "run", "app.main", "--", "serve"] if name == "marrow" else \
        ["cargo", "run", "--offline", "--locked", "--", "serve"]


def fresh_copy(name):
    """The app's sources again, with no caches and no build output."""
    app = APPS[name]
    shutil.rmtree(app["dir"], ignore_errors=True)
    shutil.rmtree(app["cache"], ignore_errors=True)
    shutil.copytree(app["source"], app["dir"], ignore=shutil.ignore_patterns("target", ".blood*", "*.db*"))
    if name == "marrow":
        r = subprocess.run(["blood", "pkg", "lock"], cwd=app["dir"], env=build_env(name),
                           capture_output=True, text=True)
        if r.returncode:
            raise SystemExit("blood pkg lock failed:\n" + r.stdout + r.stderr)


edits = 0


def edit(name):
    """Changes one line of one request handler to text never built before."""
    global edits
    edits += 1
    path = os.path.join(APPS[name]["dir"], APPS[name]["edit"])
    text = open(path).read()
    marker = "item number "
    at = text.index(marker) + len(marker)
    end = text.index('"', at)
    hole = "$i" if name == "marrow" else "{id}"
    with open(path, "w") as f:
        f.write(text[:at] + f"{hole} v{edits}-{time.time_ns()}" + text[end:])


def timed_build(name, profile):
    cmd, out = build_command(name, profile)
    start = time.perf_counter()
    r = subprocess.run(cmd, cwd=APPS[name]["dir"], env=build_env(name), capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"{name} {profile} build failed:\n{r.stdout[-2000:]}\n{r.stderr[-4000:]}")
    return time.perf_counter() - start, out


def server_env(name, db):
    port = APPS[name]["port"]
    if name == "marrow":
        return dict(APP_KEY="0123456789012345678901234567890123456789", APP_PORT=str(port), DB_PATH=db,
                    APP_ENV="production", APP_DEBUG="false", LOG_LEVEL="error", LOG_REQUESTS="false")
    return dict(APP_KEY="base64:" + base64.b64encode(b"01234567890123456789012345678901").decode(),
                APP_ENV="production", APP_DEBUG="false", APP_URL=f"http://127.0.0.1:{port}",
                SERVER_PORT=str(port), DB_CONNECTION="sqlite", DATABASE_URL="sqlite://" + db,
                SESSION_DRIVER="cookie", LOG_LEVEL="error")


def first_response(name, command, path="/page", env=None, fresh_db=False):
    """Seconds from launching `command` to the first 200 for `path`."""
    port = APPS[name]["port"]
    if subprocess.run(["lsof", "-nP", f"-iTCP:{port}", "-sTCP:LISTEN"], capture_output=True).returncode == 0:
        raise SystemExit(f"port {port} is in use; not touching it")
    db = os.path.join(T, name + ".db")
    if fresh_db:
        for suffix in ("", "-wal", "-shm"):
            if os.path.exists(db + suffix):
                os.remove(db + suffix)
    if name == "laravel" and not os.path.exists(db):
        open(db, "w").close()
    log_path = os.path.join(A.out, f"timing-{name}.log")
    with open(log_path, "a") as log:
        start = time.perf_counter()
        # Its own process group: `blood run` and `cargo run` start a child.
        p = subprocess.Popen(command, cwd=APPS[name]["dir"], start_new_session=True,
                             env={**(env or build_env(name)), **server_env(name, db)},
                             stdout=log, stderr=log)
        try:
            while True:
                try:
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}{path}", timeout=5) as r:
                        if r.status == 200:
                            return time.perf_counter() - start
                except OSError:
                    pass
                if p.poll() is not None or time.perf_counter() - start > 900:
                    raise SystemExit(f"{name} never answered {path}, see {log_path}")
                time.sleep(0.002)
        finally:
            try:
                os.killpg(p.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            p.wait(30)
            while subprocess.run(["lsof", "-nP", f"-iTCP:{port}", "-sTCP:LISTEN"],
                                 capture_output=True).returncode == 0:
                time.sleep(0.05)


def record(what, name, values):
    ROWS.append({"what": what, "app": name, "median_s": statistics.median(values),
                 "min_s": min(values), "max_s": max(values), "runs": len(values),
                 "load": os.getloadavg()[0]})
    print(f"{what:58} {name:8} {statistics.median(values):9.3f} s  (load {os.getloadavg()[0]:.1f})", flush=True)


for name in (["marrow"] if os.environ.get("APPS") == "marrow" else APPS):
    for profile in ("dev", "release"):
        fresh_copy(name)
        seconds, binary = timed_build(name, profile)
        record(f"{profile}: clean build", name, [seconds])
        rebuilds = []
        for _ in range(3):
            edit(name)
            rebuilds.append(timed_build(name, profile)[0])
        record(f"{profile}: rebuild after a one-line change", name, rebuilds)

        # A binary macOS has not run before is checked first; copy it to see that.
        new, again, migrate = [], [], []
        for i in range(5):
            copy = os.path.join(T, f"{name}-{profile}-{i}-{time.time_ns()}")
            shutil.copy(binary, copy)
            new.append(first_response(name, [copy, "serve"]))
            again.append(first_response(name, [copy, "serve"]))
            if name == "marrow":
                migrate.append(first_response(name, [copy, "serve"], fresh_db=True))
            os.remove(copy)
        record(f"{profile}: launch a newly built binary -> first response", name, new)
        record(f"{profile}: launch it again -> first response", name, again)
        if name == "marrow":
            record(f"{profile}: launch with an empty database (migrates) -> response", name, migrate)
            record(f"{profile}: launch -> first response of the home page /", name,
                   [first_response(name, [binary, "serve"], "/") for _ in range(5)])

    # How an app is started in development: one command that builds and serves.
    fresh_copy(name)
    record("run command, nothing built yet -> first response", name, [first_response(name, run_command(name))])
    record("run command, nothing changed -> first response", name,
           [first_response(name, run_command(name)) for _ in range(3)])
    changed = []
    for _ in range(3):
        edit(name)
        changed.append(first_response(name, run_command(name)))
    record("run command after a one-line change -> first response", name, changed)

with open(os.path.join(A.out, "timings.json"), "w") as f:
    json.dump(ROWS, f, indent=1)
lines = ["# Build and start-up times", "",
         "`run command` is `blood run` for Marrow and `cargo run` for Laravel Rust (both dev builds).",
         "Seconds; median of the runs.", "",
         "| what | app | median s | min-max | runs | load |", "|---|---|---|---|---|---|"]
lines += [f"| {r['what']} | {r['app']} | {r['median_s']:.3f} | {r['min_s']:.3f}-{r['max_s']:.3f} | "
          f"{r['runs']} | {r['load']:.1f} |" for r in ROWS]
with open(os.path.join(A.out, "timings.md"), "w") as f:
    f.write("\n".join(lines) + "\n")
shutil.rmtree(T, ignore_errors=True)
