// The four parts. Each follows one template: problem → find → predict → act → observe → explain → record.
// The world answers every prediction (shadow map, ray marching, reflection law); nothing is typed in.
import * as THREE from 'three';
import { dev } from './devkit.js';
import gsap from 'gsap';
import { $, say, ask, because, stampCard, task, untask, sheet, film, toast, tools, idea, feel, wait, guard, RM, hideToast, lastHint } from './ui.js';
import { H } from './world.js';
import { sunlit, sunAngles, sunDir, sunToTerrain } from './open/light-core.js';   // step 1: the one light rule
import { sfx } from './audio.js';
import { PHOTOS, ICONS, MEDALS } from './assets.js';
import { D, S, fill, verdict, ff, partMeta, U, added, resetAdded, skip, filmSrc } from './content.js';
import { craft8 } from './open/props8.js';   // R8C: crafted, textured parts in place of the world's bare code shapes (cable, cabins, mirrors, festival)
import { contact } from './open/figure.js';   // R8C: the finale crowd's soft contact shadows

const doy = (m, d) => [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][m - 1] + d;
const MONTHS = [[9, 1], [9, 15], [10, 1], [10, 15], [11, 1], [11, 15], [12, 1], [12, 15], [1, 1], [1, 15], [2, 1], [2, 15], [3, 1], [3, 15], [4, 1]].map((m, i) => [...m, U('p2.months')[i]]);
const SQ = () => new THREE.Vector3(0, H(0, 0) + .05, 0);
const fmt = (n, d = 1) => n.toLocaleString('he-IL', { maximumFractionDigits: d, minimumFractionDigits: d });

// ---------- pins: HTML labels that follow 3D points ----------
function pinLayer(G) {
  const pins = new Map();
  const upd = () => { for (const p of pins.values()) { const s = G.world.toScreen(p.pos()); p.el.style.transform = `translate(${s.x}px,${s.y}px)`; p.el.hidden = s.behind || p.off; } };
  G.world.tick.push(upd);
  return {
    add(id, pos, label, cls = '', onClick) {
      const el = document.createElement(onClick ? 'button' : 'div'); el.className = 'pin ' + cls; el.innerHTML = `<span>${label}</span>`;
      if (onClick) el.onclick = e => { e.stopPropagation(); onClick(); };
      $('#pins').append(el); pins.set(id, { el, pos, off: false }); upd(); return el;
    },
    get: id => pins.get(id)?.el, has: id => pins.has(id),
    remove(id) { pins.get(id)?.el.remove(); pins.delete(id); }, clear() { pins.forEach(p => p.el.remove()); pins.clear(); },
    kill() { this.clear(); const i = G.world.tick.indexOf(upd); if (i >= 0) G.world.tick.splice(i, 1); },
  };
}
// a glowing ray between two points (a thin additive tube that reads on a phone too)
function lineMesh(world, a, b, color = 0xffe08a, op = .9, wk = .006) {
  const m = world.beam(color); m.material.depthTest = false; m.renderOrder = 5; m.frustumCulled = false;
  world.setBeam(m, a, b, op, Math.max(.08, a.distanceTo(b) * wk)); return m;
}
function cleanup(G) { (G.trash || []).forEach(o => { o.parent?.remove(o); o.geometry?.dispose?.(); }); G.trash = []; if (G.world?.shadowFocus) { G.world.shadowFocus = null; G.world.fitShadow(); } }
const keep = (G, o) => { (G.trash ||= []).push(o); return o; };

// ---------- content steps (texts and answers come from content/rjukan.content.json) ----------
// what the player did, for the teacher view (main.js keeps it on this device). Nothing here is shown to the player as a score.
let REC = null;
const rec = (kind, id, v) => REC?.(kind, id, v);
const ANS = {};   // the predictions made in this run, for a "what we saw" block that follows a question
// a block the team added in the storyboard (content.js added()): played with the same cards as the game's own steps
let GG = null;   // the game, for the journal of a moved "aha"
async function playAdded(id) {
  const s = S(id);   // the step as the game knows it (with its part and the team's texts)
  if (s.type === 'ask') { if (!s.options.some(o => o !== '')) return; const p = await ask(fill(s.text), s.options.filter(o => o !== ''), { right: s.right }); ANS[s.id] = p; rec('pred', s.id, p); return; }
  if (s.type === 'say' && s.after && s.right && s.wrong) { const ok = ANS[s.after] === D(s.after).right, r = ok ? s.right : s.wrong; await say(s.who || 'stein', fill(r.text), { pose: r.pose, tag: s.tag || '' }); return; }
  if (s.type === 'say') { await say(s.who || 'stein', fill(s.text), { pose: s.pose, tag: s.tag || '' }); return; }
  if (s.type === 'task') { await say('stein', fill(s.text), { pose: 'point', tag: 'משימה' }); return; }
  if (s.type === 'sheet') { await sheet(Object.assign({ title: s.title, body: s.body, img: PHOTOS[s.img], alt: s.alt, credit: s.credit, kind: s.kind || 'idea' }, s.btn ? { btn: s.btn } : {})); return; }
  if (s.type === 'film') { await film({ src: filmSrc(s.src), title: s.title, tag: s.tag, btn: s.btn }); return; }
  if (s.type === 'idea') { await idea(fill(s.text), ICONS[s.icon] || ICONS[partMeta(s.part).icon]); if (s.journal) GG?.journal(s.part, s.journal); }
}
// every step the game shows: first the team's added or moved blocks just before it, then the step (unless the team deleted it
// or moved it elsewhere: then 'instead' stands in for its answer), then the added or moved blocks just after it
const around = async (id, show, instead) => { for (const x of added(id, -1)) await playAdded(x); const r = skip(id) ? instead?.() : await show(); for (const x of added(id, 1)) await playAdded(x); return r; };
// before a step the game shows without waiting (an activity, an instruction): the blocks the team put just before it
const pre = async id => { for (const x of added(id, -1)) await playAdded(x); };
const line = (id, v = {}, o = {}) => around(id, () => { const s = S(id); return say(s.who, fill(s.text, v), Object.assign({ pose: s.pose, tag: s.tag || '' }, o)); });
const result = (id, ok, v) => around(id, () => { const r = verdict(id, ok, v); return say(D(id).who, r.text, { pose: r.pose, tag: r.tag }); });
const isRight = (askId, p) => p === D(askId).right;
const question = id => around(id, async () => { const s = S(id); const p = await ask(s.text, s.options, Object.assign({ right: s.right }, s.who ? { who: s.who } : {})); ANS[id] = p; rec('pred', id, p); return p; }, () => (ANS[id] = D(id).right));   // a deleted question counts as answered right
const why = id => around(id, async () => rec('why', id, await because(S(id))));
const stamp = n => around('p' + n + '.stamp', () => { const s = S('p' + n + '.stamp'), m = partMeta(n); return stampCard({ tag: s.tag, text: s.text, btn: s.btn, title: m.title, icon: MEDALS[m.icon] }); });
const felt = n => around('p' + n + '.feel', async () => { S('p' + n + '.feel'); rec('feel', 'p' + n, await feel(n)); });
const story = id => around(id, () => { const s = S(id); return sheet(Object.assign({ title: s.title, body: s.body, img: PHOTOS[s.img], alt: s.alt, credit: s.credit, kind: s.kind || 'real' }, s.btn ? { btn: s.btn } : {})); });
const reel = id => around(id, () => { const s = S(id); return film({ src: filmSrc(s.src), title: s.title, tag: s.tag, btn: s.btn }); });
const aha = (G, id) => around(id, async () => { const s = S(id); await idea(s.text, ICONS[s.icon]); if (s.journal) G.journal(s.part, s.journal); });
// an activity the player must do; with ?from=<later step> it is done for them
const act = (p, skip) => { dev.skip = skip; const done = () => { if (dev.skip === skip) dev.skip = null; }; p.then(done, done); if (ff.on) setTimeout(skip, 0); return guard(p); };

// ============================== PART 1 · darkness in the valley: sources and reflectors ==============================
export async function part1(G) {
  const { world: W, cam } = G; cleanup(G); craft8(W); /* R8C */ resetAdded(); GG = G; REC = G.rec;
  await reel('p1.prologue'); // the problem first: the place, its people, half a year without sun, the four big questions
  W.setSun(doy(12, 1), 14); W.setMoon(-45, 42); W.setLamp(true); W.fest.visible = false; W.prism.visible = false; W.rainbow.material.opacity = 0; W.bank.visible = false; W.goalRing.visible = false;
  for (const M of W.mirrors) { M.on = false; W.updateMirror(M); } W.showMirrors(false);
  await cam.look(0, 1.2, Math.PI, .12, { dur: G.first ? 0 : 2.2, walk: [-6, 6, -5, 4.5] });
  const pins = pinLayer(G); G.pins = pins;
  const sunGlow = keep(G, new THREE.Sprite(new THREE.SpriteMaterial({ map: W.sunSprite.material.map, color: 0xffb070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })));
  { const a = W.sunA, d = sunDir({ el: 29 * Math.PI / 180, az: a.az }); sunGlow.position.copy(d.multiplyScalar(260)); sunGlow.scale.setScalar(60); W.scene.add(sunGlow); }
  const F = D('p1.find'), POS = {
    lamp: () => new THREE.Vector3(3.2, .52, -3.4), candle: () => new THREE.Vector3(-4.4, .6, -6.6), cateyes: () => new THREE.Vector3(2.6, .1, -2.4),
    sign: () => new THREE.Vector3(2.0, .32, -4.4), peak: () => new THREE.Vector3(-6, H(-6, -112) + 1, -112), moon: () => W.moon.position.clone(),
  };
  const T = Object.fromEntries(Object.entries(F.items).map(([k, it]) => [k, Object.assign({ pos: POS[k] }, it)]));
  const ids = Object.keys(T), found = new Set(); G.qa = { T, found };
  // -- problem (Nitzan's order, 2026-11-03: in the dark square first, then Thor's "what if?" film, then the task)
  await line('p1.no-sun');
  await reel('p1.opener'); // Thor's "what if?" film: a question, no answer
  await line('p1.welcome');
  // -- find
  const counter = () => fill(F.counter, { found: found.size, total: ids.length });
  await pre('p1.find'); S('p1.find'); task(fill(F.text, { counter: counter() }), F.hint);
  let hintTimer = 0; const clued = new Set();
  await act(new Promise(res => {
    const show = id => { found.add(id); T[id].pic ||= snap(W, T[id].pos(), SNAP_R[id]); sfx('found'); pins.add(id, T[id].pos, T[id].label, 'found'); toast(T[id].say, 2600); task(fill(F.text, { counter: counter() }), F.hintLater); if (found.size === 6) { cam.onTap = null; res(); } };
    cam.onTap = (x, y) => {
      let best = null, bd = 1e9;
      for (const id of ids) { if (found.has(id)) continue; const s = W.toScreen(T[id].pos()); if (s.behind) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = id; } }
      if (best && bd < Math.max(56, innerWidth * .05)) { show(best); return true; }
      return false;
    };
    G.debugFind = id => show(id);
    // the timed nudge: a clue about ONE thing still missing that was not given yet; quiet if the player just opened the hint or no new clue is left
    hintTimer = setInterval(() => {
      if (found.size >= 6 || performance.now() - lastHint().at < 20000) return;
      const id = ids.find(i => !found.has(i) && !clued.has(i) && T[i].clue && T[i].clue !== lastHint().text); if (!id) return;
      clued.add(id); toast(fill(F.nudge, { left: ids.length - found.size, clue: T[id].clue }), 5000);
    }, F.nudgeSec * 1000);
  }), () => ids.forEach(i => { if (!found.has(i)) G.debugFind(i); })).finally(() => clearInterval(hintTimer));
  untask();
  // -- predict: sort
  await line('p1.found-all');
  await pre('p1.sort'); const sort = await sortBoard(ids.map(id => ({ id, label: T[id].label, pic: T[id].pic || (T[id].pic = snap(W, T[id].pos(), SNAP_R[id])) })), Object.fromEntries(ids.map(id => [id, T[id].src ? 'src' : 'refl'])));
  G.state.sort = sort;
  // -- act + observe: switch off the lamp
  await cam.look(0.6, -1.4, Math.PI - .35, -.05, { dur: 1.4, walk: null });
  const p = await question('p1.lamp-predict');
  await pre('p1.switch'); const SW = S('p1.switch'); task(SW.text);
  tools(`<div class="tool switchbox"><button id="lampSw" class="switch on" role="switch" aria-checked="true"><span class="knob"></span></button><label for="lampSw">${SW.label}</label></div>`);
  await act(new Promise(res => $('#lampSw').onclick = () => { sfx('switch'); W.setLamp(false); $('#lampSw').classList.remove('on'); $('#lampSw').setAttribute('aria-checked', 'false'); res(); }), () => $('#lampSw').click());
  untask(); await wait(1300);
  await result('p1.lamp-seen', isRight('p1.lamp-predict', p));
  await why('p1.why');
  $('#tools').hidden = true; W.setLamp(true);
  // -- act: connect each reflector to its source
  await cam.look(0, 1.2, Math.PI * .78, .22, { dur: 1.6 });
  await line('p1.where-from');
  gsap.to(sunGlow.material, { opacity: .9, duration: 1.2 });
  const CN = D('p1.connect');
  const srcs = { lamp: T.lamp, candle: T.candle, sun: { pos: () => sunGlow.position.clone(), label: CN.sunLabel } };
  pins.add('sun', srcs.sun.pos, srcs.sun.label, 'found'); G.qa.srcs = srcs;
  await pre('p1.connect'); S('p1.connect');
  const eye = () => cam.cam.position.clone().add(new THREE.Vector3(0, -.05, 0));
  for (const { item: refl, source: ans, hint } of CN.pairs) {
    const view = { sign: [Math.PI * .8, .1, 60], moon: [-.2, .5, 66], peak: [Math.PI, .48, 60] }[refl];
    await cam.look(0, 1.2, view[0], view[1], { dur: 1.4, fov: view[2] });
    pins.get(refl).classList.add('pulse');
    task(fill(CN.text, { label: T[refl].label }), hint);
    for (const s of Object.keys(srcs)) pins.get(s).classList.add('choose');
    await act(new Promise(res => {
      for (const s of Object.keys(srcs)) pins.get(s).onclick = e => {
        e.stopPropagation();
        if (s === ans) { sfx('good'); const a = srcs[s].pos(), b = T[refl].pos(); keep(G, lineMesh(W, a, b)); const e = eye(), e2 = e.clone().lerp(b, Math.min(.6, 1.2 / e.distanceTo(b))); keep(G, lineMesh(W, b, e2, 0x9fe3ff, .7, 0)); res(); }
        else { sfx('bad'); rec('try', 'p1.connect'); toast(fill(CN.wrongToast, { source: srcs[s].label, item: T[refl].label }), 3000, 'warn'); }
      };
    }), () => pins.get(ans).click());
    pins.get(refl).classList.remove('pulse');
  }
  for (const s of Object.keys(srcs)) { const el = pins.get(s); el.classList.remove('choose'); el.onclick = null; }
  untask();
  await line('p1.sun-not-gone');
  // -- explain + check the sort
  const wrong = ids.filter(id => sort[id] !== (T[id].src ? 'src' : 'refl'));
  await pre('p1.sort-result'); const R = S('p1.sort-result');
  await sheet({ kind: R.kind, title: wrong.length ? fill(R.titleSome, { right: 6 - wrong.length }) : R.titleAll, body: [wrong.length ? R.bodySome : R.bodyAll], extra: `<div class="sorted"><div><b>${R.colSrc}</b>${ids.filter(i => T[i].src).map(i => `<span class="${wrong.includes(i) ? 'fix' : ''}">${picImg(T[i].pic)}${T[i].label}</span>`).join('')}</div><div><b>${R.colRefl}</b>${ids.filter(i => !T[i].src).map(i => `<span class="${wrong.includes(i) ? 'fix' : ''}">${picImg(T[i].pic)}${T[i].label}</span>`).join('')}</div></div>${wrong.length ? `<p class="small">${R.fixNote}</p>` : ''}`, btn: R.btn });
  // Nitzan's question (2026-11-02), with the two columns in view while the children answer
  await around('p1.common', async () => rec('why', 'p1.common', await because(Object.assign({}, S('p1.common'), { extra: `<div class="sorted mini"><div><b>${R.colSrc}</b>${ids.filter(i => T[i].src).map(i => `<span>${picImg(T[i].pic)}${T[i].label}</span>`).join('')}</div><div><b>${R.colRefl}</b>${ids.filter(i => !T[i].src).map(i => `<span>${picImg(T[i].pic)}${T[i].label}</span>`).join('')}</div></div>` }))));
  await aha(G, 'p1.idea');
  // -- the real story
  await story('p1.vemork');
  pins.kill(); cleanup(G);
  await reel('p1.film');
  await felt(1);
  await stamp(1);
}
// a picture of a found thing, cut from the 3D view around it (rendered and read in the same task, so the canvas still holds it)
const SNAP_R = { lamp: .45, candle: .3, cateyes: .1, sign: .2, peak: 14, moon: 70 };   // how big each thing is, so its picture is framed round it
function snap(W, p, r = .3) {
  try {
    const s = W.toScreen(p); if (s.behind) return '';
    W.renderer.render(W.scene, W.camera);
    const up = W.toScreen(p.clone().add(new THREE.Vector3(0, r, 0))), src = W.renderer.domElement, k = src.width / src.clientWidth, half = Math.min(140, Math.max(22, Math.hypot(up.x - s.x, up.y - s.y) * 1.6)) * k, c = document.createElement('canvas'); c.width = c.height = 112;
    c.getContext('2d').drawImage(src, s.x * k - half, s.y * k - half, half * 2, half * 2, 0, 0, 112, 112);
    return c.toDataURL('image/jpeg', .82);
  } catch { return ''; }
}
const picImg = src => src ? `<img class="found-pic" src="${src}" alt="" draggable="false">` : '';
function sortBoard(items, answers) {
  const c = S('p1.sort');
  if (ff.on) return guard(Promise.resolve(answers));
  const s = $('#sheet'), pick = {};
  s.innerHTML = `<div class="box sort" role="dialog" aria-modal="true" aria-labelledby="soT"><span class="tag">${c.tag}</span><h2 id="soT">${c.text}</h2>
    ${c.found ? `<p class="found">${c.found}</p>` : ''}<ul class="sortl">${items.map(it => `<li data-id="${it.id}">${picImg(it.pic)}<b>${it.label}</b><span class="seg"><button data-v="src">${c.src}</button><button data-v="refl">${c.refl}</button></span></li>`).join('')}</ul>
    <div class="acts"><button class="btn primary" id="sortGo" disabled>${c.btn}</button></div><p class="note">${c.note}</p></div>`;
  s.hidden = false; $('#dock').hidden = true; hideToast();
  s.querySelectorAll('.seg button').forEach(b => b.onclick = () => { sfx('click'); const li = b.closest('li'); li.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); pick[li.dataset.id] = b.dataset.v; $('#sortGo').disabled = Object.keys(pick).length < items.length; });
  return guard(new Promise(res => $('#sortGo').onclick = () => { sfx('lock'); s.hidden = true; res(pick); }));
}

// ============================== PART 2 · the mountain's shadow: straight lines, low sun, long shadows ==============================
export async function part2(G) {
  const { world: W, cam } = G; cleanup(G); craft8(W); /* R8C */ resetAdded(); GG = G; REC = G.rec;
  await reel('p2.opener'); // Stein's "what if?" film opens the part: a question, no answer
  W.fest.visible = false; W.goalRing.visible = false; W.setMoon(-95, -20); W.moon.visible = false;
  for (const M of W.mirrors) { M.on = false; W.updateMirror(M); } W.showMirrors(false);
  let mi = 0; const setM = i => { mi = i; const [m, d] = MONTHS[i]; W.setSun(doy(m, d), 12); };
  setM(0);
  await cam.orbit(new THREE.Vector3(0, 22, 22), 215, Math.PI / 2 - .32, .2, { dur: 2.6, fov: 48, lim: { yaw: [-.45, .45], pitch: [-.12, .3] } });
  const pins = pinLayer(G); G.pins = pins;
  const L = partMeta(2).labels;
  pins.add('sq', SQ, L.square, 'place');
  pins.add('ridge', () => new THREE.Vector3(0, H(0, 125) + 4, 125), L.ridge, 'place small');
  await line('p2.side-view');
  // -- predict: low sun → longer or shorter shadow?
  const p = await question('p2.shadow-predict');
  const read = () => { const el = W.sunA.el * 180 / Math.PI, lit = sunlit(SQ(), W.sunV, .5), len = 650 / Math.tan(W.sunA.el) / 1000; return { el, lit, len }; };
  const ui = tools(`<div class="tool months"><div class="rd"><span>${U('p2.sunNoon')} <b><span id="rEl" class="num"></span></b></span><span>${U('p2.shadowLen')} <b><span id="rLen" class="num"></span> ${U('p2.km')}</b></span><span id="rSq" class="chip"></span></div>
    <label for="mon" class="ml">${U('p2.month')} <b id="mName"></b></label><input id="mon" type="range" min="0" max="${MONTHS.length - 1}" step="1" value="0" aria-describedby="mName">
    <div class="ticks" aria-hidden="true">${U('p2.ticks').map(t => `<span>${t}</span>`).join('')}</div></div>`);
  const refresh = () => { const r = read(); $('#rEl').textContent = fmt(r.el, 0) + '°'; $('#rLen').textContent = fmt(r.len); $('#mName').textContent = MONTHS[mi][2]; const c = $('#rSq'); c.textContent = r.lit ? U('p2.sqSun') : U('p2.sqShade'); c.className = 'chip ' + (r.lit ? 'sun' : 'shade'); pins.get('sq').classList.toggle('shade', !r.lit); };
  const mon = $('#mon'); let cap = 6, onMove = null;
  mon.oninput = () => { if (+mon.value > cap) { mon.value = cap; toast(D('p2.months').capToast, 2000); } setM(+mon.value); sfx('tick'); refresh(); onMove?.(); };
  refresh();
  await pre('p2.months'); { const s = S('p2.months'); task(s.text, s.hint); }
  await act(new Promise(res => onMove = () => { if (mi === 6) res(); }), () => { mon.value = 6; mon.dispatchEvent(new Event('input')); });
  untask(); onMove = null; await wait(900);
  const r12 = read();
  await result('p2.shadow-seen', isRight('p2.shadow-predict', p), { len: fmt(r12.len) });
  // -- straight lines: can light bend over the ridge?
  const p2 = await question('p2.bend-predict');
  await pre('p2.ray'); const RY = S('p2.ray'); task(RY.text);
  ui.insertAdjacentHTML('beforeend', `<button class="btn primary" id="rayGo">${RY.button}</button>`);
  await act(new Promise(res => $('#rayGo').onclick = res), () => $('#rayGo').click()); $('#rayGo').remove(); untask(); sfx('click');
  const sq = SQ().add(new THREE.Vector3(0, .5, 0)), hit = sunToTerrain(sq, W.sunV, 900);
  const from = hit.clone().addScaledVector(W.sunV, 260);
  const beam = keep(G, lineMesh(W, from, from.clone().addScaledVector(W.sunV, -1), 0xffd36b, 1)); const o = { t: .01 };
  await guard(new Promise(res => gsap.to(o, { t: 1, duration: RM ? .1 : 1.6, ease: 'power1.in', onUpdate: () => W.setBeam(beam, from, from.clone().lerp(hit, o.t), 1, 4), onComplete: res })));
  sfx('bad');
  keep(G, lineMesh(W, hit, sq, 0xff5a5a, .45, .02));
  pins.add('stop', () => hit.clone().add(new THREE.Vector3(0, 3, 0)), RY.stopLabel, 'warnpin');
  await wait(900);
  await result('p2.ray-seen', isRight('p2.bend-predict', p2));
  await why('p2.why');
  pins.remove('stop'); cleanup(G);
  await aha(G, 'p2.idea');
  // -- challenge: when does the sun come back?
  cap = MONTHS.length - 1;
  await line('p2.when-back');
  await pre('p2.find-month'); const FM = S('p2.find-month'); task(FM.text, FM.hint);
  ui.insertAdjacentHTML('beforeend', `<button class="btn primary" id="thisM">${FM.button}</button>`);
  const firstLit = G.qa_firstLit = MONTHS.findIndex((m, i) => i > 6 && sunlit(SQ(), sunDir(sunAngles(doy(m[0], m[1]), 12)), .5));
  await act(new Promise(res => $('#thisM').onclick = () => {
    if (mi === firstLit) { sfx('good'); res(); }
    else if (mi < 6 || !read().lit) { sfx('bad'); rec('try', 'p2.find-month'); toast(FM.toastShade, 3000, 'warn'); }
    else { sfx('bad'); rec('try', 'p2.find-month'); toast(FM.toastLate, 3200, 'warn'); }
  }), () => { mon.value = firstLit; mon.dispatchEvent(new Event('input')); $('#thisM').click(); });
  untask(); $('#tools').hidden = true;
  await line('p2.month-found', { month: MONTHS[firstLit][2] });
  await line('p2.real-rjukan');
  // -- the real story: Krossobanen (1928)
  await story('p2.kross');
  // ride (December, noon): tap when the cabin leaves the shadow
  setM(6);
  const ride = async () => {
    W.setCabin(0); cam.mode = 'free'; rec('try', 'p2.ride'); W.shadowFocus = { obj: W.cabin, r: 45 }; // a sharp shadow of the cabin and its cable on the ride (world.fitShadow)
    const c = cam.cam, look = new THREE.Vector3();
    const lit = t => { const q = W.cableCurve.getPoint(t).add(new THREE.Vector3(0, -.55, 0)); return sunlit(q, W.sunV, 1); };
    let first = 1; for (let t = 0; t <= 1; t += .005) if (lit(t)) { first = t; break; }
    G.qa = { rideFirst: first };
    const o = { t: 0 }; let pressed = -1; G.qa.ride = o;
    await pre('p2.ride'); const RD = S('p2.ride');
    tools(`<button class="btn big primary" id="sunNow">${RD.button}</button>`);
    task(RD.text);
    $('#sunNow').onclick = () => { if (pressed < 0) { pressed = o.t; sfx('lock'); $('#sunNow').disabled = true; } };
    const upd = () => { const p = W.setCabin(o.t); c.position.copy(p).add(new THREE.Vector3(3.2, .2, 2.4)); look.copy(p).add(new THREE.Vector3(-.4, -.4, 0)); c.lookAt(look); };
    await act(new Promise(res => { G.ride = gsap.to(o, { t: 1, duration: 15, ease: 'none', onUpdate: upd, onComplete: res }); }), () => { pressed = first; G.ride.progress(1); });
    untask(); $('#tools').hidden = true;
    return { first, pressed };
  };
  let res = await ride();
  while (Math.abs(res.pressed - res.first) > .1) {
    const RA = D('p2.ride-again');
    const msg = res.pressed < 0 ? RA.msgNone : res.pressed < res.first ? RA.msgEarly : RA.msgLate;
    const again = await line('p2.ride-again', { msg }, { btns: [{ label: RA.btnAgain, value: true, primary: true }, { label: RA.btnSkip, value: false }] });
    if (!again) break; res = await ride();
  }
  if (Math.abs(res.pressed - res.first) <= .1) sfx('good');
  await line('p2.in-sun');
  pins.kill(); cleanup(G);
  await reel('p2.film');
  await felt(2);
  await stamp(2);
}

// ============================== PART 3 · a mirror on the mountain: reflection ==============================
function mirrorPad(n = 1) {
  return `<div class="tool pad"><div class="mtabs" ${n > 1 ? '' : 'hidden'} role="group" aria-label="${U('p3.whichMirror')}">${[0, 1, 2].map(i => `<button data-m="${i}" class="${i === 1 ? 'on' : ''}">${U('p3.mirrorN', { n: i + 1 })}</button>`).join('')}</div>
    <div class="pg"><div class="pair"><span class="pl">${U('p3.tilt')}</span><button class="arr" data-a="tilt" data-d="-1" aria-label="${U('p3.tiltUp')}">▲</button><button class="arr" data-a="tilt" data-d="1" aria-label="${U('p3.tiltDown')}">▼</button></div>
    <div class="pair"><span class="pl">${U('p3.turn')}</span><button class="arr" data-a="turn" data-d="1" aria-label="${U('p3.turnRight')}">▶</button><button class="arr" data-a="turn" data-d="-1" aria-label="${U('p3.turnLeft')}">◀</button></div>
    <div class="rd"><span>${U('p3.fromRing')} <b id="rDist" class="num">—</b></span><span id="rMsg" class="small"></span></div></div></div>`;
}
export async function part3(G) {
  const { world: W, cam } = G; cleanup(G); craft8(W); /* R8C */ resetAdded(); GG = G; REC = G.rec;
  await reel('p3.opener'); // Stein's "what if?" film opens the part: a question, no answer
  W.fest.visible = false; W.moon.visible = false; W.setLamp(true);
  W.setSun(doy(12, 1), 12);
  const sq = SQ(); W.goalRing.visible = true;
  const [M1, M2, M3] = W.mirrors; for (const M of W.mirrors) { M.on = false; W.updateMirror(M); } W.showMirrors(true);
  W.aimAt(M2, new THREE.Vector3(9, H(9, -42), -42)); M2.on = true; W.updateMirror(M2);
  await story('p3.eyde');
  await cam.orbit(new THREE.Vector3(0, 16, -34), 92, .5, .3, { dur: 2.6, fov: 50, lim: { yaw: [-.4, .4], pitch: [-.15, .25] } });
  const pins = pinLayer(G); G.pins = pins;
  const L = partMeta(3).labels;
  pins.add('m', () => M2.pos.clone().add(new THREE.Vector3(0, 2.6, 0)), L.mirror, 'place small');
  pins.add('sq', () => sq.clone().add(new THREE.Vector3(0, .5, 0)), L.square, 'place');
  await line('p3.mirror-intro');
  // -- predict: how far does the spot move for one degree?
  const p = await question('p3.degree-predict');
  await pre('p3.one-degree'); const OD = S('p3.one-degree');
  tools(`<div class="tool"><button class="btn big primary" id="oneDeg">${OD.button}</button></div>`);
  task(OD.text);
  await act(new Promise(res => $('#oneDeg').onclick = res), () => $('#oneDeg').click()); sfx('click'); untask();
  const before = M2.hit.clone(); await guard(new Promise(r => gsap.to(M2, { tilt: M2.tilt - 1, duration: RM ? .1 : 1.2, ease: 'power2.inOut', onUpdate: () => W.updateMirror(M2), onComplete: r })));
  const moved = before.distanceTo(M2.hit) * 10;
  await wait(500);
  await result('p3.degree-seen', isRight('p3.degree-predict', p), { m: Math.round(moved) });
  // -- act: aim mirror 2 into the ring
  const pad = tools(mirrorPad(1));
  let active = M2, onAim = null;
  const dist = M => M.hit ? Math.hypot(M.hit.x - sq.x, M.hit.z - sq.z) : Infinity;
  const show = () => { const d = dist(active); $('#rDist').textContent = isFinite(d) ? U('p3.metres', { n: Math.round(d * 10) }) : U('p3.noHit'); $('#rMsg').textContent = d < 1.2 ? U('p3.inRing') : ''; };
  bindPad(pad, () => active, M => { W.updateMirror(M); show(); onAim?.(); }, i => { active = W.mirrors[i]; show(); });
  show();
  await pre('p3.aim'); { const s = S('p3.aim'); task(s.text, s.hint); }
  await line('p3.buttons-explain', {}, { btns: [{ label: D('p3.buttons-explain').btn, value: 1, primary: true }] });
  $('#tools').hidden = false;
  const inRing = M => dist(M) < 1.2;
  const autoAim = (...Ms) => () => { for (const M of Ms) { W.aimAt(M, sq.clone()); W.updateMirror(M); } show(); onAim?.(); };
  await act(new Promise(res => { onAim = () => { if (inRing(M2)) res(); }; onAim(); }), autoAim(M2));
  onAim = null; sfx('good'); untask();
  await line('p3.light-in-square');
  // -- the sun moves
  const p2 = await question('p3.hour-predict');
  // a running clock: time passes, the sun moves, and the spot drifts on its own (the kid only starts it and watches)
  await pre('p3.hour'); const HR = S('p3.hour');
  pad.insertAdjacentHTML('afterbegin', `<div class="clock" id="clk"><svg viewBox="0 0 64 64" class="dial" aria-hidden="true"><circle cx="32" cy="32" r="29"/>${[...Array(12)].map((_, i) => `<line x1="32" y1="6" x2="32" y2="10" transform="rotate(${i * 30} 32 32)"/>`).join('')}<line id="hH" x1="32" y1="32" x2="32" y2="18"/><line id="hM" x1="32" y1="32" x2="32" y2="10"/></svg>
    <b id="hrT" class="num">12:00</b><button class="btn primary" id="clkGo">${HR.button}</button></div>`);
  const setClock = h => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60) % 60; $('#hrT').textContent = `${hh}:${String(mm).padStart(2, '0')}`; $('#hH').setAttribute('transform', `rotate(${(h % 12) * 30} 32 32)`); $('#hM').setAttribute('transform', `rotate(${(h % 1) * 360} 32 32)`); };
  const runClock = (from, to, dur, each) => guard(new Promise(res => { const o = { h: from }; gsap.to(o, { h: to, duration: RM || ff.on ? .2 : dur, ease: 'none', onUpdate: () => { W.setSun(doy(12, 1), o.h); setClock(o.h); each?.(o.h); show(); }, onComplete: res }); }));
  setClock(12); task(HR.text);
  await act(new Promise(res => $('#clkGo').onclick = res), () => $('#clkGo').click()); sfx('click'); $('#clkGo').disabled = true;
  await runClock(12, 13.5, 8);
  untask(); await wait(600);
  await result('p3.hour-seen', isRight('p3.hour-predict', p2));
  await why('p3.why');
  await pre('p3.re-aim'); { const s = S('p3.re-aim'); task(s.text, s.hint); }
  await act(new Promise(res => { onAim = () => { if (inRing(M2)) res(); }; onAim(); }), autoAim(M2));
  onAim = null; sfx('good'); untask();
  // the computer: a small correction every few minutes keeps the light on the square for as long as the sun reaches the mirror
  await line('p3.computer-intro');
  await pre('p3.computer'); const CP = S('p3.computer');
  $('#clk').insertAdjacentHTML('beforeend', `<span class="pcw"><button class="switch" id="pcSw" role="switch" aria-checked="false" aria-label="${CP.switch}"><span class="knob"></span></button><span class="pcl">${CP.switch}: <b id="pcState">${CP.off}</b></span><span class="small" id="pcFix"></span></span>`);
  $('#clkGo').disabled = false; $('#clkGo').textContent = CP.button;
  let pcOn = false;
  $('#pcSw').onclick = () => { pcOn = !pcOn; sfx('switch'); $('#pcSw').classList.toggle('on', pcOn); $('#pcSw').setAttribute('aria-checked', pcOn); $('#pcState').textContent = pcOn ? CP.on : CP.off; };
  task(CP.text, CP.hint);
  await act(new Promise(res => {
    $('#clkGo').onclick = async () => {
      $('#clkGo').disabled = true; sfx('click'); let fixes = 0, last = -1;
      W.setSun(doy(12, 1), 11.75); W.aimAt(M2, sq.clone()); W.updateMirror(M2);
      await runClock(11.75, 13.75, 10, h => { const step = Math.floor(h * 15); if (pcOn && step !== last) { last = step; W.aimAt(M2, sq.clone()); W.updateMirror(M2); fixes++; $('#pcFix').textContent = `${CP.fixes} ${fixes}`; } });
      if (pcOn && inRing(M2)) res(); else { toast(CP.lost, 4000, 'warn'); sfx('bad'); $('#clkGo').disabled = false; }
    };
  }), () => { if (!pcOn) $('#pcSw').click(); $('#clkGo').click(); });
  sfx('good'); untask();
  await line('p3.computer-seen');
  await line('p3.real-mirrors');
  W.setSun(doy(12, 1), 13); setClock(13); W.aimAt(M2, sq.clone()); W.updateMirror(M2); show(); // the computer keeps mirror 2 on the square for the three-mirror task
  // -- three mirrors
  W.setSun(doy(12, 1), 13);
  W.aimAt(M1, new THREE.Vector3(-14, H(-14, -30), -30)); W.aimAt(M3, new THREE.Vector3(16, H(16, 12), 12)); M1.on = M3.on = true; W.updateMirror(M1); W.updateMirror(M3);
  await line('p3.three-intro');
  await pre('p3.aim-three'); const A3 = S('p3.aim-three');
  $('.mtabs').hidden = false;
  pad.insertAdjacentHTML('beforeend', `<div class="meter" aria-live="polite"><span>${A3.meterLabel}</span><i></i><i></i><i></i></div>`);
  const meter = () => { const n = W.mirrors.filter(inRing).length; pad.querySelectorAll('.meter i').forEach((el, i) => el.classList.toggle('on', i < n)); return n; };
  task(A3.text, A3.hint);
  await act(new Promise(res => { onAim = () => { if (meter() === 3) res(); }; onAim(); }), autoAim(...W.mirrors));
  onAim = null; sfx('aha'); untask(); $('#tools').hidden = true;
  await story('p3.numbers');
  // -- explain: equal angles (2D check)
  await pre('p3.angle'); const a = await angleCheck();
  await result('p3.angle-seen', a);
  await aha(G, 'p3.idea');
  pins.kill(); cleanup(G);
  await reel('p3.film');
  await felt(3);
  await stamp(3);
}
function bindPad(pad, getM, changed, pickM) {
  let hold = 0, rep = 0;
  const step = (b) => { const M = getM(); M[b.dataset.a] += +b.dataset.d * .1 * (b.dataset.a === 'turn' ? 1.6 : 1) * (1 + Math.min(rep, 30) / 6); rep++; changed(M); };
  pad.querySelectorAll('.arr').forEach(b => {
    const start = e => { e.preventDefault(); sfx('tick'); rep = 0; step(b); clearInterval(hold); hold = setInterval(() => step(b), 70); };
    const stop = () => clearInterval(hold);
    b.addEventListener('pointerdown', start); b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rep = 0; step(b); } });
  });
  pad.querySelectorAll('.mtabs button').forEach(b => b.onclick = () => { sfx('click'); pad.querySelectorAll('.mtabs button').forEach(x => x.classList.toggle('on', x === b)); pickM(+b.dataset.m); });
}
function angleCheck() {
  const A = S('p3.angle');
  if (ff.on) return guard(Promise.resolve(true));
  const s = $('#sheet');
  const ray = (x2, y2, c, l) => `<g class="cand" data-k="${l}"><line x1="150" y1="150" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="15" fill="${c}"/><text x="${x2}" y="${y2 + 6}" text-anchor="middle">${l}</text></g>`;
  s.innerHTML = `<div class="box angle" role="dialog" aria-modal="true" aria-labelledby="anT"><span class="tag">${A.tag}</span><h2 id="anT">${A.text}</h2>
    <svg viewBox="0 0 300 190" class="angsvg" role="img" aria-label="${A.alt}">
      <rect x="30" y="150" width="240" height="10" rx="3" fill="#bfe3ff"/><line x1="150" y1="150" x2="150" y2="40" stroke="#ffffff55" stroke-dasharray="5 5"/>
      <line x1="40" y1="60" x2="150" y2="150" stroke="#ffd36b" stroke-width="6" stroke-linecap="round"/><polygon points="150,150 128,140 138,128" fill="#ffd36b"/>
      ${ray(205, 30, '#7fd8ff', 'א')}${ray(260, 60, '#b0bc22', 'ב')}${ray(275, 128, '#ff9a7a', 'ג')}</svg>
    <div class="opts row">${['א', 'ב', 'ג'].map((l, i) => `<button class="opt" data-i="${i}"><span class="k">${l}</span></button>`).join('')}</div></div>`;
  s.hidden = false;
  return guard(new Promise(res => s.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    const ok = +b.dataset.i === A.right; sfx(ok ? 'good' : 'bad'); b.classList.add(ok ? 'right' : 'wrong'); s.querySelector('.angsvg').classList.add('reveal');
    s.querySelector('.angsvg').insertAdjacentHTML('beforeend', '<path d="M118 124 A40 40 0 0 1 150 110" stroke="#ffd36b" stroke-width="3" fill="none"/><path d="M150 110 A40 40 0 0 1 182 124" stroke="#b0bc22" stroke-width="3" fill="none"/>');
    setTimeout(() => { s.hidden = true; res(ok); }, RM ? 400 : 1600);
  })));
}

// ============================== PART 4 · colour in the square, and the sun festival ==============================
const L4 = U('p4.lights'), O4 = U('p4.objects');
const LIGHTS = { white: [1, 1, 1, 0xffffff, L4.white], red: [1, 0, 0, 0xff2020, L4.red], green: [0, 1, 0, 0x20ff40, L4.green], blue: [0, 0, 1, 0x2a5cff, L4.blue] };
// the parts of the Norwegian flag (and the snowman) as the colours each one reflects
const OBJ = { field: [1, 0, 0, O4.field], white: [1, 1, 1, O4.white], cross: [0, 0, 1, O4.cross], snow: [1, 1, 1, O4.snow] };
const seen = (o, l) => { const r = OBJ[o].slice(0, 3).map((v, i) => v * LIGHTS[l][i]).join(''); return U('p4.seen')[r]; };
export async function part4(G) {
  const { world: W, cam } = G; cleanup(G); craft8(W); /* R8C */ resetAdded(); GG = G; REC = G.rec;
  await reel('p4.opener'); // Stein's "what if?" film opens the part: a question, no answer
  W.moon.visible = false; W.fest.visible = false; W.setStage(null); W.goalRing.visible = false;
  W.setSun(doy(12, 1), 12.5); W.showMirrors(true); W.hemi.intensity = 1;
  const sq = SQ();
  for (const [i, M] of W.mirrors.entries()) { M.on = true; W.aimAt(M, new THREE.Vector3((i - 1) * .5, 0, (i - 1) * .3)); W.updateMirror(M); }
  await cam.look(-3.6, -6.2, .42, -.1, { dur: G.first ? 0 : 2.4, walk: [-7, 7, -8, 8] });
  await line('p4.ingrid-hello');
  // -- prism
  const p = await question('p4.prism-predict');
  // hands-on: (1) drag the crystal into the beam, colours appear only when it is in the light; (2) turn it until the rainbow lands on the snow wall
  await pre('p4.hang'); const HG = S('p4.hang'), TN = S('p4.turn');
  const M = W.mirrors[1], r = M.r.clone(), at = M.hit.clone().addScaledVector(r, -1.6);
  const flat = new THREE.Vector3(r.x, 0, r.z).normalize(), side = new THREE.Vector3(-flat.z, 0, flat.x);
  const fp = M.hit.clone().addScaledVector(flat, 3.4); fp.y = H(fp.x, fp.z) + .62; const a = .62, nrm = new THREE.Vector3(-flat.x * Math.cos(a), Math.sin(a), -flat.z * Math.cos(a));
  W.rainbow.position.copy(fp); W.rainbow.lookAt(fp.clone().add(nrm));
  W.bank.position.copy(fp).addScaledVector(nrm, -.14); W.bank.quaternion.copy(W.rainbow.quaternion); W.bank.visible = true;
  W.prism.visible = true; W.rainbow.material.opacity = 0;
  let u = -2.4, turn = 2.6; // crystal sideways offset from the beam, and how far the colours land from the wall's middle
  const place = () => {
    W.prism.position.copy(at).addScaledVector(side, u); W.prism.rotation.y = turn * .35;
    const inBeam = Math.max(0, 1 - Math.abs(u) / .45), onWall = Math.abs(turn) < 1.6 ? 1 : .35;
    W.rainbow.position.copy(fp).addScaledVector(side, turn); W.rainbow.material.opacity = .95 * inBeam * onWall;
    return { inBeam, onWall: Math.abs(turn) < .4 };
  };
  place();
  tools(`<div class="tool prismctl"><label for="prU">${HG.label}</label><input id="prU" type="range" min="-240" max="240" value="-240">
    <label for="prT">${TN.label}</label><input id="prT" type="range" min="-260" max="260" value="260" disabled><span class="small" id="prMsg" aria-live="polite"></span></div>`);
  task(HG.text, HG.hint);
  await act(new Promise(res => $('#prU').oninput = () => { u = +$('#prU').value / 100; if (place().inBeam > .7) { sfx('aha'); $('#prU').disabled = true; res(); } }), () => { $('#prU').value = 0; $('#prU').dispatchEvent(new Event('input')); });
  u = 0; place(); untask();
  $('#prT').disabled = false; task(TN.text, TN.hint);
  await act(new Promise(res => $('#prT').oninput = () => { turn = +$('#prT').value / 100; const s = place(); $('#prMsg').textContent = s.onWall ? TN.onWall : ''; if (s.onWall) { sfx('good'); $('#prT').disabled = true; res(); } }), () => { $('#prT').value = 0; $('#prT').dispatchEvent(new Event('input')); });
  untask(); await wait(900); $('#tools').hidden = true;
  await result('p4.rainbow-seen', isRight('p4.prism-predict', p));
  await aha(G, 'p4.idea-white');
  // -- evening: coloured stage light
  await line('p4.evening');
  W.setSun(doy(12, 1), 17); W.hemi.intensity = .1; for (const m of W.mirrors) { m.on = false; W.updateMirror(m); }
  W.prism.visible = false; W.rainbow.material.opacity = 0; W.bank.visible = false; W.fest.visible = true; W.setLamp(false);
  const back = innerWidth < innerHeight ? 2.8 : 0; // portrait phones: step back so the flag and the snowman fit
  await cam.look(-.6, -2.4 + back, Math.PI, -.08 - back * .02, { dur: 1.8, walk: null, fov: 55 });
  let light = 'white';
  const setL = k => { light = k; W.setStage(LIGHTS[k][3]); document.querySelectorAll('#tools .lt').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === k)); };
  setL('white');
  const p2 = await question('p4.flag-predict');
  await pre('p4.blue'); const BL = S('p4.blue');
  const ui = tools(`<div class="tool lights"><span class="pl">${BL.label}</span>${Object.entries(LIGHTS).map(([k, v]) => `<button class="lt" data-l="${k}" style="--c:#${v[3].toString(16).padStart(6, '0')}" aria-pressed="${k === 'white'}">${v[4]}</button>`).join('')}</div>`);
  ui.querySelectorAll('.lt').forEach(b => b.onclick = () => { sfx('click'); setL(b.dataset.l); onL?.(); });
  let onL = null;
  task(BL.text);
  await act(new Promise(res => onL = () => { if (light === 'blue') res(); }), () => ui.querySelector('.lt[data-l="blue"]').click());
  onL = null; untask(); await wait(1200);
  await result('p4.flag-seen', isRight('p4.flag-predict', p2));
  await why('p4.why');
  await aha(G, 'p4.idea-color');
  // -- challenge: three orders from Ingrid
  await pre('p4.orders'); const OR = S('p4.orders');
  ui.insertAdjacentHTML('beforeend', `<button class="btn primary" id="okL">${OR.button}</button>`);
  for (const { object: o, ok, line: ln } of OR.orders) {
    await say(OR.who, ln, { pose: OR.pose, tag: OR.tag });
    $('#tools').hidden = false; task(fill(OR.text, { line: ln }), OR.hint);
    await act(new Promise(res => $('#okL').onclick = () => {
      if (ok.includes(light)) { sfx('good'); toast(fill(OR.toastOk, { object: OBJ[o][3], seen: seen(o, light) }), 2600, 'good'); res(); }
      else { sfx('bad'); rec('try', 'p4.orders'); toast(fill(OR.toastNo, { light: LIGHTS[light][4], object: OBJ[o][3], seen: seen(o, light) }), 3200, 'warn'); }
    }), () => { setL(ok[0]); $('#okL').click(); });
    untask();
  }
  $('#tools').hidden = true;
  await reel('p4.film');
  await felt(4);
  await stamp(4);
  // -- the big challenge: one question from each part, retried freely; the world shows every right answer
  await line('p4.ch-intro');
  const CH = {
    'p4.ch-source': () => { W.setSun(doy(12, 1), 17); W.hemi.intensity = .1; for (const m of W.mirrors) { m.on = false; W.updateMirror(m); } W.fest.visible = true; W.setStage(null); W.setLamp(false); },
    'p4.ch-color': () => W.setStage(LIGHTS.blue[3]),
    'p4.ch-shadow': () => { W.setStage(null); W.fest.visible = false; W.hemi.intensity = 1; W.setLamp(true); W.setSun(doy(3, 15), 12); },
    'p4.ch-mirror': () => { W.setSun(doy(12, 1), 12.5); for (const [i, M2] of W.mirrors.entries()) { M2.on = true; W.aimAt(M2, new THREE.Vector3((i - 1) * .5, 0, (i - 1) * .3)); W.updateMirror(M2); } },
  };
  CH['p4.ch-source']();
  for (const id of Object.keys(CH)) { const s = S(id); rec('ch', id, await because(s, CH[id], true)); await wait(500); await say(s.who, s.ok, { pose: 'cheer', tag: s.tag }); }
  await line('p4.ch-done');
  // -- finale: next noon, the whole town in the sun
  W.setStage(null); W.fest.visible = false; W.setLamp(true);
  W.setSun(doy(12, 2), 12.5); for (const [i, M2] of W.mirrors.entries()) { M2.on = true; W.aimAt(M2, new THREE.Vector3((i - 1) * .5, 0, (i - 1) * .3)); W.updateMirror(M2); }
  W.alive?.(4); // the whole town is out; a few more walk in to stand in the sun
  const crowd = keep(G, makeCrowd(W.alive ? 12 : 34, W)); W.scene.add(crowd);
  await cam.look(4.2, 4.6, -2.4, -.05, { dur: 1.2, walk: null });
  crowd.children.forEach((c, i) => gsap.fromTo(c.position, { x: c.userData.from.x, z: c.userData.from.z }, { x: c.userData.to.x, z: c.userData.to.z, duration: RM ? .1 : 3 + Math.random() * 2, delay: i * .08, ease: 'power1.out' }));
  await wait(RM ? 300 : 3500);
  await cam.orbit(new THREE.Vector3(0, 14, -30), 95, .2, .25, { dur: RM ? 0 : 5, fov: 50 });
  await line('p4.finale');
}
// Round 8 C: the finale crowd were coloured capsules with a ball for a head (bare code shapes next to the town's photo villagers). Now the
// townspeople's own cut-out pictures (the same ChatGPT people as the square's villagers, plus the baker and the running children), each
// a picture standing on its feet that turns to the camera, a little taller or shorter, some mirrored, with a soft contact shadow.
const CROWD = [['img/v02/mother.webp', .2], ['img/v02/sled.webp', .19], ['img/v02/worker.webp', .21], ['img/v02/girl.webp', .16], ['img/open/baker.webp', .2], ['img/open/kids.webp', .15]];
const crowdTex = {};
function makeCrowd(n = 34, W = null) {
  const g = new THREE.Group(), asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p), loader = new THREE.TextureLoader();
  for (let i = 0; i < n; i++) {
    const p = new THREE.Group(), [file, h0] = CROWD[i % CROWD.length], h = h0 * (.92 + Math.random() * .16), flip = Math.random() < .5 ? -1 : 1;
    const ct = crowdTex[file] ||= (() => { const c = { fit: [] }; c.t = loader.load(asset(file), x => { c.ok = true; c.fit.forEach(f => f()); }); c.t.colorSpace = THREE.SRGBColorSpace; c.t.anisotropy = 4; return c; })(), t = ct.t;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .25, alphaTest: .5, roughness: .9, side: THREE.DoubleSide }));
    const fit = () => { const im = t.image; if (im?.width) m.scale.set(h * im.width / im.height * flip, h, 1); }; m.scale.set(h * .4 * flip, h, 1); if (ct.ok) fit(); else ct.fit.push(fit);   // stands on its feet at its picture's width once loaded
    m.castShadow = true; m.name = 'r8c-crowd'; p.add(m);
    const sh = contact(h * .55, h * .25); sh.position.y = .022; sh.material.opacity = .5; p.add(sh);
    const a = Math.random() * Math.PI * 2, rr = .5 + Math.random() * 1.2;   // not on top of each other in the middle (was 0 to 1.2)
    p.userData.to = { x: Math.cos(a) * rr, z: Math.sin(a) * rr * .8 }; const fa = Math.random() * Math.PI * 2; p.userData.from = { x: Math.cos(fa) * 7, z: Math.sin(fa) * 6 };
    p.position.set(p.userData.from.x, 0, p.userData.from.z); p.userData.pic = m; g.add(p);
  }
  // every picture turns to the camera (y only), as the square's villagers do; the turn stops when the crowd is cleared away
  if (W?.tick) { const turn = () => { if (!g.parent) { const k = W.tick.indexOf(turn); if (k >= 0) W.tick.splice(k, 1); return; } const c = W.camera.position; for (const p of g.children) p.rotation.y = Math.atan2(c.x - p.position.x, c.z - p.position.z); }; W.tick.push(turn); }
  return g;
}
