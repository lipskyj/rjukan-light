// UI building blocks. Every await-able piece belongs to the current "run": jumping to another part aborts it cleanly.
import gsap from 'gsap';
import { troll } from './troll.js';
import { sfx, isMuted } from './audio.js';
import { ff, U } from './content.js';

export const $ = s => document.querySelector(s);
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ABORT = Symbol('abort');
let run = { alive: true, aborts: [] };
export function newRun() { run.alive = false; run.aborts.forEach(f => f()); run = { alive: true, aborts: [] }; clearUI(); return run; }
export function guard(p) { const r = run; return new Promise((res, rej) => { r.aborts.push(() => rej(ABORT)); p.then(v => r.alive ? res(v) : rej(ABORT), rej); }); }
export const wait = ms => guard(new Promise(r => setTimeout(r, ff.on ? Math.min(ms, 20) : ms)));
export function hideToast() { $('#toast').hidden = true; }
export function clearUI() { hideToast(); $('#dock').hidden = true; $('#tools').innerHTML = ''; $('#tools').hidden = true; $('#ask').hidden = true; $('#sheet').hidden = true; $('#pins').innerHTML = ''; $('#task').hidden = true; }

const WHO = {
  stein: { get name() { return U('who.stein.name'); }, get sub() { return U('who.stein.sub'); }, av: p => troll(p) },
  ingrid: { get name() { return U('who.ingrid.name'); }, get sub() { return U('who.ingrid.sub'); }, av: () => `<span class="ava">${U('who.ingrid.letter')}</span>` },
};
// dialogue card: one line, big, with buttons. Resolves to the chosen button's value.
export function say(who, text, { pose = 'point', btns = [{ label: U('common.next'), value: true, primary: true }], tag = '' } = {}) {
  if (ff.on) return guard(Promise.resolve((btns.find(b => b.primary) || btns[0]).value));
  const d = $('#dock'), w = WHO[who];
  d.className = 'dock who-' + who;
  d.innerHTML = `<div class="av">${w.av(pose)}</div><div class="bub">${tag ? `<span class="tag">${tag}</span>` : ''}<small>${w.name}<i> · ${w.sub}</i></small><p>${text}</p><div class="acts">${btns.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
  const tk = $('#task'), tkWas = !tk.hidden; d.hidden = false; tk.hidden = true;
  const tl = $('#tools'), tWas = !tl.hidden && tl.innerHTML; tl.hidden = true; // never two bottom panels at once
  if (!RM) { gsap.fromTo(d.querySelector('.bub'), { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .35, ease: 'power3.out' }); gsap.fromTo(d.querySelector('.av'), { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .45, ease: 'back.out(1.6)' }); }
  d.querySelector('.btn.primary')?.focus({ preventScroll: true });
  return guard(new Promise(res => d.querySelectorAll('button').forEach(b => b.onclick = () => { sfx('click'); d.hidden = true; if (tWas) tl.hidden = false; if (tkWas) tk.hidden = false; res(btns[+b.dataset.i].value); })));
}
// the standing task line under the bar: what to do now + an optional hint behind "?"
let hintText = '', hintSeen = { text: '', at: -1e9 };
export function task(text, hint = '') {
  const t = $('#task'); t.innerHTML = `<p>${text}</p>${hint ? `<button class="hint" aria-label="${U('common.hint')}">${U('common.hint')}</button>` : ''}`; t.hidden = false; hintText = hint;
  t.querySelector('.hint')?.addEventListener('click', () => { sfx('click'); toast(hintText, 6000); hintSeen = { text: hintText, at: performance.now() }; });
  if (!RM) gsap.fromTo(t, { y: -10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .3 });
}
export const lastHint = () => hintSeen;
export function untask() { $('#task').hidden = true; }
export function currentHint() { return hintText || ($('#task').hidden ? '' : $('#task p')?.textContent) || ''; }
// prediction / question: big and centred. The player commits by choosing; the world answers afterwards.
export function ask(q, options, { tag = U('ask.tag'), who = 'stein', pose = 'think', note = U('ask.note'), right = 0 } = {}) {
  if (ff.on) return guard(Promise.resolve(right));
  const a = $('#ask');
  a.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-labelledby="askQ"><div class="head"><div class="mini">${WHO[who].av(pose)}</div><span class="tag">${tag}</span></div>
    <h2 id="askQ">${q}</h2><div class="opts">${options.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'אבגד'[i]}</span><span>${o}</span></button>`).join('')}</div><p class="note">${note}</p></div>`;
  a.hidden = false; $('#dock').hidden = true; hideToast();
  if (!RM) { gsap.fromTo(a.querySelector('.box'), { scale: .94, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: .3, ease: 'back.out(1.5)' }); gsap.from(a.querySelectorAll('.opt'), { y: 14, autoAlpha: 0, stagger: .06, duration: .3, delay: .1 }); }
  a.querySelector('.opt').focus({ preventScroll: true });
  return guard(new Promise(res => a.querySelectorAll('.opt').forEach(b => b.onclick = async () => {
    sfx('lock'); a.querySelectorAll('.opt').forEach(x => x.disabled = true); b.classList.add('on');
    b.insertAdjacentHTML('beforeend', `<em>${U('ask.locked')}</em>`);
    setTimeout(() => { a.hidden = true; res(+b.dataset.i); }, RM ? 150 : 650);
  })));
}
// "because…": after a result, pick the reason. A wrong pick gets a hint and the player simply tries again (no score).
// Resolves to the number of tries it took (1 = first try). quick: on the right pick the card closes by itself (the world shows the answer).
export function because({ text, options, right = 0, hint = '', ok = '', tag = U('why.tag'), who = 'stein', pose = 'think', btn = U('common.continue'), extra = '' }, onRight, quick = false) {
  if (ff.on) { onRight?.(); return guard(Promise.resolve(1)); }
  const a = $('#ask'); let tries = 0;
  a.innerHTML = `<div class="box why" role="dialog" aria-modal="true" aria-labelledby="whyQ"><div class="head"><div class="mini">${WHO[who].av(pose)}</div><span class="tag">${tag}</span></div>
    <h2 id="whyQ">${text}</h2>${extra}<div class="opts">${options.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'אבגד'[i]}</span><span>${o}</span></button>`).join('')}</div>
    <p class="note why-msg" aria-live="polite"></p><div class="acts" hidden><button class="btn primary">${btn}</button></div></div>`;
  a.hidden = false; $('#dock').hidden = true; hideToast();
  if (!RM) { gsap.fromTo(a.querySelector('.box'), { scale: .94, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: .3, ease: 'back.out(1.5)' }); gsap.from(a.querySelectorAll('.opt'), { y: 14, autoAlpha: 0, stagger: .06, duration: .3, delay: .1 }); }
  a.querySelector('.opt').focus({ preventScroll: true });
  const msg = a.querySelector('.why-msg'), acts = a.querySelector('.acts');
  return guard(new Promise(res => {
    a.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      tries++;
      if (+b.dataset.i === right) {
        sfx('good'); b.classList.add('right'); a.querySelectorAll('.opt').forEach(x => x.disabled = true);
        if (quick) { setTimeout(() => { a.hidden = true; onRight?.(); res(tries); }, RM ? 150 : 700); return; }
        msg.textContent = ok; msg.classList.add('ok'); acts.hidden = false; onRight?.();
        if (!RM) gsap.fromTo(b, { scale: 1.04 }, { scale: 1, duration: .5, ease: 'elastic.out(1,.4)' });
        acts.querySelector('.btn').focus({ preventScroll: true });
        acts.querySelector('.btn').onclick = () => { sfx('click'); a.hidden = true; res(tries); };
      } else {
        sfx('bad'); b.classList.add('wrong'); b.disabled = true; msg.textContent = hint; msg.classList.remove('ok');
        if (!RM) gsap.fromTo(b, { x: -8 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' });
      }
    });
  }));
}
// a stamp lands in the light journal at the end of a part
export function stampCard({ tag, text, btn = U('common.continue'), title, icon }) {
  if (ff.on) return guard(Promise.resolve());
  const s = $('#sheet');
  s.innerHTML = `<div class="box stampc" role="dialog" aria-modal="true" aria-labelledby="stT"><span class="tag">${tag}</span><h2 id="stT">${text}</h2>
    <div class="seal medal" aria-hidden="true">${icon || ''}<b>${title}</b></div>
    <div class="acts"><button class="btn primary">${btn}</button></div></div>`;
  s.hidden = false; $('#dock').hidden = true; hideToast(); sfx('aha');
  if (!RM) gsap.fromTo(s.querySelector('.seal'), { scale: 2.2, rotate: -24, autoAlpha: 0 }, { scale: 1, rotate: -8, autoAlpha: 1, duration: .55, ease: 'back.out(2.2)', delay: .15 });
  s.querySelector('.btn').focus({ preventScroll: true });
  return guard(new Promise(res => s.querySelector('.acts .btn').onclick = () => { sfx('click'); s.hidden = true; res(); }));
}
// a full card: real photo + caption + source. kind: 'real' | 'idea'
export function sheet({ title, body, img, alt, credit, kind = 'real', btn = U('common.continue'), extra = '' }) {
  if (ff.on) return guard(Promise.resolve());
  const s = $('#sheet');
  s.innerHTML = `<div class="box ${kind}" role="dialog" aria-modal="true" aria-labelledby="shT">${kind === 'real' ? `<span class="stamp">${U('sheet.real')}</span>` : ''}
    ${img ? `<figure><img src="${img}" alt="${alt || ''}"><figcaption>${credit || ''}</figcaption></figure>` : ''}
    <div class="txt"><h2 id="shT">${title}</h2>${body.map(p => `<p>${p}</p>`).join('')}${extra}</div>
    <div class="acts"><button class="btn primary">${btn}</button></div></div>`;
  s.hidden = false; $('#dock').hidden = true; hideToast();
  if (!RM) gsap.fromTo(s.querySelector('.box'), { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .4, ease: 'power3.out' });
  s.querySelector('.btn').focus({ preventScroll: true });
  return guard(new Promise(res => s.querySelector('.acts .btn').onclick = () => { sfx('click'); s.hidden = true; res(); }));
}
// Stein's short film at the end of a part: it plays inside the card with its own controls, and "continue" is always there
export function film({ src, title, tag = U('film.tag'), btn = U('common.continue') }) {
  if (ff.on) return guard(Promise.resolve());
  const s = $('#sheet'); btn ||= U('common.continue'); // an emptied card (Nitzan's v3) shows no header, but its button keeps a label
  s.innerHTML = `<div class="box film" role="dialog" aria-modal="true" aria-label="${title || tag || U('film.tag')}">${tag ? `<span class="tag">${tag}</span>` : ''}${title ? `<h2 id="fmT">${title}</h2>` : ''}
    <video src="${window.RJ_ASSET ? window.RJ_ASSET(src) : src}" controls playsinline preload="auto"></video>
    <div class="acts"><button class="btn primary">${btn}</button></div></div>`;
  s.hidden = false; $('#dock').hidden = true; hideToast();
  const v = s.querySelector('video'); v.muted = isMuted();
  if (!RM) gsap.fromTo(s.querySelector('.box'), { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .4, ease: 'power3.out' });
  v.play().catch(() => {});   // starts right away after the last tap; where the browser refuses, the play button does it
  return guard(new Promise(res => s.querySelector('.acts .btn').onclick = () => { sfx('click'); v.pause(); s.hidden = true; s.innerHTML = ''; res(); }));
}
let toastT = 0;
export function toast(text, ms = 3200, kind = '') {
  if (ff.on) return;
  const t = $('#toast'); t.className = 'toast ' + kind; t.innerHTML = text; t.hidden = false; clearTimeout(toastT);
  if (!RM) gsap.fromTo(t, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .25 });
  toastT = setTimeout(() => { t.hidden = true; }, ms);
}
export function tools(html) { const t = $('#tools'); t.innerHTML = html; t.hidden = false; return t; }
// a big "aha" line that lands after the result is seen, then the idea goes into the journal
export async function idea(text, icon) {
  if (ff.on) return guard(Promise.resolve());
  sfx('aha');
  const s = $('#sheet');
  s.innerHTML = `<div class="box idea" role="dialog" aria-modal="true" aria-labelledby="idT"><div class="ic">${icon}</div><span class="tag">${U('idea.tag')}</span><h2 id="idT">${text}</h2><p class="small">${U('idea.note')}</p><div class="acts"><button class="btn primary">${U('idea.btn')}</button></div></div>`;
  s.hidden = false; $('#dock').hidden = true;
  if (!RM) { gsap.fromTo(s.querySelector('.ic'), { scale: 0, rotate: -40 }, { scale: 1, rotate: 0, duration: .6, ease: 'back.out(2)' }); gsap.fromTo(s.querySelector('h2'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: .5, delay: .2 }); }
  s.querySelector('.btn').focus({ preventScroll: true });
  return guard(new Promise(res => s.querySelector('.btn').onclick = () => { sfx('stamp'); s.hidden = true; res(); }));
}
// how did this part feel? required before moving on (one tap)
export function feel(part) {
  if (ff.on) return guard(Promise.resolve(2));
  const s = $('#sheet'), faces = ['M8 17 q4 -3 8 0', 'M8 16 h8', 'M8 14 q4 4 8 0'].map((m, i) => [U('feel.faces')[i], m]);
  s.innerHTML = `<div class="box feel" role="dialog" aria-modal="true" aria-labelledby="flT"><h2 id="flT">${U('feel.title', { n: part })}</h2><div class="faces">${faces.map(([l, m], i) => `<button class="face" data-i="${i}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5"/><circle cx="9" cy="10" r="1.3"/><circle cx="15" cy="10" r="1.3"/><path d="${m}"/></svg><span>${l}</span></button>`).join('')}</div></div>`;
  s.hidden = false;
  return guard(new Promise(res => s.querySelectorAll('.face').forEach(b => b.onclick = () => { sfx('click'); b.classList.add('on'); setTimeout(() => { s.hidden = true; res(+b.dataset.i); }, RM ? 100 : 400); })));
}
