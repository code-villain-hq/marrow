"""Runs the load tests against the two release builds. Called by run.sh."""
import argparse, asyncio, base64, csv, json, os, platform, re, shutil, signal, sqlite3
import statistics, subprocess, threading, time, urllib.error, urllib.request

ap = argparse.ArgumentParser()
for name in ("here", "work", "out", "ref", "sha"):
    ap.add_argument("--" + name, required=True)
A = ap.parse_args()

REPS = int(os.environ.get("REPS", "3"))
DURATION = int(os.environ.get("DURATION", "5"))
ROUNDS = os.environ.get("BCRYPT_ROUNDS", "12")  # Laravel Rust's default
CONC = [int(x) for x in os.environ.get("CONC", "1,50,500").split(",")]
ENDPOINTS = os.environ.get("ENDPOINTS", "page,json,posts,write,signin").split(",")
PASSWORD = "correct horse battery staple"
EMAIL = "bench@example.com"
SIGNIN_REQUESTS = {1: 200, 50: 1000, 500: 2000}

PATHS = {"page": "/page", "json": "/stateless/json", "posts": "/posts",
         "write": "/stateless/notes", "signin": "/stateless/signin"}
BODIES = {"write": "title=A+note&body=" + "Some+text+for+the+note.+" * 4,
          "signin": f"email={EMAIL}&password={PASSWORD.replace(' ', '+')}"}
ONLY_MARROW = os.environ.get("APPS") == "marrow"  # no Laravel, no marrow-1w
FRAMEWORKS = ["marrow"] if ONLY_MARROW else ["marrow", "laravel"]
VARIANTS = ["marrow"] if ONLY_MARROW else ["marrow", "laravel", "laravel-1w"]
PORTS = {"marrow": 3161, "marrow-1w": 3161, "laravel": 3162, "laravel-1w": 3162}

LARAVEL = os.path.join(A.here, "laravel-app")
BINS = {"marrow": os.path.join(A.work, "server"),
        "laravel": os.path.join(LARAVEL, "target/release/bench-laravel")}


def kind_of(v):
    return "marrow" if v.startswith("marrow") else "laravel"


def db_path(v):
    """laravel-1w is the same application as laravel, with the same database."""
    return os.path.join(A.work, kind_of(v) + ".db")


def environment(v):
    env = {"PATH": os.environ["PATH"], "HOME": os.environ["HOME"]}
    port = PORTS[v]
    if v.startswith("marrow"):
        env.update(APP_KEY="0123456789012345678901234567890123456789",
                   APP_PORT=str(port), DB_PATH=db_path(v),
                   # `marrow new` writes APP_ENV=local to the app's .env, which
                   # these override: the same settings as Laravel below.
                   APP_ENV="production", APP_DEBUG="false", LOG_LEVEL="error",
                   LOG_REQUESTS="false")  # read by refs that have the switch
        if v == "marrow-1w":
            env["WEB_THREADS"] = "1"
    else:
        env.update(APP_KEY="base64:" + base64.b64encode(b"01234567890123456789012345678901").decode(),
                   APP_ENV="production", APP_DEBUG="false",
                   APP_URL=f"http://127.0.0.1:{port}", SERVER_PORT=str(port),
                   DB_CONNECTION="sqlite", DATABASE_URL="sqlite://" + db_path(v),
                   SESSION_DRIVER="cookie", BCRYPT_ROUNDS=ROUNDS, LOG_LEVEL="error")
        if v == "laravel-1w":
            env["TOKIO_WORKER_THREADS"] = "1"
    return env


def url(v, path):
    return f"http://127.0.0.1:{PORTS[v]}{path}"


def http(v, path, body=None, timeout=10):
    data = body.encode() if body is not None else None
    req = urllib.request.Request(url(v, path), data=data)
    if data is not None:
        req.add_header("Content-Type", "application/x-www-form-urlencoded")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read(), r.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read(), e.headers


THREADED = any("WEB_THREADS" in open(os.path.join(d, f)).read()
               for d, _, files in os.walk(os.path.join(A.work, "benchapp", "vendor"))
               for f in files if f.endswith(".blood"))


def port_busy(port):
    return subprocess.run(["lsof", "-nP", f"-iTCP:{port}", "-sTCP:LISTEN"],
                          capture_output=True).returncode == 0


class Server:
    def __init__(self, v):
        self.v = v

    def __enter__(self):
        if port_busy(PORTS[self.v]):
            raise SystemExit(f"port {PORTS[self.v]} is in use; not touching it")
        kind = kind_of(self.v)
        cwd = os.path.join(A.work, "benchapp") if kind == "marrow" else LARAVEL
        self.log = open(os.path.join(A.out, self.v + ".log"), "a")
        start = time.perf_counter()
        self.p = subprocess.Popen([BINS[kind], "serve"], cwd=cwd, env=environment(self.v),
                                  stdout=self.log, stderr=self.log)
        while True:
            if self.p.poll() is not None:
                raise SystemExit(f"{self.v} exited at start, see {self.log.name}")
            try:
                if http(self.v, PATHS["json"], timeout=1)[0] == 200:
                    break
            except OSError:
                pass
            if time.perf_counter() - start > 20:
                self.p.kill()
                raise SystemExit(f"{self.v} did not answer within 20s")
            time.sleep(0.001)
        self.startup_ms = (time.perf_counter() - start) * 1000
        return self

    def __exit__(self, *exc):
        self.p.send_signal(signal.SIGTERM)
        try:
            self.p.wait(30)
        except subprocess.TimeoutExpired:
            self.p.kill()
            self.p.wait()
        self.log.close()

    def ps(self, field):
        out = subprocess.run(["ps", "-o", field + "=", "-p", str(self.p.pid)],
                             capture_output=True, text=True).stdout.strip()
        return out

    def cpu_seconds(self):
        total = 0.0
        for part in self.ps("time").replace("-", ":").split(":"):
            total = total * 60 + float(part)
        return total

    def rss_mb(self):
        out = self.ps("rss")
        return int(out) / 1024 if out else 0.0


class Sampler(threading.Thread):
    def __init__(self, server):
        super().__init__(daemon=True)
        self.server, self.peak, self.done = server, 0.0, threading.Event()

    def run(self):
        while not self.done.is_set():
            self.peak = max(self.peak, self.server.rss_mb())
            self.done.wait(0.1)


def prepare():
    """A migrated, seeded database per framework, copied fresh for every cell."""
    schema = open(os.path.join(A.here, "shared/schema.sql")).read()
    for v in FRAMEWORKS:
        for suffix in ("", "-wal", "-shm"):
            if os.path.exists(db_path(v) + suffix):
                os.remove(db_path(v) + suffix)
        db = sqlite3.connect(db_path(v))
        db.executescript(schema)
        db.close()
    for v in FRAMEWORKS:
        if v == "marrow":
            hashed = subprocess.run([BINS["marrow"], "hash", PASSWORD], capture_output=True,
                                    text=True, check=True).stdout.strip()
        with Server(v):
            if v == "laravel":
                hashed = http(v, "/stateless/hash")[1].decode()
        db = sqlite3.connect(db_path(v))
        db.execute("INSERT INTO members(email, password) VALUES (?, ?)", (EMAIL, hashed))
        db.commit()
        db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        db.close()
        shutil.copy(db_path(v), db_path(v) + ".template")
        META.setdefault("hash", {})[v] = hashed[:30] + "..."


def reset(v):
    for suffix in ("", "-wal", "-shm"):
        if os.path.exists(db_path(v) + suffix):
            os.remove(db_path(v) + suffix)
    shutil.copy(db_path(v) + ".template", db_path(v))


def check(ok, what):
    if not ok:
        raise SystemExit("verification failed: " + what)


def verify(v):
    """Every endpoint must do its real work before it is worth timing."""
    reset(v)
    sizes = {}
    with Server(v):
        for name in ("page", "posts", "json", "write", "signin"):
            status, body, headers = http(v, PATHS[name], BODIES.get(name))
            want = 201 if name == "write" else 200
            check(status == want, f"{v} {name} status {status}: {body[:300]}")
            if name == "page":
                check(b"plain page rendered by the framework" in body, f"{v} page body")
            if name == "posts":
                check(body.count(b"<article>") == 20 and b"Post number 1000<" in body, f"{v} posts body")
            if name == "json":
                check(len(json.loads(body)["items"]) == 10, f"{v} json body")
            if name == "write":
                check("id" in json.loads(body), f"{v} write body")
            if name == "signin":
                check(json.loads(body)["email"] == EMAIL, f"{v} signin body")
            sizes[name] = {"body": len(body), "headers": sum(len(k) + len(x) + 4 for k, x in headers.items())}
        check(http(v, PATHS["signin"], f"email={EMAIL}&password=wrong")[0] == 422, f"{v} wrong password")
        check(http(v, PATHS["write"], "title=&body=")[0] == 422, f"{v} invalid write")
        check(http(v, PATHS["signin"], "email=&password=")[0] == 422, f"{v} empty sign-in")
        db = sqlite3.connect(db_path(v))
        check(db.execute("SELECT COUNT(*) FROM notes").fetchone()[0] == 1, f"{v} write stored")
        check(db.execute("PRAGMA journal_mode").fetchone()[0] == "wal", f"{v} not in WAL mode")
        db.close()
    return sizes


def ab_command(v, endpoint, conc, tag, keepalive=True, requests=None):
    out_csv = os.path.join(A.work, f"ab-{tag}.csv")
    cmd = ["ab", "-r", "-l", "-q", "-s", "120", "-e", out_csv]
    if keepalive:
        cmd.append("-k")
    if requests:
        cmd += ["-n", str(requests)]
    elif endpoint == "signin":
        cmd += ["-n", str(SIGNIN_REQUESTS.get(conc, 1000))]
    else:
        cmd += ["-t", str(DURATION), "-n", "1000000"]  # -t must come before -n
    cmd += ["-c", str(conc)]
    if endpoint in BODIES:
        body_file = os.path.join(A.work, endpoint + ".body")
        with open(body_file, "w") as f:
            f.write(BODIES[endpoint])
        cmd += ["-p", body_file, "-T", "application/x-www-form-urlencoded"]
    cmd.append(url(v, PATHS[endpoint]))
    return cmd, out_csv


def run_ab(commands):
    """Runs one or more ab processes at once; returns each result."""
    started = time.perf_counter()
    procs = []
    for cmd, out_csv in commands:
        if os.path.exists(out_csv):
            os.remove(out_csv)
        out = open(out_csv + ".out", "w+")
        procs.append((subprocess.Popen(cmd, stdout=out, stderr=out), out, out_csv))
    results = []
    for p, out, out_csv in procs:
        _, status, usage = os.wait4(p.pid, 0)
        p.returncode = os.waitstatus_to_exitcode(status)
        wall = time.perf_counter() - started
        out.seek(0)
        text = out.read()
        out.close()

        def num(label, default=0.0):
            m = re.search(rf"^\s*{label}:\s+([\d.]+)", text, re.M)
            return float(m.group(1)) if m else default

        pct = {}
        if os.path.exists(out_csv):
            with open(out_csv) as f:
                for row in list(csv.reader(f))[1:]:
                    pct[int(row[0])] = float(row[1])
        r = {"rps": num("Requests per second"), "complete": int(num("Complete requests")),
             "failed": int(num("Failed requests")), "non2xx": int(num("Non-2xx responses")),
             "keepalive": int(num("Keep-Alive requests")), "p50": pct.get(50), "p99": pct.get(99),
             "client_cores": (usage.ru_utime + usage.ru_stime) / wall, "exit": p.returncode}
        if p.returncode != 0:
            r["ab_error"] = text[-400:]
        results.append(r)
    return results


def run_own_client(v, endpoint, conc, total):
    """A keep-alive client for slow endpoints at high concurrency, where macOS ab aborts
    with apr_socket_connect (37). It connects in batches under the listen backlog, then
    sends `total` requests. Too slow a client for the fast endpoints: they use ab."""
    body = BODIES[endpoint].encode()
    request = (f"POST {PATHS[endpoint]} HTTP/1.1\r\nHost: 127.0.0.1:{PORTS[v]}\r\n"
               f"Content-Type: application/x-www-form-urlencoded\r\n"
               f"Content-Length: {len(body)}\r\n\r\n").encode() + body

    async def main():
        conns = []
        for i in range(0, conc, 50):
            conns += await asyncio.gather(
                *[asyncio.open_connection("127.0.0.1", PORTS[v]) for _ in range(min(50, conc - i))])
        left, latencies, errors = total, [], [0, 0]

        async def worker(reader, writer):
            nonlocal left
            while left > 0:
                left -= 1
                t = time.perf_counter()
                try:
                    writer.write(request)
                    head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 120)
                    size = int(re.search(rb"content-length:\s*(\d+)", head, re.I).group(1))
                    await reader.readexactly(size)
                except (OSError, asyncio.IncompleteReadError, TimeoutError):
                    errors[0] += 1
                    return
                latencies.append((time.perf_counter() - t) * 1000)
                if head.split()[1] != b"200":
                    errors[1] += 1
            writer.close()

        start = time.perf_counter()
        await asyncio.gather(*[worker(*c) for c in conns])
        return time.perf_counter() - start, sorted(latencies), errors

    cpu = time.process_time()
    wall, latencies, errors = asyncio.run(main())
    n = len(latencies)
    return {"rps": n / wall, "complete": n, "failed": errors[0] + (total - n - errors[0]),
            "non2xx": errors[1], "keepalive": n, "p50": latencies[n // 2] if n else None,
            "p99": latencies[min(n - 1, n * 99 // 100)] if n else None,
            "client_cores": (time.process_time() - cpu) / wall, "exit": 0, "client": "python"}


def cell(v, endpoint, conc, keepalive=True, requests=None, clients=1):
    reset(v)
    with Server(v) as s:
        warm = 5 if endpoint == "signin" else 200
        run_ab([ab_command(v, endpoint, 1, "warm", keepalive, warm)])
        sampler = Sampler(s)
        sampler.start()
        load = os.getloadavg()[0]
        cpu0, t0 = s.cpu_seconds(), time.perf_counter()
        if endpoint == "signin" and conc > 100:
            results = [run_own_client(v, endpoint, conc, SIGNIN_REQUESTS.get(conc, 2000))]
        else:
            results = run_ab([ab_command(v, endpoint, conc // clients, f"run{i}", keepalive, requests)
                              for i in range(clients)])
        wall = time.perf_counter() - t0
        cpu = s.cpu_seconds() - cpu0
        sampler.done.set()
        sampler.join()
        alive = s.p.poll() is None
        stored = None
        if endpoint == "write":
            db = sqlite3.connect(db_path(v))
            stored = db.execute("SELECT COUNT(*) FROM notes").fetchone()[0]
            db.close()
    r = dict(results[0])
    for other in results[1:]:
        for k in ("rps", "complete", "failed", "non2xx", "keepalive", "client_cores"):
            r[k] += other[k]
        r["p99"] = max(r["p99"] or 0, other["p99"] or 0)
    if stored is not None:
        check(stored >= r["complete"] - r["non2xx"], f"{v}: {r['complete']} writes answered, {stored} stored")
    r.update(variant=v, endpoint=endpoint, conc=conc, server_cores=cpu / wall,
             peak_mb=sampler.peak, load=load, alive=alive, stored=stored)
    print(f"{v:11} {endpoint:7} c={conc:<4} {r['rps']:>10.1f} req/s p50={r['p50']} p99={r['p99']} "
          f"failed={r['failed']} non2xx={r['non2xx']} srv={r['server_cores']:.1f}cpu "
          f"ab={r['client_cores']:.1f}cpu {r['peak_mb']:.0f}MB load={load:.1f}", flush=True)
    if "ab_error" in r:
        print("    ab:", r["ab_error"].strip().splitlines()[-1], flush=True)
    return r


def med(rows, key):
    values = [r[key] for r in rows if r.get(key) is not None]
    return statistics.median(values) if values else float("nan")


def table(rows):
    out = ["| endpoint | c | app | req/s (min-max) | p50 ms | p99 ms | failed / non-2xx | server CPU | ab CPU | peak MB |",
           "|---|---|---|---|---|---|---|---|---|---|"]
    keys = []
    for r in rows:
        if (r["endpoint"], r["conc"]) not in keys:
            keys.append((r["endpoint"], r["conc"]))
    for endpoint, conc in keys:
        for v in VARIANTS + ["marrow-1w"]:
            g = [r for r in rows if (r["variant"], r["endpoint"], r["conc"]) == (v, endpoint, conc)]
            if not g:
                continue
            broken = " (ab aborted)" if any(r["exit"] for r in g) else ""
            out.append(
                f"| {endpoint} | {conc} | {v} | {med(g, 'rps'):,.0f} ({min(r['rps'] for r in g):,.0f}-"
                f"{max(r['rps'] for r in g):,.0f}){broken} | {med(g, 'p50'):.2f} | {med(g, 'p99'):.2f} | "
                f"{sum(r['failed'] for r in g)} / {sum(r['non2xx'] for r in g)} | {med(g, 'server_cores'):.1f} | "
                f"{med(g, 'client_cores'):.1f} | {max(r['peak_mb'] for r in g):.0f} |")
    return "\n".join(out)


def command_output(*cmd):
    return subprocess.run(cmd, capture_output=True, text=True).stdout.strip()


META = {"marrow_ref": A.ref, "marrow_sha": A.sha, "date": time.strftime("%F %T %z"),
        "machine": command_output("sysctl", "-n", "machdep.cpu.brand_string"),
        "cores": os.cpu_count(), "os": platform.platform(),
        "blood": command_output("blood", "--version"), "rustc": command_output("rustc", "--version"),
        "somaxconn": command_output("sysctl", "-n", "kern.ipc.somaxconn"),
        "bcrypt_rounds": ROUNDS, "reps": REPS, "duration_s": DURATION,
        "load_at_start": os.getloadavg()}
prepare()
META["sizes"] = {v: verify(v) for v in VARIANTS}

startup = {}
for v in VARIANTS:
    times, idle = [], []
    reset(v)
    for _ in range(10):
        with Server(v) as s:
            times.append(s.startup_ms)
            idle.append(s.rss_mb())
            if len(times) == 1:
                META.setdefault("threads", {})[v] = len(command_output("ps", "-M", "-p", str(s.p.pid)).splitlines()) - 1
    startup[v] = {"startup_ms": statistics.median(times), "idle_mb": statistics.median(idle)}
    print(v, "startup", startup[v], flush=True)

rows = []
for rep in range(REPS):
    for endpoint in ENDPOINTS:
        for conc in CONC:
            for v in VARIANTS:
                rows.append(cell(v, endpoint, conc) | {"rep": rep})

EXTRA = VARIANTS + (["marrow-1w"] if THREADED and not ONLY_MARROW else [])

print("-- without keep-alive (5000 requests, limited by macOS ephemeral ports)")
no_keepalive = []
for e in ("json", "page", "posts"):
    for v in EXTRA:
        if e not in ENDPOINTS:
            continue
        time.sleep(31)  # let TIME_WAIT sockets expire
        no_keepalive.append(cell(v, e, 50, keepalive=False, requests=5000))


def mixed(v):
    """Fast requests while 50 clients are signing in: do slow ones hold them up?"""
    reset(v)
    with Server(v):
        slow_cmd = ab_command(v, "signin", 50, "slow", requests=100000)[0]
        slow_cmd[slow_cmd.index("-n"):slow_cmd.index("-n") + 2] = ["-t", "8", "-n", "100000"]
        slow = subprocess.Popen(slow_cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1)
        r = run_ab([ab_command(v, "json", 10, "fast")])[0]
        slow.wait()
    r.update(variant=v, endpoint="json during sign-ins", conc=10, server_cores=float("nan"),
             peak_mb=float("nan"), load=os.getloadavg()[0])
    print(f"{v:11} json during sign-ins {r['rps']:>10.1f} req/s p50={r['p50']} p99={r['p99']}", flush=True)
    return r


print("-- a fast endpoint while sign-ins are running")
during = [mixed(v) for _ in range(REPS) for v in EXTRA] if {"json", "signin"} <= set(ENDPOINTS) else []

print("-- four ab processes, to see whether one ab is the limit")
four = [cell(v, e, 200, clients=4) for _ in range(REPS)
        for e in ("json", "page", "posts") if e in ENDPOINTS for v in EXTRA]

META["load_at_end"] = os.getloadavg()
with open(os.path.join(A.out, "results.json"), "w") as f:
    json.dump({"meta": META, "startup": startup, "rows": rows,
               "no_keepalive": no_keepalive, "four_clients": four, "during_signin": during}, f, indent=1)
against = " only (APPS=marrow)" if ONLY_MARROW else " vs Laravel Rust 0.7.0"
summary = [f"# Marrow {A.sha} ({A.ref}){against}, {META['date']}", "",
           "```json", json.dumps({k: v for k, v in META.items() if k != "sizes"}), "```", "",
           "| app | startup to first response ms | idle MB |", "|---|---|---|"]
summary += [f"| {v} | {s['startup_ms']:.1f} | {s['idle_mb']:.0f} |" for v, s in startup.items()]
summary += ["", "## Keep-alive, one ab process (median of runs)", "", table(rows),
            "", "## No keep-alive (5000 requests, one run)", "", table(no_keepalive),
            "", "## JSON at c=10 while 50 clients sign in", "", table(during),
            "", "## Four ab processes, 200 connections in all (req/s summed, p99 worst)", "", table(four),
            "", "## Response sizes (bytes)", "", "| app | endpoint | body | headers |", "|---|---|---|---|"]
summary += [f"| {v} | {e} | {s['body']} | {s['headers']} |"
            for v, sizes in META["sizes"].items() if v != "laravel-1w" for e, s in sizes.items()]
with open(os.path.join(A.out, "summary.md"), "w") as f:
    f.write("\n".join(summary) + "\n")
print("wrote", os.path.join(A.out, "summary.md"))
