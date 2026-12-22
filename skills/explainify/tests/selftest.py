#!/usr/bin/env python3
"""Regression suite for the explainify tooling.

1. Builds tests/defects.src.html (one planted defect per card) and checks that render.py --check
   reports every one, and exits non-zero.
2. Builds every example and the gallery and checks they pass with no ERROR (no false alarms).
Run after changing kit.css, kit.js, check.js or render.py:  python3 tests/selftest.py
Needs Playwright + Chromium (set CHROME=/path/to/chrome to use an installed browser).
"""
import pathlib, subprocess, sys, tempfile
R = pathlib.Path(__file__).resolve().parent.parent
PY = sys.executable
def run(*a): return subprocess.run([PY, *map(str, a)], capture_output=True, text=True)

EXPECT = {   # what must be reported for each planted defect
    "overflow (pill wider than its card)": "overflow-x",
    "low contrast text": "low contrast",
    "two .current cards": "2 cards marked .current",
    "overflow only with wide fonts": "[wide fonts]",
    "line crossing a label": 'line crosses text: "crossed"',
    "svg text outside its viewBox": 'outside viewBox: "outside the box"',
    "overlapping svg labels": "svg texts overlap",
    "svg text crossing a box edge": 'crosses a shape edge: "edge"',
    "svg text touching a box edge": 'touches a shape edge',
    "text too small to read": 'small text',
    "html text overlapping text": "text overlaps text",
    "code wrapping on its own": "code wraps automatically",
    "scale tick at the wrong value": "scale position wrong",
    "scale band at the wrong values": "scale band wrong",
    "content taller than its size preset": "exceeds the square preset",
    "mostly empty card": "card mostly empty",
}
fails = 0
def ok(cond, msg):
    global fails
    print(("PASS " if cond else "FAIL ") + msg); fails += 0 if cond else 1

with tempfile.TemporaryDirectory() as t:
    t = pathlib.Path(t)
    run(R/"scripts/build.py", R/"tests/defects.src.html", t/"defects.html")
    r = run(R/"scripts/render.py", t/"defects.html", t/"d.png", "--check", "--no-png", "--scale", "1")
    out = r.stdout
    ok(r.returncode == 1, f"defect page fails the check (exit {r.returncode})")
    for what, needle in EXPECT.items():
        if needle: ok(needle in out, f"caught: {what}")
    ok("viewport" not in out, "no false 'missing viewport' warning")
    for src in sorted((R/"examples").glob("*.src.html")) + [R/"assets/gallery.src.html"]:
        page = t/(src.name.replace(".src.html", ".html"))
        run(R/"scripts/build.py", src, page)
        r = run(R/"scripts/render.py", page, t/"x.png", "--check", "--no-png", "--scale", "1")
        errs = [l for l in r.stdout.splitlines() if l.startswith("ERROR")]
        ok(r.returncode == 0 and not errs, f"clean: {src.name}" + (f" → {errs[:2]}" if errs else ""))
print(f"\n{'all passed' if not fails else str(fails) + ' failed'}")
sys.exit(1 if fails else 0)
