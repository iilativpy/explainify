/* explainify kit.js — optional interactions. No dependencies, no network.
   Features turn on only when the page uses them:
     fit      always: zoom the fixed-width canvas down to fit narrow windows
     details  <details class="more">          → toolbar "expand all"; opened for print
     paths    data-path="a b"                   → hover/click lights every element on that path
     groups   data-group="gaps" [data-group-label="audit gaps"] → toolbar checkbox show/hide
     steps    [data-steps] with data-step="n"   → toolbar ◀ n/N ▶ + arrow keys; sets done/current/todo;
              panels with data-follow-step turn warm when they hold the current step, dim when all todo
     motion   packets travel along routes and the card they reach glows, in place: nothing hides,
              dims or slides. Routes: every stepper gets one automatically (card → links → next card);
              mark others with data-route="name" data-order="n" on SVG paths, .link elements or cards.
              Optional: data-packet="amber|green|red|purple|blue|#hex", data-dur="ms" (path), data-dwell="ms".
              Plays 3 loops then stops (replay from the toolbar). Off for prefers-reduced-motion,
              in static exports, and once the viewer steps manually. Arrow keys step only when the
              toolbar or a step card has focus; path elements are keyboard-focusable (Tab, Enter).
   API for scripts/render.py: window.kit.step(n|0), kit.expand(bool), kit.static(), kit.motion(bool)   */
(function(){
  const $=(s,r=document)=>[...r.querySelectorAll(s)];
  const kit=window.kit={};
  let bar=null;
  const toolbar=()=>{ if(!bar){bar=document.createElement('nav');bar.className='kit-toolbar';bar.setAttribute('aria-label','diagram controls');document.body.appendChild(bar);} return bar; };
  const btn=(label,fn,title)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(title)b.title=title;b.onclick=fn;toolbar().appendChild(b);return b;};

  /* fit: scale the fixed canvas into the window (never up) */
  function fit(){
    if(document.body.classList.contains('static')){document.body.style.zoom='';return;}
    const w=parseFloat(getComputedStyle(document.body).width)||1600;
    const z=Math.min(1,(window.innerWidth-8)/w);
    document.body.style.zoom=z<1?z.toFixed(3):'';
  }
  addEventListener('resize',fit);

  /* details */
  kit.expand=open=>$('details.more').forEach(d=>d.open=open);
  addEventListener('beforeprint',()=>kit.expand(true));

  /* paths */
  let pinned=null;
  function light(names){
    const set=new Set(names);
    document.body.classList.toggle('pathing',set.size>0);
    $('[data-path]').forEach(el=>el.classList.toggle('on',el.dataset.path.split(/\s+/).some(n=>set.has(n))));
  }
  function initPaths(){
    const els=$('[data-path]'); if(!els.length) return;
    els.forEach(el=>{
      const names=()=>el.dataset.path.split(/\s+/);
      el.addEventListener('mouseenter',()=>{if(!pinned)light(names());});
      el.addEventListener('mouseleave',()=>{if(!pinned)light([]);});
      const pin=()=>{ const key=el.dataset.path; pinned=(pinned===key)?null:key; light(pinned?pinned.split(/\s+/):[]); };
      el.addEventListener('click',e=>{ if(e.target.closest('a,summary,button'))return; pin(); });
      if(!el.hasAttribute('tabindex')) el.tabIndex=0;                                   // keyboard: Tab to it
      el.setAttribute('aria-label',(el.getAttribute('aria-label')||el.textContent.replace(/\s+/g,' ').trim().slice(0,80))+' (highlights its path)');
      el.addEventListener('focus',()=>{if(!pinned)light(names());});
      el.addEventListener('blur',()=>{if(!pinned)light([]);});
      el.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pin(); } });
      el.style.cursor='pointer';
    });
  }

  /* groups */
  function initGroups(){
    const groups=[...new Set($('[data-group]').map(e=>e.dataset.group))];
    groups.forEach(g=>{
      const labelEl=$(`[data-group="${g}"][data-group-label]`)[0];
      const lab=document.createElement('label'); const cb=document.createElement('input');
      cb.type='checkbox'; cb.checked=true;
      cb.onchange=()=>$(`[data-group="${g}"]`).forEach(e=>e.classList.toggle('kit-hidden',!cb.checked));
      lab.append(cb,document.createTextNode(labelEl?labelEl.dataset.groupLabel:g)); toolbar().appendChild(lab);
    });
  }

  /* steps */
  let cur=0,max=0,stepLabel=null;
  kit.step=function(n){
    cur=Math.max(0,Math.min(max,n));
    $('[data-step]').forEach(el=>{
      const s=+el.dataset.step;
      el.classList.remove('done','current','todo');
      if(cur===0){ if(el.dataset.stateAll) el.classList.add(el.dataset.stateAll); }   // overview: neutral cards, numbers visible
      else el.classList.add(s<cur?'done':s===cur?'current':'todo');
    });
    $('[data-follow-step]').forEach(p=>{ const c=p.querySelector('.card.current'); p.classList.toggle('warm',!!c); p.classList.toggle('dim',cur>0&&!c&&!p.querySelector('.card.done')); });
    $('[data-step-badge]').forEach(b=>{const s=+b.dataset.stepBadge; b.hidden=!(cur===0||s<cur);});
    if(stepLabel) stepLabel.textContent=cur===0?`all ${max}`:`${cur} / ${max}`;
    document.dispatchEvent(new CustomEvent('kit:step',{detail:cur}));
  };
  function initSteps(){
    const steps=$('[data-step]'); if(!steps.length) return;
    max=Math.max(...steps.map(e=>+e.dataset.step));
    btn('◀',()=>{kit.motion(false);kit.step(cur<=1?0:cur-1);},'previous step');
    stepLabel=document.createElement('span'); stepLabel.className='kit-step'; toolbar().appendChild(stepLabel);
    btn('▶',()=>{kit.motion(false);kit.step(cur>=max?max:cur+1);},'next step');
    steps.forEach(c=>{ if(!c.hasAttribute('tabindex')) c.tabIndex=0; });
    addEventListener('keydown',e=>{ if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
      const f=document.activeElement; if(!f||!(f.closest('.kit-toolbar')||f.closest('[data-step]')))return;   // never hijack page keys
      e.preventDefault(); kit.motion(false); if(e.key==='ArrowRight')kit.step(Math.min(max,cur+1)); else kit.step(Math.max(0,cur-1)); });
    const start=document.querySelector('[data-steps]').dataset.steps;
    kit.step(start==='all'||start===''||start===undefined?0:+start);
  }

  /* ---------- motion: packets + glow along routes, in place ---------- */
  const COLORS={amber:'#e6b83a',green:'#55b07f',red:'#e06c66',purple:'#a088dc',blue:'#6c98de'};
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gen=0, motionBtn=null, routes=[], finished=0;
  const sleep=(ms,g)=>new Promise(r=>setTimeout(()=>r(g===gen),ms));
  const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
  const tween=(ms,fn,g)=>new Promise(res=>{const t0=performance.now();
    const f=t=>{ if(g!==gen) return res(false); const p=Math.min(1,(t-t0)/ms); fn(ease(p)); p<1?requestAnimationFrame(f):res(true); };
    requestAnimationFrame(f);});
  const colorOf=(el,fallback)=>{ const c=el.dataset.packet; return c?(COLORS[c]||c):fallback; };
  function buildRoutes(){
    const named={};
    $('[data-route]').forEach(el=>{ (named[el.dataset.route]=named[el.dataset.route]||[]).push(el); });
    Object.values(named).forEach(r=>r.sort((a,b)=>(+a.dataset.order||0)-(+b.dataset.order||0)));
    const steps=$('[data-step]').sort((a,b)=>a.dataset.step-b.dataset.step);
    if(steps.length && !named.steps){
      const seq=[], links=$('.link').filter(l=>!l.dataset.route);
      steps.forEach((card,i)=>{
        seq.push(card);
        links.filter(l=>card.contains(l)).forEach(l=>seq.push(l));                 // e.g. a return link inside the card
        const nxt=steps[i+1]; if(!nxt) return;
        links.filter(l=>!card.contains(l)&&!nxt.contains(l)&&(card.compareDocumentPosition(l)&4)&&(l.compareDocumentPosition(nxt)&4)).forEach(l=>seq.push(l));
      });
      named.steps=seq;
    }
    return Object.values(named).filter(r=>r.length);
  }
  async function runPath(path,g){
    const svg=path.ownerSVGElement, L=path.getTotalLength(); if(!svg||!L) return true;
    const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
    dot.setAttribute('r',path.dataset.r||6); dot.setAttribute('class','kit-packet');
    dot.setAttribute('fill',colorOf(path,getComputedStyle(path).stroke||COLORS.amber));
    const p0=path.getPointAtLength(0); dot.setAttribute('cx',p0.x); dot.setAttribute('cy',p0.y);   // place before showing: no flash at 0,0
    svg.appendChild(dot);
    const ok=await tween(+path.dataset.dur||1100,p=>{const q=path.getPointAtLength(p*L);dot.setAttribute('cx',q.x);dot.setAttribute('cy',q.y);},g);
    dot.remove(); return ok;
  }
  async function runLink(link,g){
    const line=link.querySelector(':scope > i'); if(!line) return true;
    const pill=link.querySelector('.pill'), back=link.classList.contains('back');
    const dot=document.createElement('span'); dot.className='kit-packet';
    dot.style.background=dot.style.color=colorOf(link,pill?getComputedStyle(pill).borderColor:COLORS.amber);
    const w=line.clientWidth; dot.style.left=((back?w:0)-5)+'px';   // start at the correct end before showing
    line.appendChild(dot);
    const ok=await tween(+link.dataset.dur||Math.max(700,w*4),p=>{dot.style.left=((back?1-p:p)*w-5)+'px';},g);
    dot.remove(); return ok;
  }
  async function glow(el,g){ el.classList.add('live'); const ok=await sleep(+el.dataset.dwell||900,g); el.classList.remove('live'); return ok; }
  const LOOPS=3;
  async function play(route,g){
    for(let n=0; n<LOOPS && g===gen; n++){
      for(const el of route){
        const ok = el.matches('path,line,polyline') ? await runPath(el,g) : el.classList.contains('link') ? await runLink(el,g) : await glow(el,g);
        if(!ok) return;
      }
      if(!await sleep(1600,g)) return;
    }
    if(g===gen && ++finished>=routes.length){ kit.motionOn=false; if(motionBtn) motionBtn.textContent='▶ replay motion'; }
  }
  kit.motion=function(on){
    gen++; $('.kit-packet').forEach(d=>d.remove()); $('.live').forEach(e=>e.classList.remove('live'));
    const can=on && routes.length && !reduceMotion && !document.body.classList.contains('static');
    finished=0;
    if(can){ const g=gen; routes.forEach(r=>play(r,g)); }
    if(motionBtn) motionBtn.textContent=can?'⏸ motion':'▶ motion';
    kit.motionOn=!!can;
  };

  kit.static=()=>{document.body.classList.add('static');kit.motion(false);fit();};

  function init(){
    initPaths(); initGroups(); initSteps();
    routes=buildRoutes();
    if(routes.length && !reduceMotion){ motionBtn=btn('⏸ motion',()=>kit.motion(!kit.motionOn),'pause or play the motion'); }
    if($('details.more').length){ let open=false; const b=btn('expand all',()=>{open=!open;kit.expand(open);b.textContent=open?'collapse all':'expand all';}); }
    let framed=true; try{framed=window.self!==window.top;}catch(e){}
    if(bar && !framed) btn('print / PDF',()=>print(),'print or save as PDF');   // print is blocked inside sandboxed frames (published artifacts)
    fit();
    kit.motion(true);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
