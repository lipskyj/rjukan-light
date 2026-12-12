// Square hub round 2, part (b): the "today" list on the HUD (docs/hub-round2_2026-12-01.md, section 6). Always in view, so the
// day's dynamics are clear at every moment: the goal (sunlight on the square: mirrors asleep, awake, done), the people waiting (the
// café owner, then the cat in her dark corner) and the tools to fetch (the lux meter at the engineer's, the torch at home). A row
// appears when it becomes real, says the one next thing, and is ticked when done; a click on a person or a tool walks Ingrid there.
// Read only: it draws from the day's state (S.hub.cafe, the bag, S.m, S.won) and changes nothing.
import gsap from 'gsap';
import { RM } from '../ui.js';
import { sfx } from '../audio.js';

const ICON = {
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>',
  person: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.6"/><path d="M4.8 20.5c.6-4.3 3.4-6.6 7.2-6.6s6.6 2.3 7.2 6.6"/></svg>',
  cat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9 4.5 3.8 8.6 6.6a9 9 0 0 1 6.8 0l4.1-2.8L19 9c1 1.3 1.5 2.8 1.5 4.4 0 4-3.8 6.8-8.5 6.8s-8.5-2.8-8.5-6.8C3.5 11.8 4 10.3 5 9Z"/><circle cx="9.2" cy="13" r="1.1" class="f"/><circle cx="14.8" cy="13" r="1.1" class="f"/></svg>',
  tool: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6.2a4 4 0 0 0 4.9 4.9l-8.8 8.8a2.1 2.1 0 0 1-3-3l8.8-8.8a4 4 0 0 0-1.9-1.9Z"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7"/></svg>',
};

export function makeToday(K) {
  const { h, plain } = K;
  const el = document.createElement('section'); el.className = 'h-today'; el.id = 'hToday'; el.setAttribute('aria-label', plain('hub.today.aria'));
  let last = {}, shown = false;
  function rows() {
    const S = K.S, c = S.hub?.cafe || { stage: 'meet' }, R = [];
    // the goal first: what the whole day is for
    R.push({ id: 'goal', ic: 'sun', t: 'hub.today.goal', s: S.won ? 'hub.today.goal.won' : S.m?.open ? 'hub.today.goal.open' : 'hub.today.goal.asleep', v: { b: K.fmtTo() }, done: !!S.won, goal: true });
    // the café owner: the candle and the generator
    const cand = !!c.why || ['torch', 'done'].includes(c.stage);
    R.push({ id: 'cook', ic: 'person', t: 'hub.today.cook', s: cand ? 'hub.today.cook.done' : c.stage === 'meet' ? 'hub.today.cook.meet' : c.stage === 'fetch' ? 'hub.today.cook.fetch' : 'hub.today.cook.in', done: cand, go: cand ? null : c.stage === 'meet' ? 'cook' : c.stage === 'fetch' ? null : 'door' });
    // the lux meter, once she has been asked to measure
    if (c.stage !== 'meet') { const got = K.inBag('meter') || c.A != null; R.push({ id: 'meter', ic: 'tool', t: 'hub.today.meter', s: got ? 'hub.today.got' : 'hub.today.meter.get', done: got, go: got ? null : 'eng', tool: true }); }
    // the cat in the dark corner, once the candle is done; the torch when she knows it is needed
    if (cand) {
      const needT = !K.inBag('torch') && !c.done;
      R.push({ id: 'cat', ic: 'cat', t: 'hub.today.cat', s: c.done ? 'hub.today.cat.done' : needT && c.wentTorch ? 'hub.today.cat.torch' : 'hub.today.cat.in', done: !!c.done, go: c.done || (needT && c.wentTorch) ? null : 'door' });
      if (c.wentTorch || K.inBag('torch')) R.push({ id: 'torch', ic: 'tool', t: 'hub.today.torch', s: K.inBag('torch') ? 'hub.today.got' : 'hub.today.torch.get', done: K.inBag('torch'), go: K.inBag('torch') ? null : 'home', tool: true });
    }
    // Grandfather by his bench (src/open/town.js): his glove lost in the dark corner; an offer, never an order
    const g = S.gf || {};
    R.push({ id: 'gf', ic: 'person', t: 'hub.today.gf', s: g.returned ? 'hub.today.gf.done' : g.carried ? 'hub.today.gf.back' : g.asked ? 'hub.today.gf.glove' : 'hub.today.gf.meet', done: !!g.returned, go: g.returned || (g.asked && !g.carried) ? null : 'gf' });
    if (g.asked && !g.carried && !g.returned && !R.some(r => r.id === 'torch')) R.push({ id: 'torch', ic: 'tool', t: 'hub.today.torch', s: K.inBag('torch') ? 'hub.today.got' : 'hub.today.torch.get', done: K.inBag('torch'), go: K.inBag('torch') ? null : 'home', tool: true });
    return R;
  }
  let full = '';
  function draw(force) {
    if (!el.isConnected) return;
    const R = rows(), sig = r => `${r.s}|${r.done}|${r.go || ''}`, all = R.map(r => r.id + ':' + sig(r)).join(',') + K.fmtTo();
    if (!force && all === full) return; full = all;
    el.innerHTML = `<h3 class="h-td-t">${h('hub.today.title')}</h3><ol class="h-td">` + R.map(r => `<li class="h-td-r${r.done ? ' done' : ''}${r.goal ? ' goal' : ''}${r.tool ? ' tool' : ''}" data-row="${r.id}">` +
      `<span class="h-td-ic">${r.done ? ICON.check : ICON[r.ic]}</span><span class="h-td-x"><b>${h(r.t)}</b><span>${h(r.s, r.v)}</span></span>` +
      (r.go ? `<button type="button" class="h-td-go" data-go="${r.go}" aria-label="${plain(r.t)}: ${plain('hub.today.walk')}"><span>${h('hub.today.walk')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>` : '') + '</li>').join('') + '</ol>';
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = e => { e.stopPropagation(); b.blur(); if (K.busy || K.mode !== 'hub') return; sfx('click'); K.walkTo(b.dataset.go); });
    // only what changed moves: a new row slides in, a row that changed its line flashes, a row just done draws its tick
    if (shown && !RM) for (const r of R) {
      const li = el.querySelector(`[data-row="${r.id}"]`);
      if (!(r.id in last)) gsap.fromTo(li, { x: 30, autoAlpha: 0, backgroundColor: 'rgba(255,201,74,.9)' }, { x: 0, autoAlpha: 1, backgroundColor: 'rgba(255,201,74,0)', duration: .9, ease: 'power2.out', clearProps: 'all' });
      else if (last[r.id] !== sig(r)) {
        gsap.fromTo(li, { backgroundColor: 'rgba(255,201,74,.85)' }, { backgroundColor: 'rgba(255,201,74,0)', duration: 1.2, ease: 'power1.out', clearProps: 'backgroundColor' });
        if (r.done) { const p = li.querySelector('.h-td-ic path'); if (p) gsap.fromTo(p, { strokeDasharray: 24, strokeDashoffset: 24 }, { strokeDashoffset: 0, duration: .5, delay: .15, ease: 'power2.out' }); }
      }
    }
    last = Object.fromEntries(R.map(r => [r.id, sig(r)]));
  }
  // the first time it appears (after the introduction): the list comes in row by row, with a short glow
  function show() {
    draw(true); if (shown) return; shown = true;
    if (RM) return;
    gsap.fromTo(el, { autoAlpha: 0, y: -10 }, { autoAlpha: 1, y: 0, duration: .45, ease: 'power2.out', clearProps: 'all' });
    gsap.fromTo(el.querySelectorAll('.h-td-r'), { x: 24, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: .4, stagger: .14, delay: .25, ease: 'power2.out', clearProps: 'all' });
    gsap.fromTo(el, { boxShadow: '0 0 0 0 rgba(255,201,74,.0)' }, { boxShadow: '0 0 0 6px rgba(255,201,74,.55)', duration: .5, delay: .9, yoyo: true, repeat: 3, ease: 'sine.inOut', clearProps: 'boxShadow' });
  }
  return { el, draw, show, rows };
}
