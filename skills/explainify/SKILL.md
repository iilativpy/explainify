---
name: explainify
description: Build polished explainer diagrams in a dark technical style (serif titles, mono code, thin line-art SVG, amber focus) as self-contained interactive HTML, with PNG/PDF export. Use for explaining how a system, API, protocol, algorithm or architecture works, or comparing approaches, when the user wants a finished, shareable diagram, infographic or slide visual, or names this style. Not for quick inline sketches or Mermaid.
---

# Explainify — a kit for explainer diagrams

A **kit of parts**, not a template: decide what shape the explanation has, then compose a page from the components. There is no required number of ideas, parts or steps.

**The deliverable is the built HTML page**: one self-contained file (~30–40 KB) with real selectable text, optional interactions, and print-to-PDF. PNG and PDF are exports from the same file, for places that need an image (decks, Confluence, Jira, Slack, email).

## Files
- `assets/kit.css` — tokens, layout primitives, components and interaction styles. Its header lists the sections.
- **Fonts: system defaults only.** Serif text uses Georgia (falling back to Times New Roman, Noto Serif, DejaVu Serif); mono uses the system monospace (SF Mono / Menlo on Mac, Consolas / Cascadia Mono on Windows, Liberation / DejaVu Sans Mono on Linux). Nothing is downloaded or embedded, and all of these cover Latin, Polish and Cyrillic. Never link web fonts.
- `assets/symbols.svg` — line-art icons (`<use href="#i-name" color="…"/>`), arrowheads `url(#ah-amber|green|red|muted|purple|blue)`, and patterns `url(#hatch)` and `url(#dots)`.
- `assets/kit.js` — optional interactions: fit-to-window, path highlight, toggle groups, stepper, in-place motion, expand-all, print. The page reads fully without it.
- `assets/gallery.html` (source: `gallery.src.html`) — every component, symbol, layout and interaction on one page. **Read it first** and copy snippets from it.
- `examples/` — finished diagrams; each has a `.src.html` source and a built `.html`.

  | example | layout | detail | interactions |
  |---|---|---|---|
  | `t1-hashmap` | hero | low | — |
  | `t2-git` | flow | medium | — |
  | `t3-locking` | compare | medium | — |
  | `t4-k8s` | layers | high | — |
  | `t5-arch` | architecture overview | high | path highlight, details, toggle |
  | `system-design-staged` | stages | medium | stepper |
  | `t6-web-api` | flow + compare + grid | medium, beginner | stepper, motion, details |
  | `t7-wifi` | hero + flow + compare + grid | medium | stepper, motion (hand-marked route with turn-taking), details |
  | `java-ffm-grid` | grid | medium | — |

  Use them for reference only; don't copy their structure unless it fits.
- `scripts/build.py` — source page → self-contained page; also adds accessibility labels.
- `tests/selftest.py` — regression suite for the tooling: plants every defect type the check should catch, verifies each is caught, and verifies all examples pass. Run it after changing kit.css, kit.js or check.js: `python3 tests/selftest.py`. `scripts/render.py` — check and export (PNG, frames, PDF). `scripts/check.js` — the audit `render.py --check` runs.

## How to build one

1. **Collect the facts first: a claims ledger.** Before drawing, list every claim the diagram will make (component names, endpoints, numbers, which component calls which) with its source: user material, a document, a repo, web research, or your own computation. Compute sample values instead of inventing them (e.g. a real hash or bucket index).
   - If a claim has no source and matters, verify it.
   - If it can't be verified, either leave it out or mark it `<span class="unverified">`, and mention it when you deliver.
   - Never add components, protocols or deployment details the sources don't state.
   - Put a short source line in `.footer .note` when the material is time-sensitive (e.g. "source: project notes, Aug 2026").

2. **Pick a layout that matches the idea's shape**, or mix them. Match detail to the ask: a single concept needs one hero card, a full system walkthrough needs layers with 8–10 numbered steps.
   - **hero** (one mechanism): one `.card` with one large SVG, callout pills and 2–3 footnote stats.
   - **flow** (a sequence of places or states): a `.grid` with columns `1fr auto 1fr auto …`. Cards go in the `1fr` columns and `.link` connectors in the `auto` columns. A second row of `.link.back` puts each return path under the gap it reverses.
   - **compare** (A vs B): `.compare` with `--sides` and `--rows`, an optional `.rowlabels`, and one `.panel.side` per option. Rows line up automatically through subgrid.
   - **layers** (tiers): `.layer` (name column + panel) alternating with `.between` hand-off strips (↓ request, ↑ response). Number steps across all layers.
   - **architecture overview**: layers plus aligned columns. Set `--cols` on the stack wrapper, and use `.grid.cols` in every layer and `.between.cols` for hand-offs, so a vertical path reads as a call path. A side `.panel.outline` holds cross-cutting notes (risks, gaps, SLAs).
     **Position is a claim:** a component shared by several paths spans those columns (`.span-2`, `.span-3`). Use `.empty` for a column a layer doesn't use. Items that aren't on a path (e.g. "not exposed") go in a `.span-all` row, not a path column.
   - **stages** (a story with progress): panels of numbered cards, optionally as a stepper (below).
   - **grid** (related concepts with no order): equal cards.
   - **hub**: one large SVG with a centre element and satellites.
   Choose what reads best, not what looks most elaborate. Never leave a card mostly empty; merge it, give it content, or move it.

3. **Pick a size.**
   - **Default:** 1600px wide with free height, for documents and pages.
   - **Presets:** `<body data-size="slide">` gives 1920×1080 for 16:9 decks; `data-size="square"` gives 1080×1080 for posts. The check fails if content is taller than the preset.
   - **Custom width:** set `--page-w` on `body` when columns need room (e.g. `--page-w:1760px`). The page zooms itself down to fit narrower windows.

4. **Write the source page.** Put `<meta name="viewport" content="width=device-width, initial-scale=1">` and `<style>/*KIT*/ …page css… </style>` in the head, `<!--SYMBOLS-->` right after `<body>`, and `<!--KITJS-->` before `</body>`.
   - Optional pieces: `.title` (with `.sub`), `.question` (the framing question, in amber), `.footer .note`.
   - Prefer kit classes over inline styles: `.wide`, `.dashed`, `.compact`, `.mini`, `.pills`, `.push-down`, `.v-center`, `.span-*`, `.empty`, `.c-amber` and the other colour classes.

5. **Add interactions only where they reduce clutter or show a path** (all optional, all from `kit.js`):
   - **Expandable detail:** put second-level facts in `<details class="more"><summary>label</summary>…</details>` inside a card. This lets one page serve both a simple and a detailed reading.
   - **Path highlight:** add `data-path="name …"` to every element on a call path (cards, hand-off pills, side notes). Hover or click one, and its whole path lights while the rest dims.
   - **Toggle group:** `data-group="gaps" data-group-label="audit gaps"` adds a toolbar checkbox that shows or hides the group.
   - **Stepper:**
     - Put `data-steps="5"` (or `"all"`) on a wrapper, `data-step="n"` on cards, and a `<span class="num">n</span>` in each card title.
     - Add `data-follow-step` to panels so they turn warm when they hold the current step.
     - The toolbar gets ◀ n/N ▶ and the arrow keys work. While stepping, finished steps show a ✓ in the number badge; the overview ("all") keeps cards neutral with their numbers visible (set `data-state-all="done"` on a card to override).
   - **Motion (packets + glow), in place:** small packets travel along the real paths in order, and the card a packet reaches glows. Nothing hides, dims, slides or moves out of place, so the page never feels like slides; the whole diagram stays readable at every moment.
     - Every stepper gets a route automatically: card → the links after it → next card (a `.link.back` inside a card carries the return).
     - Mark other routes by hand with `data-route="name" data-order="n"` on SVG paths, `.link` elements or cards. Options: `data-packet="amber|green|red|purple|blue"` (default: the path's own colour), `data-dur` (ms per path), `data-dwell` (ms a card glows).
     - Different routes run at the same time, so only use two routes for things that really happen in parallel. When the system takes turns (devices sharing a radio channel), put them in one route so packets go one after another.
     - A moving packet is an even stronger claim than an arrow: only send it where data really flows, in the real direction.
     - Motion plays three loops and stops (replay from the toolbar), pauses from the toolbar, is off for viewers who prefer reduced motion, stops when the viewer steps manually, and never appears in PNG/PDF exports.
   - **Keyboard:** path elements are focusable (Tab lights the path, Enter pins it); arrow keys step only when the toolbar or a step card has focus, so they never take over page scrolling.
   - **Hints:** text that only makes sense on screen ("hover a gap…") gets `.interactive-only`, which hides it in exports and print.
   - **The page must read completely with no interaction:** a static export shows details closed and all steps; the PDF opens every detail.

6. **Draw illustrations** as inline `<svg class="ill" viewBox="0 0 W H">`.
   - Size the viewBox close to the card's rendered width so 13–18px text renders at that size. Don't guess: run `python3 scripts/render.py page.html --measure --no-png` after a first build; it prints every card's content width and each drawing's current scale (aim for ~1.0). The check warns below 11.5px effective size.
   - Amber inside a drawing marks that drawing's single focus (the bucket being explained, the request in flight). Use it for one thing per drawing, and never as decoration.
   - Write an `aria-label` describing what the drawing shows. Otherwise build.py generates one from the card title and tagline.
   - Add new `<symbol>`s to `symbols.svg` in the same style when an icon is missing.

7. **Build, check, export, look, fix:**
   ```
   python3 scripts/build.py diagram.src.html diagram.html
   python3 scripts/render.py diagram.html diagram.png --check --scale 2        # CHROME=/path/to/chrome if needed
   python3 scripts/render.py diagram.html diagram.png --frames                  # stepper: one PNG per step + all
   python3 scripts/render.py diagram.html diagram.png --pdf --expand           # PDF with details open
   ```
   - **What `--check` covers:**
     - It runs the page collapsed, expanded, at every step, and with the widest common system fonts (DejaVu) forced on. If DejaVu isn't installed it says so instead of silently skipping that run. A page that passes that last run fits on Mac, Windows and Linux defaults, which are narrower.
     - It reports **ERROR**s for overflow, text overlapping other text (HTML and SVG), scale positions that don't match their declared values, labels outside a drawing or overlapping, text crossing a shape edge or crossed by a line, contrast below 4.5:1, more than one `.current` card, and content taller than its size preset.
     - It reports **WARN**ings for code that wraps on its own, text touching a shape edge, small text, mostly-empty cards, panels with empty bottoms, external resources and missing labels.
     - Fix every ERROR. Fix WARNs unless there's a reason (e.g. uneven heights only when expanded). `data-check-skip` is for gallery-style demo areas only.
   - **Then re-derive every number** on the diagram from the claims ledger (or recompute it), and check every arrow, packet and highlight against what really happens.
   - **Then look:** open the PNG and crop each card at 2×. Check what the audit can't see: wrong colours, arrows not pointing at what they describe, awkward breaks, labels far from their shape, misleading placement.
   - **Then test interactions** if the page has any: hover a path, toggle a group, step through.

8. **Deliver.**
   - **The HTML page:** publish it as an artifact when an artifact tool is available (read its publishing guide first), otherwise send the file.
     - Give a published page a `<meta name="claude:search">` description right after its `<title>`.
     - Published pages run in a sandboxed frame where printing is blocked; kit.js hides its print button there automatically. Offer the PDF export from `render.py` instead.
   - **Images:** add a PNG (or frames, or a PDF) when the destination needs an image, or when the user is likely to paste it somewhere.
   - **Unverified claims:** mention any in one line.

## Layout habits (each one came from a real failure in testing)
- Break long code by hand at a comma or `=`. `code.block` wraps as a fallback, but the automatic break is ugly.
- `.mini` lines never wrap; each line is one `<br>`-separated item. If one is too long, shorten it or widen the page; the check reports it as overflow. Use `.mini.wrap` for prose.
- Labels under or over a node use `text-anchor="middle"` at the node's centre x.
- Never run an arrow through a label: start it below the label or move the label beside the node.
- Put the pill an arrow points to directly at the arrow's end.
- Scales and axes are claims: place ticks and coloured bands by computing positions from the values (e.g. x = x0 + (v − vmin) / (vmax − vmin) × width), never by eye. Declare the scale so the check verifies it: wrap it in `<g data-scale data-v0="-30" data-x0="20" data-v1="-90" data-x1="450">` (add `data-axis="y"` for vertical), give each tick or label `data-v="-67"` and each band `data-v-from="-50" data-v-to="-67"`. Put band boundaries exactly on labelled ticks, or readers will misread them.
- Arrows are claims too: draw A → B only when A really sends to B. When one actor talks to several others in turn (a resolver querying servers, a client calling services), don't chain the others with arrows; label the hand-off with who acts ("resolver asks next") or draw each call from the actor.
- Leave ~10px below the last text line inside an SVG for descenders, and trim unused viewBox height.
- Fonts differ per machine, so leave slack: don't fill an SVG label or a `.mini` line to the exact edge. The wide-font check run catches anything that only fits in narrow fonts.
- Don't nest panels unless needed; nested panels and their cards get slightly lighter surfaces automatically.
- Colour SVG text with `.a .g .r .b .p .t .m .serif` or a `fill="…"` attribute. Use token colours only: amber `#e6b83a`, green `#55b07f`, red `#e06c66`, blue `#6c98de`, purple `#a088dc`, teal `#3fa294`, pink `#c46fae`, muted lines `#8e897f`, faint strokes `#5d5a54` (strokes only, never text).

## Visual rules (keep these regardless of layout)
- **Colour carries meaning.**
  - Amber: focus, the request, "you are here". Use it sparingly, with at most one `.card.current`.
  - Green: success, done, better.
  - Red: error, failure, a limit hit.
  - Blue: code and identifiers.
  - Purple, teal and pink: categorical accents.
  - Don't add colours.
- **Fonts.** Serif (`var(--serif)`) for titles, taglines and captions; mono (`var(--mono)`) for code, numbers, identifiers and all SVG labels. Never hard-code a font name in a page; the stacks in kit.css handle every system.
- **Line art only.** Strokes 1.4–2.2px, `fill="none"`, rounded joins. No gradients, photos, emoji or 3D.
- **Line types.** Solid arrows show flow. Dashed lines show async calls, callbacks, return paths or logical links. Hatched fill means out of bounds or unused.
- **Each card shows one mechanism plus one concrete detail.** No generic boxes labelled only "Service".
- **Text stays short.**
  - Card titles are 1–4 words, with ` · ` joining paired concepts.
  - Taglines are ≤ 7 lowercase words with no period. No paragraphs; anything longer goes into `details.more`.
  - Every number has a unit.
  - Use realistic sample data, never foo/bar.
- **States and numbering are optional.** Use them only when order or progress matters.
