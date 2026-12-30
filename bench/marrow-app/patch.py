#!/usr/bin/env python3
"""Turns a fresh `marrow new` app into the benchmark app. Fails if the starter changed."""
import pathlib, re, shutil, sys

app = pathlib.Path(sys.argv[1])
here = pathlib.Path(__file__).resolve().parent


def sub(name, old, new, count=1):
    path = app / name
    text = path.read_text()
    if old not in text:
        sys.exit(f"patch.py: {name} no longer contains {old!r}")
    path.write_text(text.replace(old, new, count))


shutil.copy(here / "bench.blood", app / "http/handlers/bench.blood")

web = "routes/web.blood"
sub(web, "// marrow:ids", "// marrow:ids\nconst BENCH: u32 = 500")
sub(web, "// marrow:routes", """// marrow:routes
    r.get("bench.page", "/page", BENCH)
    r.get("bench.posts", "/posts", BENCH + 1)
    r.get("bench.json", "/stateless/json", BENCH + 2)
    r.post("bench.notes", "/stateless/notes", BENCH + 3)
    r.post("bench.signin", "/stateless/signin", BENCH + 4)
    r.without_csrf("bench.json")
    r.without_csrf("bench.notes")
    r.without_csrf("bench.signin")""")
sub(web, "// marrow:dispatch", """// marrow:dispatch
    if req.route_id() == BENCH { return bench.page() }
    if req.route_id() == BENCH + 1 { return bench.posts()? }
    if req.route_id() == BENCH + 2 { return bench.greeting() }
    if req.route_id() == BENCH + 3 { return bench.store_note(req)? }
    if req.route_id() == BENCH + 4 { return bench.sign_in(req)? }""")

# Quiet logging. Refs with a `log_requests` switch are turned off by
# LOG_REQUESTS=false; older ones have the line printed for every request removed.
path = app / "app.blood"
text = path.read_text()
if "log_requests" not in text and "log_requests" not in (app / "main.blood").read_text():
    text, n = re.subn(r'\n[ \t]*std\.sys\.Stdio\.eprintln\("\$\{req\.method\(\)\.name\(\)\}[^\n]*', "", text)
    if n == 0:
        sys.exit("patch.py: found no request log line in app.blood; check how this ref logs requests")
    path.write_text(text)

# A command that prints a password hash made by the framework, for seeding.
sub("main.blood", 'if command == "migrate" {', '''if command == "hash" {
                try {
                    std.sys.Stdio.write_out("${marrow.hash_password(std.os.args().get_cloned(1) ?? "")?}\\n")?
                } catch {
                    _ => std.sys.Stdio.eprintln("could not hash the password")
                }
            } else if command == "migrate" {''')
