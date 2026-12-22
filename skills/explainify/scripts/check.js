// Layout & quality audit, evaluated inside the page by render.py --check.
// Returns strings prefixed "ERROR " (must fix) or "WARN " (judge it).
() => {
  const out = [], E = m => out.push('ERROR ' + m), W = m => out.push('WARN ' + m);
  const name = el => {
    const c = el.closest('.card,.panel,.layer'); let h = c && c.querySelector('h3,h2,.lname');
    if (h) { h = h.cloneNode(true); h.querySelectorAll('.num,.badge,svg').forEach(x => x.remove()); }
    return (h ? h.textContent : (el.textContent || el.tagName)).replace(/\s+/g, ' ').trim().slice(0, 40);
  };
  const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('.kit-hidden,.kit-toolbar,.kit-packet,details:not([open]) > :not(summary)'); };
  const ills = [...document.querySelectorAll('svg.ill')].filter(visible);

  // 0. self-containment
  if (!document.querySelector('meta[name=viewport]')) W('no <meta name="viewport">: add width=device-width so phones and narrow panes fit the page');
  document.querySelectorAll('link[href^="http"],script[src],img[src^="http"]').forEach(l => W(`external resource ${l.getAttribute('href') || l.getAttribute('src')}: page should be self-contained`));

  // 1. HTML boxes whose content overflows
  document.querySelectorAll('.card,.panel,.pill,code.block,.tag,.caption,h3,.mini').forEach(el => {
    if (visible(el) && el.scrollWidth > el.clientWidth + 2) E(`overflow-x: ${el.className || el.tagName} in "${name(el)}" (+${el.scrollWidth - el.clientWidth}px)`);
  });
  // 1b. code that wraps on its own (pre-wrap fallback kicked in): break it by hand instead
  document.querySelectorAll('code.block').forEach(el => { if (!visible(el)) return;
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 1.5 * parseFloat(getComputedStyle(el).fontSize);
    const src = el.textContent.replace(/\n+$/, '').split('\n').length, shown = Math.round(el.getBoundingClientRect().height / lh);
    if (shown > src) W(`code wraps automatically in "${name(el)}" (${src} lines shown as ${shown}): break it by hand or shorten it`); });
  // 2. children sticking out of their card
  document.querySelectorAll('.card').forEach(c => { if (!visible(c)) return; const r = c.getBoundingClientRect();
    c.querySelectorAll('*').forEach(k => { const q = k.getBoundingClientRect(); if (!q.width || !visible(k)) return;
      if (q.right > r.right + 2 || q.bottom > r.bottom + 2 || q.left < r.left - 2) E(`sticks out of card "${name(c)}": <${k.tagName.toLowerCase()}> ${(k.textContent || '').trim().slice(0, 30)}`); }); });

  // 2b. HTML text overlapping other HTML text inside the same card (e.g. negative margins, absolute positioning)
  document.querySelectorAll('.card,.panel').forEach(c => { if (!visible(c)) return;
    const els = [...c.querySelectorAll('*')].filter(e => !(e instanceof SVGElement) && visible(e) && e.closest('.card,.panel') === c.closest('.card,.panel') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
    const rects = els.map(e => { const rg = document.createRange(); const rs = [];
      e.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { rg.selectNodeContents(n); rs.push(...[...rg.getClientRects()].filter(r => r.width > 1 && r.height > 1)); } }); return rs; });
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
      const hit = rects[i].some(a => rects[j].some(b => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2));
      if (hit) E(`text overlaps text in "${name(c)}": "${els[i].textContent.trim().slice(0, 25)}" × "${els[j].textContent.trim().slice(0, 25)}"`);
    }
  });

  // 3. SVG text problems
  ills.forEach(svg => {
    const vb = svg.viewBox.baseVal, ts = [...svg.querySelectorAll('text')].map(t => ({ t, b: t.getBBox() }));
    const shapes = [...svg.querySelectorAll('rect,circle,ellipse')].filter(s => !s.closest('symbol,marker,pattern,defs')).map(s => ({ s, b: s.getBBox() }));
    const paths = [...svg.querySelectorAll('path,line,polyline')].filter(l => !l.closest('symbol,marker,pattern,defs'));
    const opaque = sh => { const f = sh.getAttribute('fill') || getComputedStyle(sh).fill; return f && f !== 'none' && !/^url/.test(f); };
    ts.forEach(({ t, b }) => {
      const txt = `"${t.textContent}" in "${name(svg)}"`;
      if (vb && (b.x < vb.x - 1 || b.y < vb.y - 1 || b.x + b.width > vb.x + vb.width + 1 || b.y + b.height > vb.y + vb.height + 1)) E(`svg text outside viewBox: ${txt}`);
      // crosses the edge of a box / circle (partly in, partly out); tiny shapes under text are ignored
      shapes.forEach(({ s, b: r }) => {
        const hit = b.x < r.x + r.width && r.x < b.x + b.width && b.y < r.y + r.height && r.y < b.y + b.height;
        const inside = b.x >= r.x - 1 && b.y >= r.y - 1 && b.x + b.width <= r.x + r.width + 1 && b.y + b.height <= r.y + r.height + 1;
        const tiny = r.width <= b.width && r.height <= b.height;
        if (hit && !inside && !tiny && !(opaque(s) && r.width < 16)) E(`svg text crosses a shape edge: ${txt}`);
        const m = Math.min(b.x - r.x, r.x + r.width - b.x - b.width);
        if (inside && !tiny && r.width > 40 && m < 4) W(`svg text touches a shape edge (${m.toFixed(1)}px): ${txt}`);
      });
      // crossed by a drawn line (sampled), unless an opaque shape drawn later covers the text
      for (const l of paths) {
        if (!l.getTotalLength) continue; const L = l.getTotalLength(); let hit = false;
        for (let d = 0; d <= L; d += 2) { const q = l.getPointAtLength(d); if (q.x > b.x + 1.5 && q.x < b.x + b.width - 1.5 && q.y > b.y + 1.5 && q.y < b.y + b.height - 1.5) { hit = true; break; } }
        if (!hit) continue;
        const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
        const covered = shapes.some(({ s, b: r }) => opaque(s) && (l.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) && cx > r.x && cx < r.x + r.width && cy > r.y && cy < r.y + r.height);
        if (!covered) { E(`svg line crosses text: ${txt}`); break; }
      }
    });
    for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) { const a = ts[i].b, c = ts[j].b;
      if (a.x < c.x + c.width - 1 && c.x < a.x + a.width - 1 && a.y < c.y + c.height - 2 && c.y < a.y + a.height - 2) E(`svg texts overlap in "${name(svg)}": "${ts[i].t.textContent}" × "${ts[j].t.textContent}"`); }
    if (!svg.getAttribute('aria-label') && !svg.querySelector('title')) W(`svg without aria-label/title in "${name(svg)}"`);
  });

  // 3d. scales: positions must follow the declared values (no eyeballed ticks or bands)
  //     <g data-scale data-v0="-30" data-x0="20" data-v1="-90" data-x1="450">  (add data-axis="y" for vertical)
  //       tick/label: data-v="-67" (its centre must sit at that value) · band: data-v-from="-50" data-v-to="-67"
  document.querySelectorAll('svg [data-scale]').forEach(g => {
    const v0 = +g.dataset.v0, v1 = +g.dataset.v1, x0 = +g.dataset.x0, x1 = +g.dataset.x1, y = g.dataset.axis === 'y';
    const at = v => x0 + (v - v0) / (v1 - v0) * (x1 - x0), tol = Math.max(2, Math.abs(x1 - x0) * 0.005);
    g.querySelectorAll('[data-v]').forEach(el => { const b = el.getBBox(), c = y ? b.y + b.height / 2 : b.x + b.width / 2, want = at(+el.dataset.v);
      if (Math.abs(c - want) > tol) E(`scale position wrong in "${name(g)}": ${el.textContent.trim() || el.tagName} for ${el.dataset.v} sits at ${c.toFixed(0)}, should be ${want.toFixed(0)}`); });
    g.querySelectorAll('[data-v-from]').forEach(el => { const b = el.getBBox(), lo = y ? b.y : b.x, hi = y ? b.y + b.height : b.x + b.width;
      const a = at(+el.dataset.vFrom), z = at(+el.dataset.vTo), w0 = Math.min(a, z), w1 = Math.max(a, z);
      if (Math.abs(lo - w0) > tol || Math.abs(hi - w1) > tol) E(`scale band wrong in "${name(g)}": ${el.dataset.vFrom}…${el.dataset.vTo} spans ${lo.toFixed(0)}–${hi.toFixed(0)}, should be ${w0.toFixed(0)}–${w1.toFixed(0)}`); });
  });

  // 4. empty space
  document.querySelectorAll('.card').forEach(c => { if (!visible(c)) return; const h = c.getBoundingClientRect().height;
    const used = [...c.children].filter(visible).reduce((s, k) => s + (k.classList.contains('art') ? (k.querySelector('svg')?.getBoundingClientRect().height || 0) : k.getBoundingClientRect().height), 0);
    if (h > 160 && used / h < 0.55) W(`card mostly empty "${name(c)}" (${Math.round(used)}/${Math.round(h)}px used)`); });
  document.querySelectorAll('.panel').forEach(p => { if (!visible(p)) return; const r = p.getBoundingClientRect();
    const last = Math.max(...[...p.children].filter(visible).map(k => k.getBoundingClientRect().bottom));
    if (r.bottom - last > 60) W(`panel has ${Math.round(r.bottom - last)}px empty at bottom: "${name(p)}"`); });

  // 5. readable text: contrast ≥ 4.5:1 (3:1 at ≥ 24px) and effective size ≥ 11.5px
  const rgb = s => { const m = s.match(/[\d.]+/g); return m ? m.slice(0, 4).map(Number) : null; };
  const lum = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { if (e instanceof SVGElement && e.tagName !== 'svg') continue; const c = rgb(getComputedStyle(e).backgroundColor); if (c && (c.length < 4 || c[3] > 0.5)) return c; } return [27, 27, 27]; };
  const dimmed = el => { for (let e = el; e && e !== document.body; e = e.parentElement) if (+getComputedStyle(e).opacity < 1) return true; return false; };
  const seen = new Set();
  const textEls = [...document.querySelectorAll('body *')].filter(e => !e.closest('.kit-toolbar,svg symbol,defs') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  textEls.forEach(el => {
    if (!visible(el) || dimmed(el)) return;
    const cs = getComputedStyle(el), isSvg = el instanceof SVGElement;
    const fg = rgb(isSvg ? cs.fill : cs.color); if (!fg) return;
    let px = parseFloat(cs.fontSize); if (px === 0) return;   // intentionally hidden text (e.g. ✓ badges)
    if (isSvg) { const svg = el.ownerSVGElement, vb = svg && svg.viewBox.baseVal; if (vb && vb.width) px *= svg.getBoundingClientRect().width / vb.width; }
    const ratio = (Math.max(lum(fg), lum(bgOf(el))) + .05) / (Math.min(lum(fg), lum(bgOf(el))) + .05);
    const need = px >= 24 ? 3 : 4.5, txt = el.textContent.trim().slice(0, 30);
    if (ratio < need) { const k = 'c' + txt; if (!seen.has(k)) { seen.add(k); E(`low contrast ${ratio.toFixed(1)}:1 (need ${need}) "${txt}" in "${name(el)}"`); } }
    if (px < 11.5) { const k = 's' + txt; if (!seen.has(k)) { seen.add(k); W(`small text ${px.toFixed(1)}px "${txt}" in "${name(el)}": unreadable when the image is scaled into a slide`); } }
  });

  // 6. emphasis budget and presets
  const cur = [...document.querySelectorAll('.card.current')].filter(c => visible(c) && !c.closest('[data-check-skip]'));   // data-check-skip: demo areas only
  if (cur.length > 1) E(`${cur.length} cards marked .current: use at most one focus`);
  const size = document.body.dataset.size, H = { slide: 1080, square: 1080 }[size];
  if (H && document.body.scrollHeight > H + 1) E(`content is ${document.body.scrollHeight}px tall: exceeds the ${size} preset height ${H}px`);
  return [...new Set(out)];
}
