// Square hub round 2, part (b): the introduction (docs/hub-round2_2026-12-01.md, section 6). The same opening as before (the dark
// square, Ingrid by her door, the slow camera push), but Thor talks with Ingrid in three short turns (src/data/hub-talks.json intro1-3):
// the town in shadow all winter, today's goal (sunlight on the square; the mirrors wake for whoever found out how light behaves), and
// how (help people, test yourselves, fetch tools; the "today" list shows who is waiting). Ingrid picks one of two sentences each time.
// The start button keeps the id the checks read ([data-act="start"]).
import gsap from 'gsap';
import { RM } from '../ui.js';
import { sfx } from '../audio.js';
import { makeTalk } from './talk.js';

export function hubOpening({ sheetEl, h, troll, log, start, dlg, bus, vars = {} }) {
  const q = s => sheetEl.querySelector(s);
  const say = q('.d-op-say'), mission = q('#mission'), acts = q('.acts'), face = q('.d-op-thor');
  if (!say || !acts) return;
  acts.classList.add('h-op-acts');
  const swap = (fn) => { if (RM) { fn(); return; } gsap.to([say, acts], { autoAlpha: 0, y: 8, duration: .18, ease: 'power1.in', onComplete: () => { fn(); gsap.fromTo(say, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .3, ease: 'power2.out', clearProps: 'transform,translate' }); gsap.fromTo(acts.children, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: .28, stagger: .09, delay: .35, ease: 'power2.out', clearProps: 'all', onStart: () => gsap.set(acts, { autoAlpha: 1, y: 0 }) }); } }); };
  let n = 0;
  const view = {
    show(o) {
      const draw = () => {
        mission.innerHTML = o.lead ? `<span class="h-op-re">${o.lead}</span>${o.line}` : o.html;
        if (face) { const t = face.querySelector('.troll'); if (t) t.outerHTML = troll(o.mood || 'point'); }
        acts.innerHTML = `<p class="h-me h-op-me">${h('hub.intro.pick')}</p>` + o.replies.map(r => `<button type="button" class="btn opt h-reply h-op-reply" data-act="t-${o.id}-${r.value}"><span class="l">${r.html}</span></button>`).join('');
        acts.querySelectorAll('button').forEach((b, k) => b.onclick = () => { if (b.disabled) return; sfx('click'); acts.querySelectorAll('button').forEach(x => x.disabled = true); b.classList.add('picked'); setTimeout(() => o.pick(o.replies[k].i, b), RM ? 0 : 220); });
      };
      if (n++ === 0) { draw(); return; } swap(draw);
    },
    feedback() {}, good() {}, strike() {}, lock() {},
  };
  const talk = makeTalk({ h, view, lv: { push() {}, strong: () => false, weak: () => false, used: () => true, use() {} }, log, bus });
  // round 3: Thor is a fixed sequence; the engine picks each turn from the Lines tab (THOR_INTRO_1-3) and falls silent after the third
  const picks = {}; let turn = 1;
  const FIXED = ['intro1', 'intro2', 'intro3'];
  const next = (lead = '') => {
    const d = dlg ? dlg.decide('thor', { ev: 'intro', scene: 'intro', introTurn: turn }) : { line: FIXED[turn - 1] ? { talk: FIXED[turn - 1] } : null };
    if (d.line?.talk) { talk.play(d.line.talk, { lead, vars, picks, done: r => { turn++; next(r.react); } }); return; }
    swap(() => {
      mission.innerHTML = lead;
      acts.innerHTML = `<button type="button" class="btn go" data-act="start"><span class="l">${h('intro.go')}</span></button>`;
      acts.querySelector('button').onclick = () => { sfx('click'); log?.('hub_intro', { picks }); start(); };
    });
  };
  next();
}
