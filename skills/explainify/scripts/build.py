#!/usr/bin/env python3
"""Build a self-contained diagram page from a kit source page.

Source page placeholders:
  <style>/*KIT*/ …page css… </style>   → kit.css
  <!--SYMBOLS-->  right after <body>     → icon sprite, arrow markers, patterns
  <!--KITJS-->    just before </body>    → interactions (optional; added automatically if missing)

Also adds accessibility defaults: every <svg class="ill"> without a label gets role="img" and an
aria-label from its card's title + tagline (write your own aria-label for better text).

Fonts: system fonts (Georgia/Times + the system monospace); nothing is embedded, pages ~30–40 KB.

Usage: python3 build.py page.src.html page.html
"""
import html as H, pathlib, re, sys

A = pathlib.Path(__file__).resolve().parent.parent / "assets"
src, dst = sys.argv[1], sys.argv[2]
page = pathlib.Path(src).read_text()

for need in ("/*KIT*/", "<!--SYMBOLS-->"):
    if need not in page:
        sys.exit(f"build.py: missing {need} placeholder in {src}")

page = page.replace("/*KIT*/", (A / "kit.css").read_text(), 1)
page = page.replace("<!--SYMBOLS-->", (A / "symbols.svg").read_text(), 1)
js = "<script>\n" + (A / "kit.js").read_text() + "\n</script>\n"
page = page.replace("<!--KITJS-->", js, 1) if "<!--KITJS-->" in page else page.replace("</body>", js + "</body>", 1)

# --- auto aria-labels for illustrations -------------------------------------------------
def strip(s): return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s)).strip()
out, pos = [], 0
for m in re.finditer(r'<svg class="ill"([^>]*)>', page):
    attrs = m.group(1)
    out.append(page[pos:m.start()])
    if "aria-label" not in attrs and "role=" not in attrs:
        before = page[:m.start()]
        card = before.rfind('<article class="card')
        label = ""
        if card != -1:
            chunk = before[card:]
            h3 = re.search(r"<h3>(.*?)</h3>", chunk, re.S)
            tag = re.search(r'<p class="tag">(.*?)</p>', chunk, re.S)
            label = " — ".join(x for x in (strip(h3.group(1)) if h3 else "", strip(tag.group(1)) if tag else "") if x)
        label = re.sub(r"^\d+\s*", "", label) or "diagram illustration"
        attrs += f' role="img" aria-label="{H.escape(label, quote=True)}"'
    out.append(f'<svg class="ill"{attrs}>')
    pos = m.end()
out.append(page[pos:])
pathlib.Path(dst).write_text("".join(out))
print(dst)
