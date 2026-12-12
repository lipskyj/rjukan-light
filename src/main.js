// The shell, built like "מסע הקצאל": cover → onboarding (the case, why, the route, how to play) → four parts with a bar on top
// (part picker, help, journal, sound, next part) → the answer to Ingrid. Progress is saved; any part can be opened from the bar.
import gsap from 'gsap';
import './look/hfog.js';   // TEST: height fog in the valley, only behind ?hfog=1 (2026-12-08)
import { tryInstall } from './look/try/index.js';   // TRY-OUTS: code-made shader ideas, only behind ?try=... (2026-12-08)
import { World } from './world.js';
import { Cam } from './cam.js';
import { $, newRun, ABORT, RM, currentHint, toast } from './ui.js';
import { audioStart, setMuted, isMuted, sfx } from './audio.js';
import { troll } from './troll.js';
import { PHOTOS, ICONS, MEDALS, MEDAL_SRC } from './assets.js';
import { part1, part2, part3, part4 } from './parts.js';
import { partMeta, ff, startFF, stopFF, D, DRAFT, DRAFT_LABEL, now, U } from './content.js';
import './style.css';
import { startDevKit } from './devkit.js';
import { OPEN, startOpen } from './open/index.js';   // the open valley, only behind ?open=1 (docs/open-world-plan.md)

// the frame's texts come from content.ui too: data-u = text, data-u-html = text with markup, data-u-aria / data-u-alt = attributes
document.querySelectorAll('[data-u]').forEach(e => { e.textContent = U(e.dataset.u); });
document.querySelectorAll('[data-u-html]').forEach(e => { e.innerHTML = U(e.dataset.uHtml); });
document.querySelectorAll('[data-u-aria]').forEach(e => e.setAttribute('aria-label', U(e.dataset.uAria)));
document.querySelectorAll('[data-u-alt]').forEach(e => { e.alt = U(e.dataset.uAlt); });
document.title = U('game.title');

const PARTS = [part1, part2, part3, part4].map((run, i) => { const m = partMeta(i + 1); return { n: m.n, t: m.title, hook: m.hook, run, icon: ICONS[m.icon], medal: MEDALS[m.icon], medalSrc: MEDAL_SRC[m.icon], help: m.help }; });
const KEY = 'rjukan-v1';
let st = { intro: false, done: [false, false, false, false], journal: {}, cur: 1 };
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };

// ---------- 3D ----------
const low = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
let world, cam;
try { world = new World($('#gl'), { low }); cam = new Cam(world, $('#gl')); tryInstall(world); }
catch (e) { console.error(e); $('#nogl').hidden = false; }
const G = { world, cam, state: st, first: true, journal: (n, text) => { st.journal[n] = text; save(); bumpJournal(); } };
// what each part saw the player do, for the teacher view (this device only; never shown to the player as a score)
G.rec = (kind, id, v) => {
  const p = ((st.rec ||= {})[st.cur] ||= { pred: {}, why: {}, try: {}, ch: {} });
  if (kind === 'try') p.try[id] = (p.try[id] || 0) + 1; else if (kind === 'feel') p.feel = v; else if (p[kind]) p[kind][id] = v;
  save();
};
// the town comes alive one step for every part done (world.js draws it, once it has alive(n))
const alive = () => world?.alive?.(st.done.filter(Boolean).length);
startDevKit();
window.RJ = { G, st, go: n => play(n), parts: PARTS, get step() { return now.step; }, get ff() { return ff.on; } };
if (DRAFT) { const t = document.createElement('div'); t.className = 'draftTag'; t.setAttribute('role', 'status'); t.textContent = DRAFT_LABEL; document.body.append(t); }   // a team version's name is the team's own text: textContent, never HTML

// cover: a slow flight over the valley
let coverTween = null;
function coverCam() {
  if (!world) return; cam.mode = 'orbit'; cam.target.set(0, 20, 0); cam.r = 260; cam.base = { yaw: .9, pitch: .32 }; cam.oyaw = 0; cam.opitch = 0; cam.lim = { yaw: [-9, 9], pitch: [0, 0] }; cam.fov = 50;
  world.setSun(335, 14); world.setMoon(-45, 42);
  coverTween?.kill(); if (!RM) coverTween = gsap.to(cam, { oyaw: Math.PI * 2, duration: 160, ease: 'none', repeat: -1 });
}

// ---------- cover ----------
function cover() {
  $('#cover').hidden = false; $('#bar').hidden = true; $('#intro').hidden = true; $('#end').hidden = true;
  $('#route').innerHTML = PARTS.map((p, i) => `<li class="${st.done[i] ? 'done' : ''}"><span class="n">${p.n}</span><span class="ic">${p.icon}</span><b>${p.t}</b></li>`).join('');
  const any = st.done.some(Boolean) || st.intro;
  $('#coverGo span').textContent = any ? U('cover.continue') : U('cover.go');
  $('#coverNew').hidden = !any;
  coverCam(); alive();
  if (!RM) gsap.from('#cover h1 .w', { y: 30, autoAlpha: 0, stagger: .08, duration: .7, ease: 'power3.out', delay: .2 });
}
$('#cover h1').innerHTML = $('#cover h1').textContent.split(' ').map(w => `<span class="w">${w}</span>`).join(' ');
$('#coverGo').onclick = () => { audioStart(); sfx('click'); $('#cover').hidden = true; coverTween?.kill(); if (!st.intro) intro(); else play(st.done.indexOf(false) + 1 || 4); };
$('#coverNew').onclick = () => { st = Object.assign(st, { intro: false, done: [false, false, false, false], journal: {}, cur: 1, rec: {}, name: '' }); save(); G.state = st; audioStart(); $('#cover').hidden = true; coverTween?.kill(); intro(); };

// ---------- onboarding ----------
$('#introTroll0').innerHTML = troll('point'); $('#introTroll1').innerHTML = troll('scared'); $('#introTroll2').innerHTML = troll('cheer'); $('#introTroll3').innerHTML = troll('think');
$('#shadowImg').src = PHOTOS.shadow;
$('#introRoute').innerHTML = PARTS.map(p => `<li><span class="n">${p.n}</span><span class="ic">${p.icon}</span><b>${p.t}</b><span class="do">${p.help}</span></li>`).join('');
const scenes = [...document.querySelectorAll('#intro .sc')]; let iS = 0;
function intro() { $('#intro').hidden = false; $('#bar').hidden = true; scene(0, 0); }
function scene(i, dir) {
  const old = scenes[iS], nw = scenes[i]; iS = i;
  $('#introDots').innerHTML = scenes.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('');
  $('#introBack').disabled = i === 0; const last = i === scenes.length - 1; $('#introNext').classList.toggle('big', last); $('#introNext span').textContent = last ? U('intro.go') : U('intro.next');
  if (old !== nw) old.hidden = true; nw.hidden = false; nw.scrollTop = 0;
  if (!RM) {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(nw, { x: dir * -50, autoAlpha: dir ? 0 : 1 }, { x: 0, autoAlpha: 1, duration: .35 })
      .from(nw.querySelectorAll('.tag, h2'), { y: 16, autoAlpha: 0, stagger: .08, duration: .4 }, '<.05')
      .from(nw.querySelectorAll('.troll'), { y: 60, rotate: -8, autoAlpha: 0, duration: .6, ease: 'back.out(1.7)' }, '<.1')
      .from(nw.querySelectorAll('.bubble, .msg, .ask, .photo, .bignum, .route li, .how li, .mock'), { y: 16, autoAlpha: 0, stagger: .07, duration: .4 }, '<.15');
    if (i === 0) tl.fromTo('#wave i', { scaleY: .2 }, { scaleY: () => .3 + Math.random() * 1.2, duration: .25, stagger: { each: .02, repeat: 7, yoyo: true } }, '<');
    if (i === 1) { const o = { v: 0 }; tl.to(o, { v: 5.5, duration: 1.4, ease: 'power2.out', onUpdate: () => $('#introNum').textContent = o.v.toFixed(1) }, '<.2'); }
  } else if (i === 1) $('#introNum').textContent = '5.5';
  nw.querySelector('h2')?.focus({ preventScroll: true });
}
$('#introNext').onclick = () => { sfx('click'); if (iS === scenes.length - 1) return $('#introGo').click(); scene(iS + 1, 1); };
$('#introBack').onclick = () => { sfx('click'); scene(Math.max(iS - 1, 0), -1); };
$('#introSkip').onclick = $('#introGo').onclick = () => { sfx('click'); st.intro = true; save(); $('#intro').hidden = true; play(1); };

// ---------- the bar ----------
$('#picker').innerHTML = PARTS.map(p => `<button data-p="${p.n}" aria-label="${U('bar.partAria', { n: p.n, title: p.t })}">${p.n}</button>`).join('');
$('#picker').onclick = e => { const b = e.target.closest('button'); if (b) { sfx('click'); play(+b.dataset.p); } };
function bar() {
  $('#picker').querySelectorAll('button').forEach((b, i) => { b.classList.toggle('cur', i + 1 === st.cur); b.classList.toggle('on', st.done[i]); b.setAttribute('aria-current', i + 1 === st.cur ? 'step' : 'false'); });
  const p = PARTS[st.cur - 1]; $('#barPart').innerHTML = U('bar.partOf', { n: p.n }); $('#barTitle').textContent = p.t;
  const ready = st.done[st.cur - 1]; $('#nextBtn').classList.toggle('ready', ready); $('#nextBtn span').textContent = st.cur === 4 ? U('bar.finish') : U('bar.next');
}
$('#nextBtn').onclick = () => { sfx('click'); if (!st.done[st.cur - 1]) return toast(U('bar.notDone'), 3500); st.cur === 4 ? ending() : handover(st.cur + 1); };
$('#helpBtn').onclick = () => { sfx('click'); const h = currentHint(); toast(`<b>${U('bar.help')}</b> ${h || PARTS[st.cur - 1].help}`, 7000); };
$('#muteBtn').onclick = () => { audioStart(); setMuted(!isMuted()); $('#muteBtn').setAttribute('aria-pressed', isMuted()); };
$('#muteBtn').setAttribute('aria-pressed', isMuted());
$('#journalBtn').onclick = () => { sfx('click'); journal(); };
function bumpJournal() { if (!RM) gsap.fromTo('#journalBtn', { scale: 1.3 }, { scale: 1, duration: .6, ease: 'elastic.out(1,.4)' }); }

// ---------- playing a part ----------
function handover(n) {
  const p = PARTS[n - 1], h = $('#handover');
  h.innerHTML = `<div class="box"><span class="n">${U('ho.partOf', { n })}</span><div class="ic">${p.icon}</div><h2>${p.t}</h2><p>${p.hook}</p><button class="btn primary big" id="hoGo">${U('ho.go')}</button></div>`;
  h.hidden = false; newRun();
  if (!RM) gsap.fromTo(h.querySelector('.box'), { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .5, ease: 'power3.out' });
  $('#hoGo').focus(); $('#hoGo').onclick = () => { sfx('click'); h.hidden = true; play(n); };
}
async function play(n) {
  if (!world) return;
  audioStart(); coverTween?.kill();
  $('#cover').hidden = true; $('#intro').hidden = true; $('#end').hidden = true; $('#handover').hidden = true; $('#bar').hidden = false;
  st.cur = n; save(); bar();
  if (ff.on && D(ff.target).part !== n) stopFF();
  newRun(); cam.stop(); gsap.killTweensOf(cam); cam.onTap = null; G.pins?.kill?.(); G.ride?.kill?.(); alive();
  const t0 = Date.now();
  try { await PARTS[n - 1].run(G); if (ff.on) stopFF(); G.first = false; st.done[n - 1] = true; ((st.rec ||= {})[n] ||= { pred: {}, why: {}, try: {}, ch: {} }).sec = Math.round((Date.now() - t0) / 1000); save(); bar(); alive();
    if (n < 4) handover(n + 1); else ending();
  } catch (e) { if (e !== ABORT) { console.error(e); toast(U('bar.error'), 6000, 'warn'); } }
}

// ---------- journal & ending ----------
function journalHTML() {
  return `<div class="jr">${PARTS.map(p => { const t = st.journal[p.n]; return `<article class="${t ? 'has' : ''}">${st.done[p.n - 1] ? `<span class="jstamp" aria-label="${U('journal.done')}">✓</span>` : ''}<div class="ic">${p.icon}</div><span class="n">חלק ${p.n} · ${p.t}</span><p>${t || U('journal.empty')}</p></article>`; }).join('')}</div>`;
}
function journal() {
  const s = $('#sheet');
  s.innerHTML = `<div class="box journal" role="dialog" aria-modal="true" aria-labelledby="jT"><h2 id="jT">${U('journal.title')}</h2>${journalHTML()}<div class="acts"><button class="btn primary">${U('common.close')}</button></div></div>`;
  s.hidden = false; s.querySelector('.btn').onclick = () => { s.hidden = true; }; s.querySelector('.btn').focus();
}
function ending() {
  newRun(); $('#bar').hidden = true; const e = $('#end'); e.hidden = false;
  $('#endJournal').innerHTML = journalHTML(); certificate(); alive();
  $('#endTroll').innerHTML = troll('cheer');
  if (!RM) gsap.from('#end .jr article', { y: 24, autoAlpha: 0, stagger: .15, duration: .5, ease: 'power3.out', delay: .3 });
}
$('#endAgain').onclick = () => { sfx('click'); $('#end').hidden = true; cover(); };

// ---------- the certificate: "שגריר/ת השמש", with the player's own name, saved as a picture ----------
$('#endJournal').insertAdjacentHTML('beforebegin', '<div id="endCert"></div>');
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function certificate() {
  const C = D('p4.cert'), date = new Date().toLocaleDateString('he-IL');
  $('#endCert').innerHTML = `<div class="cert"><span class="tag">${C.tag}</span><h3>${C.title}</h3>
    <input id="certName" maxlength="28" placeholder="${C.namePh}" aria-label="${C.namePh}" value="${esc(st.name || '')}" autocomplete="off">
    <p>${C.body}</p><div class="seals">${PARTS.map((p, i) => `<span class="${st.done[i] ? 'on' : ''}">${p.medal}</span>`).join('')}</div>
    <p class="sig">${C.sign} · ${date}</p><button class="btn primary" id="certSave">${C.btn}</button></div>`;
  $('#certName').oninput = e => { st.name = e.target.value.trim(); save(); };
  $('#certSave').onclick = () => { sfx('click'); saveCert(C, date).catch(() => toast(U('cert.saveFail'), 4000)); };
  if (!RM) gsap.fromTo('#endCert .cert', { y: 30, rotate: -2, autoAlpha: 0 }, { y: 0, rotate: 0, autoAlpha: 1, duration: .7, ease: 'back.out(1.6)' });
}
async function saveCert(C, date) {
  await document.fonts?.ready;
  const W = 1600, H = 1130, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#fbf6e8'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#17365e'; x.lineWidth = 26; x.strokeRect(40, 40, W - 80, H - 80); x.strokeStyle = '#ffc94a'; x.lineWidth = 8; x.strokeRect(78, 78, W - 156, H - 156);
  x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = '#17365e';
  x.font = '400 86px "Secular One", sans-serif'; x.fillText(C.title, W / 2, 250);
  x.font = '800 96px "Assistant", sans-serif'; x.fillStyle = '#b4471b'; x.fillText(st.name || '______', W / 2, 400);
  x.fillStyle = '#14243a'; x.font = '400 40px "Assistant", sans-serif';
  let line = '', y = 500; for (const w of C.body.split(' ')) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > 1180) { x.fillText(line, W / 2, y); y += 56; line = w; } else line = t; } x.fillText(line, W / 2, y);
  const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  for (const [i, p] of PARTS.entries()) { const cx = W / 2 + (i - 1.5) * 220; x.globalAlpha = st.done[i] ? 1 : .25; x.drawImage(await pic(p.medalSrc), cx - 80, 660, 160, 200); }
  x.globalAlpha = 1; x.fillStyle = '#6b5a2a'; x.font = '700 36px "Assistant", sans-serif'; x.fillText(C.sign + ' · ' + date, W / 2, 960);
  const a = document.createElement('a'); a.download = U('cert.file') + '.png'; a.href = c.toDataURL('image/png'); document.body.append(a); a.click(); a.remove();
}

// ---------- teacher view: what this device's player did, part by part (no scores) ----------
const FEEL = U('feel.faces'), TRY = U('teacher.try');
const tries = n => n == null ? U('teacher.notYet') : n === 1 ? U('teacher.first') : U('teacher.after', { n });
function teacher() {
  const R = st.rec || {}, s = $('#sheet');
  const rows = PARTS.map((p, i) => {
    const r = R[p.n] || {}, pred = Object.entries(r.pred || {}), why = Object.entries(r.why || {}), tr = Object.entries(r.try || {}), ch = Object.entries(r.ch || {});
    const head = `${U('teacher.part', { n: p.n, title: p.t })} <small>${st.done[i] ? U('teacher.done') : U('teacher.notDone')}${r.sec ? ' · ' + U('teacher.minutes', { n: Math.max(1, Math.round(r.sec / 60)) }) : ''}${r.feel != null ? ' · ' + U('teacher.feel', { feel: FEEL[r.feel] }) : ''}</small>`;
    const list = (title, items) => items.length ? `<h4>${title}</h4><ul>${items.join('')}</ul>` : '';
    return `<section class="tv-part ${st.done[i] ? 'done' : ''}"><h3>${head}</h3>
      ${list(U('teacher.pred'), pred.map(([id, k]) => { const q = D(id); return `<li>${q.text} <b>${q.options[k] ?? ''}</b> <span class="chip ${k === q.right ? 'sun' : 'shade'}">${k === q.right ? U('teacher.same') : U('teacher.surprise')}</span></li>`; }))}
      ${list(U('teacher.why'), why.map(([id, n]) => `<li>${D(id).text} <b>${tries(n)}</b></li>`))}
      ${list(U('teacher.tries'), tr.map(([id, n]) => `<li>${TRY[id] || id}: <b>${n}</b></li>`))}
      ${list(U('teacher.challenge'), ch.map(([id, n]) => `<li>${D(id).idea}: <b>${tries(n)}</b></li>`))}</section>`;
  }).join('');
  s.innerHTML = `<div class="box teacher" role="dialog" aria-modal="true" aria-labelledby="tvT"><span class="tag">${U('teacher.tag')}</span><h2 id="tvT">${U('teacher.title', { name: esc(st.name || U('teacher.noName')) })}</h2>
    <p class="small">${U('teacher.note')}</p>${rows}
    <div class="acts"><button class="btn primary" id="tvClose">${U('common.close')}</button></div></div>`;
  s.hidden = false; $('#tvClose').onclick = () => { s.hidden = true; }; $('#tvClose').focus();
}
$('#end .acts').insertAdjacentHTML('beforeend', `<button class="btn" id="endTeacher">${U('end.teacher')}</button>`);
$('#endTeacher').onclick = () => { sfx('click'); teacher(); };
$('#cover .in')?.insertAdjacentHTML('beforeend', `<button class="btn link" id="coverTeacher">${U('cover.teacher')}</button>`);
if ($('#coverTeacher')) $('#coverTeacher').onclick = () => { sfx('click'); teacher(); };
$('#endCredits').onclick = () => { $('#credits').hidden = !$('#credits').hidden; };

// start: a teacher can open a part directly with #p1…#p4, and the storyboard opens one step with ?from=<step id>
const m = location.hash.match(/^#p([1-4])$/);
if (location.hash === '#teacher') setTimeout(teacher, 300);
const fromPart = world ? startFF(new URLSearchParams(location.search).get('from') || '') : 0;
if (OPEN && world && !fromPart) startOpen(G);
else if (fromPart) { st.intro = true; play(fromPart); }
else if (m && world) { st.intro = true; play(+m[1]); } else cover();
