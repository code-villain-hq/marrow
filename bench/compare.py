"""Sets a new run's Marrow figures beside the saved Laravel Rust runs and an
earlier Marrow run. Usage: python3 -I compare.py <new-result-dir> <baseline-dir>"""
import json, math, os, statistics, sys

SAVED = ["c164348-20261230-035059", "c164348-20261230-061154"]
SECTIONS = ["rows", "no_keepalive", "during_signin", "four_clients"]

if len(sys.argv) != 3:
    raise SystemExit(__doc__)
results = os.path.join(os.path.dirname(os.path.abspath(__file__)), "results")


def load(path):
    with open(os.path.join(path, "results.json")) as f:
        return json.load(f)


def figures(run, variant, section, endpoint, conc):
    """req/s / p99 ms / server CPU, each the median over the repeats."""
    rows = [r for r in run.get(section, [])
            if (r["variant"], r["endpoint"], r["conc"]) == (variant, endpoint, conc)]
    if not rows:
        return "-"
    out = []
    for key, fmt in (("rps", ",.0f"), ("p99", ".2f"), ("server_cores", ".1f")):
        values = [r[key] for r in rows if r.get(key) is not None and not math.isnan(r[key])]
        out.append(format(statistics.median(values), fmt) if values else "-")
    broken = any(r["exit"] or r["failed"] or r["non2xx"] for r in rows)
    return " / ".join(out) + (" (errors)" if broken else "")


new, base = load(sys.argv[1]), load(sys.argv[2])
saved = [load(os.path.join(results, d)) for d in SAVED]
columns = [("Marrow new", new, "marrow"), ("Marrow baseline", base, "marrow")]
columns += [(f"Laravel {d[-6:]}", run, "laravel") for d, run in zip(SAVED, saved)]

for label, run, _ in columns:
    m = run["meta"]
    print(f"{label}: marrow {m['marrow_sha']}, {m['date']}, {m['reps']} reps of {m['duration_s']} s, "
          f"load {m['load_at_start'][0]:.1f} to {m['load_at_end'][0]:.1f}, {m['blood']}")
print("\nEach cell: req/s / p99 ms / server CPU (cores)\n")
print("| section | endpoint | c | " + " | ".join(c[0] for c in columns) + " |")
print("|" + "---|" * (3 + len(columns)))
for section in SECTIONS:
    keys = dict.fromkeys((r["endpoint"], r["conc"]) for r in new.get(section, []) if r["variant"] == "marrow")
    for endpoint, conc in keys:
        cells = []
        for _, run, v in columns:
            cell = figures(run, v, section, endpoint, conc)
            # A Laravel sign-in figure depends on the bcrypt cost it was measured at.
            cost = run["meta"]["bcrypt_rounds"]
            signing_in = endpoint == "signin" or section == "during_signin"
            if v == "laravel" and signing_in and cost != new["meta"]["bcrypt_rounds"] and cell != "-":
                cell += f" (bcrypt {cost}, not comparable)"
            cells.append(cell)
        print(f"| {section} | {endpoint} | {conc} | " + " | ".join(cells) + " |")
