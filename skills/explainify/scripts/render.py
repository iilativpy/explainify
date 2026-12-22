#!/usr/bin/env python3
"""Check and export a built diagram page (HTML is the primary deliverable; this makes images/PDF).

Usage:
  python3 render.py page.html [out.png] [options]
Options:
  --check        run scripts/check.js (collapsed, expanded, every step, and with the widest system fonts);
                 prints problems; exit code 1 if any ERROR
  --scale N      device pixel ratio for PNG (default 2)
  --expand       open every <details class="more"> before export
  --step N       stepper pages: export step N (0 = all steps)
  --frames       stepper pages: export one PNG per step (out-1.png … out-N.png) plus out-all.png
  --measure      print every card's content width and every drawing's scale (use before sizing viewBoxes)
  --pdf          also write a PDF (one page, exact size, details expanded)
  --no-png       skip the PNG (e.g. with --check only)
Uses Playwright's Chromium; set CHROME=/path/to/chrome to use an installed browser.
Export always runs in static mode: the toolbar is hidden and the canvas is not zoomed.
"""
import argparse, os, pathlib, sys
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("html"); ap.add_argument("out", nargs="?")
ap.add_argument("--scale", type=float, default=2)
ap.add_argument("--check", action="store_true"); ap.add_argument("--expand", action="store_true")
ap.add_argument("--step", type=int); ap.add_argument("--frames", action="store_true")
ap.add_argument("--pdf", action="store_true"); ap.add_argument("--no-png", action="store_true")
ap.add_argument("--measure", action="store_true", help="print each card's content width and each drawing's viewBox vs rendered width")
a = ap.parse_args()

src = pathlib.Path(a.html).resolve()
out = pathlib.Path(a.out or src.with_suffix(".png"))
CHECK = (pathlib.Path(__file__).parent / "check.js").read_text()
errors = 0

with sync_playwright() as p:
    kw = {"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}
    b = p.chromium.launch(**kw)
    pg = b.new_page(viewport={"width": 2000, "height": 1200}, device_scale_factor=a.scale)
    pg.goto(src.as_uri(), wait_until="load")
    pg.evaluate("document.fonts.ready")
    pg.evaluate("window.kit && kit.static ? kit.static() : document.body.classList.add('static')")
    has_steps = pg.evaluate("!!document.querySelector('[data-step]')")

    def size():
        w = pg.evaluate("document.body.scrollWidth"); h = pg.evaluate("document.body.scrollHeight")
        pg.set_viewport_size({"width": int(w), "height": int(h)}); return w, h

    def shoot(path, step=None):
        if step is not None and has_steps: pg.evaluate(f"kit.step({step})")
        size(); pg.screenshot(path=str(path), full_page=True); print(path)

    if a.measure:
        rows = pg.evaluate("""()=>{const nm=c=>{let h=c.querySelector('h3,h2');if(!h)return '(untitled)';h=h.cloneNode(true);h.querySelectorAll('.num,.badge,svg').forEach(x=>x.remove());return h.textContent.trim().slice(0,34)};
          return [...document.querySelectorAll('.card')].map(c=>{const cs=getComputedStyle(c);const inner=c.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
            const svgs=[...c.querySelectorAll(':scope svg.ill')].map(s=>{const vb=s.viewBox.baseVal;const w=s.getBoundingClientRect().width;return vb&&vb.width?`viewBox ${vb.width} → ${Math.round(w)}px (scale ${(w/vb.width).toFixed(2)})`:''}).filter(Boolean);
            return [nm(c),Math.round(inner),svgs.join('; ')]})}""")
        print("card content widths (px) — size each drawing's viewBox close to its card width so the scale stays ~1.0:")
        for t, w, sv in rows:
            if t != '(untitled)' or sv: print(f"  {w:5d}  {t:36s} {sv}")
    if a.check:
        runs = [("", "kit.expand && kit.expand(false)")]
        if pg.evaluate("!!document.querySelector('details.more')"): runs.append((" [expanded]", "kit.expand(true)"))
        if has_steps:   # every step, each run starting collapsed
            nsteps = pg.evaluate("Math.max(...[...document.querySelectorAll('[data-step]')].map(e=>+e.dataset.step))")
            for k in range(1, int(nsteps) + 1):
                runs.append((f" [step {k}]", f"kit.expand && kit.expand(false), kit.step({k})"))
        # wide-font pass: system fonts differ per machine; DejaVu is the widest common family,
        # so a page that fits with it fits with Georgia/Times and SF Mono/Menlo/Consolas too
        WIDE = "document.documentElement.style.setProperty('--serif','\"DejaVu Serif\",serif'), document.documentElement.style.setProperty('--mono','\"DejaVu Sans Mono\",monospace')"
        HAS_DEJAVU = """(()=>{const w=f=>{const c=document.createElement('canvas').getContext('2d');c.font='20px '+f;return c.measureText('Kubernetes API ·  GET /v1 wmWM').width};
             return w('"DejaVu Serif",monospace')!==w('monospace') && w('"DejaVu Sans Mono",serif')!==w('serif')})()"""
        if pg.evaluate(HAS_DEJAVU):
            runs.append((" [wide fonts]", "kit.step && kit.step(0), kit.expand && kit.expand(false), " + WIDE))
        else:
            print("WARN wide-font pass skipped: DejaVu fonts are not installed here (e.g. apt install fonts-dejavu-core), so layouts were only checked with this machine's fonts")
        seen = set()
        for tag, prep in runs:
            try:
                pg.evaluate(f"(window.kit || true) && ({prep})"); size()
                probs = pg.evaluate(CHECK)
            except Exception as ex:
                probs = [f"ERROR check run failed: {str(ex).splitlines()[0]}"]
            for prob in probs:
                key = prob
                if key in seen: continue
                seen.add(key); print(prob + tag)
                if prob.startswith("ERROR"): errors += 1
        pg.evaluate("document.documentElement.style.removeProperty('--serif');document.documentElement.style.removeProperty('--mono')")
        pg.evaluate("window.kit && kit.expand && kit.expand(false)")
        if has_steps: pg.evaluate("kit.step(0)")
        if not seen: print("layout check: no problems found")

    if a.expand: pg.evaluate("kit.expand(true)")
    if not a.no_png:
        if a.frames and has_steps:
            n = pg.evaluate("Math.max(...[...document.querySelectorAll('[data-step]')].map(e=>+e.dataset.step))")
            for i in range(1, n + 1): shoot(out.with_name(f"{out.stem}-{i}{out.suffix}"), i)
            shoot(out.with_name(f"{out.stem}-all{out.suffix}"), 0)
        else:
            shoot(out, a.step)
    if a.pdf:
        pg.evaluate("window.kit && kit.expand(true)"); w, h = size()
        pg.pdf(path=str(out.with_suffix(".pdf")), width=f"{w}px", height=f"{h}px", print_background=True)
        print(out.with_suffix(".pdf"))
    b.close()
sys.exit(1 if errors else 0)
