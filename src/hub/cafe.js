// The square hub, round 2 (docs/hub-round2_2026-12-01.md): the café owner's candle and generator, and the cat in the dark corner.
// v3's loop (p1.js restaurant + corner, core.js), brought by a person in short talks:
//  1. a real thing in front of her (the café, its candle, three bulbs, the generator; the dark nook)
//  2. talks, not menus: the person says a line, Ingrid picks one of 2-3 sentences, the person answers that very one (src/hub/talk.js,
//     the talks in src/data/hub-talks.json). Her bet, her guess at the number and her "why" are her replies.
//  3. her hands in the 3D room: she drags the lux meter onto the table, switches the bulbs off one by one or pulls the generator's
//     plug, points the torch into the dark corner
//  4. the world answers at once: the number falls bulb by bulb, the flame burns on; the before and after readings stand side by side
//  5. the "why", in her words: three sentences, retried, the owner answers each wrong one in her own words
//  6. two misses in a row bring "what did we see?" first; two first-try hits bring a harder one (v3 core.js). Round 3: what the owner
//     says is chosen by the dialogue engine (src/dlg/, tabs in src/data/dlg/): Hint gives level 1, level 2 only after she tried
//     something, then the choice to be shown (a ring); quiet time brings only an offer (a small hint, show us, more time)
//  7. the evidence card (v3 core.js evCard): the scene's picture, the readings, "we found that..." in her words, into the journal
//  8. the idea is named after she has done it; only the deeds feed it (K.evid → gain() in day.js stays the one place); the café remembers.
// The lux meter is fetched from the workshop (the engineer gives it, in a talk), the torch from home. Outside, her torch on the square's
// road sign after the cat is free transfer: a line of her own and an event on the bus, never credit.
// Runs only with ?hub=1 (src/hub/flag.js). Texts: content.ui 'open.day.hub.*' (drafts for Nitzan, or v3's reviewed lines).
import * as THREE from 'three';
import gsap from 'gsap';
import { $, RM, toast } from '../ui.js';
import { sfx } from '../audio.js';
import { FACE } from '../open/people.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCafe, VIEWS, dirOf } from './cafe-room.js';
import { makeTalk } from './talk.js';
import './hub.css';

const V = (...a) => new THREE.Vector3(...a);
const idleAfter = K => K.dlg?.char('cook')?.idleAfter ?? 15;   // seconds of quiet before the owner offers help (Characters tab)
const NEAR_CANDLE = .45;                                // metres: the meter counts as "by the candle"
const ACTION = ['measure', 'unplug', 'plug', 'torch'];
const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const fmtLux = n => (n >= 10 ? Math.round(n) : n.toFixed(1));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// the hint texts are rows of the Lines tab now (src/data/dlg/lines.json, H_* and SHOW_*)

export function makeCafe(K) {
  const { W, walker, h, plain } = K;
  const C = () => {
    const c = ((K.S.hub ||= {}).cafe ||= { stage: 'meet', bet: null, A: null, B: null, deed: false, why: false, plugged: false, catBet: null, eyesSeen: false, cat: false, catWhy: false, done: false, help: { candle: 'alone', cat: 'alone' }, sign: false, visits: 0 });
    c.ev ||= {}; return c;
  };
  const lv = () => ((K.S.hub ||= {}).lv ||= []);           // first-try answers to the "why" questions (v3's level)
  const LV = {
    push: f => { lv().push(f ? 1 : 0); if (lv().length > 12) lv().shift(); save(); },
    strong: () => { const a = lv(); return a.length >= 2 && !!a[a.length - 1] && !!a[a.length - 2]; },
    weak: () => { const a = lv(); return a.length >= 2 && !a[a.length - 1] && !a[a.length - 2]; },
    used: id => !!((K.S.hub ||= {}).chal ||= {})[id], use: id => { ((K.S.hub ||= {}).chal ||= {})[id] = 1; save(); },
  };
  const save = () => K.save();

  // ---------------------------------------------------------------- round 3: every line through the dialogue engine (src/dlg/)
  // facts: what the engine reads (src/data/dlg/facts.json); speak: the engine picks the act, then the line; the line's slot says where
  let changes = 0, offered = false, demo = false, ringPt = null, tookTime = false, helpSig = null, pulses = 0;
  function facts(ev, x = {}) {
    const c = C(), thing = x.thing || (['torch', 'catWhy', 'catTalk', 'needTorch'].includes(step) ? 'cat' : 'candle');
    return { ev, scene: open ? 'cafe' : 'square', step: open ? step : null, stage: c.stage, thing, hands: open && ACTION.includes(step) && !quizOn,
      lit: R ? R.litN() : null, gen: R ? !!R.s.gen : null, meterOn: !!meterAt, byCandle: !!(R && meterAt && byCandle()),
      deed: thing === 'cat' ? !!c.cat : !!c.deed, named: thing === 'cat' ? !!c.catWhy : !!c.why, guessOpen: open && (step === 'predict' || step === 'catTalk'),
      pred: c.pred || null, bet: c.bet || null, catBet: c.catBet || null, eyesSeen: !!c.eyesSeen, plugged: !!c.plugged, visits: c.visits || 0,
      done: !!c.done, justDone, wentTorch: !!c.wentTorch, bagTorch: !!K.inBag('torch'), bagMeter: !!K.inBag('meter'),
      helpGiven: hint, changes, offered, ringOn: !!(demo && ringPt), tookTime, offerOpen: !!$('#hTalkB').querySelector('[id^=t-offer-]'), idle: Math.round(now() - lastAct), ...x };
  }
  function speak(ev, { who = 'cook', vars, lead = '', f = {} } = {}) {
    if (!K.dlg) return null;
    watch();
    const d = K.dlg.decide(who, facts(ev, f)), L = d.line;
    if (!L || d.act === 'Stay-silent') return d;
    const keys = String(L.key || '').split('|').filter(Boolean);
    d.text = keys.map(k => h(k, vars)).join(' ');
    if (L.help) { const c = C(), deed = step === 'torch' ? 'cat' : 'candle'; c.help[deed] = L.help === 'shown' || c.help[deed] === 'shown' ? 'shown' : 'hinted'; K.helpUp?.('hub_' + deed, c.help[deed]); }
    if (d.act === 'Scaffold' || d.act === 'Demonstrate') {
      dropOffer(); hint++; changes = 0; K.S.prof && (K.S.prof.hints = (K.S.prof.hints || 0) + 1); save(); K.log?.('hub_hint', { step, n: hint, line: L.id });
      const b = step === 'torch' ? $('#hTorch') : step === 'measure' || (step === 'unplug' && !R.litN()) ? $('#hMeter') : null;
      if (hint >= 2 && b && !RM) gsap.fromTo(b, { scale: 1 }, { scale: 1.12, duration: .35, yoyo: true, repeat: 3 });
    }
    if (L.ring === 'yes') { demo = true; ringPt = ringAt()?.clone() || null; helpSig = sig(); }   // the ring keeps the point it was given
    if (L.slot === 'lead') return d;
    if (L.slot === 'hint') hintLine(keys[0]);
    else if (L.slot === 'idea') idea(keys[0]);
    else if (L.slot === 'square') sayLine(d.text);
    else if (keys.length) say(keys.length === 1 ? keys[0] : `<span>${d.text}</span>`, L.mood || 'neutral', vars, lead);
    if (L.replies) offerButtons(String(L.replies).split('|'));
    return d;
  }
  // a talk chosen by the engine (its row names the talk); the fallback keeps the scene going if the tabs say nothing
  const talkFor = (fallback, ev = 'step', who = 'cook') => (K.dlg && K.dlg.decide(who, facts(ev)).line?.talk) || fallback;
  // the offer: Ingrid's 2-3 sentences under the owner's line; her hands stay free (no talk lock)
  function offerButtons(list) {
    const box = $('#hTalkB'); box.classList.add('col');
    box.innerHTML = ME() + list.map(v => `<button type="button" class="btn opt h-reply" id="t-offer-${v}" data-v="${v}"><span class="l">${h('hub.dlg.r.' + v)}</span></button>`).join('');
    box.querySelectorAll('button').forEach(b => { b.onclick = () => { sfx('click'); const v = b.dataset.v; box.innerHTML = ''; act(); if (v === 'time') tookTime = true; K.log?.('hub_offer', { step, pick: v }); speak(v); }; });
  }
  const dropOffer = () => { const bx = $('#hTalkB'); if (bx.querySelector('[id^=t-offer-]')) { bx.innerHTML = ''; bx.classList.remove('col'); } };
  // the ring and the hint line belong to one moment: a change of the lit count, of the meter's place or of the step ends them
  const sig = () => `${step}|${R ? R.litN() : ''}|${meterAt ? meterAt.toArray().map(x => x.toFixed(3)).join(',') : ''}`;
  function clearHelp() { demo = false; ringPt = null; hintLine(''); dropOffer(); }
  function watch() { const s = sig(); if (helpSig !== null && s !== helpSig) { tookTime = false; clearHelp(); } helpSig = s; }
  // Hint pressed while an offer is open and nothing new can be said: the offer's buttons pulse
  function pulse(bs) { pulses++; if (!bs.length) return; if (RM) { bs[0].focus({ preventScroll: true }); return; } gsap.killTweensOf(bs); gsap.fromTo(bs, { scale: 1 }, { scale: 1.07, duration: .16, yoyo: true, repeat: 5, ease: 'power1.inOut', clearProps: 'transform' }); }
  // before the first reading all the light must be on: until then the meter's number is a "?" (the "before" needs the whole light)
  function liveLux(n) { return step === 'measure' && R && R.litN() < 3 ? '?' : fmtLux(n); }
  const FACEOF = (who, mood) => FACE(who === 'engineer' ? 'engineer' : 'cafe', mood);
  const WHO = who => h(who === 'engineer' ? 'r5.job.ws.who' : 'r5.job.cafe.who');
  const ME = () => `<p class="h-me">${h('hub.t.me')}:</p>`;
  const SETS = () => K.rooms.SETS;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);

  // ---------------------------------------------------------------- the talks: on the square a card, in the café the talk strip
  const cardView = {
    show(o) {
      K.card({ who: WHO(o.who), av: FACEOF(o.who, o.mood), text: o.html, col: true, extra: ME(),
        btns: o.replies.map(r => ({ l: r.html, cls: 'opt h-reply', id: `t-${o.id}-${r.value ?? r.i}`, ok: o.kind === 'why' ? r.ok : undefined, f: () => o.pick(r.i, null) })) });
    },
    feedback() {}, good() {}, strike() {}, lock() {},
  };
  const talkOut = makeTalk({ h, view: cardView, lv: LV, log: K.log, bus: K.bus });

  // ---------------------------------------------------------------- outside: the café owner at her door, the engineer at his
  const nearEl = document.createElement('div'); nearEl.className = 'd-near d-near-door h-near'; nearEl.hidden = true; $('#open').append(nearEl);
  const lineEl = document.createElement('div'); lineEl.className = 'd-say d-townline h-line'; lineEl.hidden = true; lineEl.setAttribute('role', 'status'); $('#open').append(lineEl);
  function sayLine(t, ms = 6500) { lineEl.innerHTML = `<p>${t}</p>`; lineEl.hidden = false; if (!RM) gsap.fromTo(lineEl, { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: .35 }); clearTimeout(sayLine.t); sayLine.t = setTimeout(() => { lineEl.hidden = true; }, ms); }
  let doorShown = false, metNear = false, remindNear = false, cookNear = true, torchNear = false, engNear = false, againNear = false;
  const free = () => K.mode === 'hub' && !K.busy && $('#dock').hidden && $('#sheet').hidden && !walker.st.hold && !open && !K.rooms.open && !K.town?.prompt;
  W.tick.push(() => {
    if (open) return;
    const P = walker.P, c = C(), door = SETS().cafe.door, cook = SETS().cafe.outside, eng = SETS().ws.outside;
    const dC = dist(P, cook), dD = dist(P, door), dE = dist(P, eng), ok = free();
    // the owner greets her once she comes near (again after she has walked off, if she said "later")
    if (c.stage === 'meet') { if (dC < 2.0 && ok && !metNear) { metNear = true; meet(); } else if (dC > 4) metNear = false; }
    if (c.stage === 'fetch' && dD < 1.6 && ok && !remindNear) { remindNear = true; speak('near'); } else if (dD > 3) remindNear = false;
    // back at the owner before the meter (only after she has walked off: right after the talk the owner has just said it)
    if (c.stage === 'fetch' && dC < 2.0 && ok && !cookNear) { cookNear = true; speak('near'); } else if (dC > 4) cookNear = false;
    if (c.stage === 'fetch') { if (dE < 1.8 && ok && !engNear) { engNear = true; give(); } else if (dE > 3.5) engNear = false; }
    if (c.stage === 'torch' && !K.inBag('torch') && dD < 1.6 && ok && !torchNear) { torchNear = true; speak('near'); } else if (dD > 2.2) torchNear = false;
    if (c.stage === 'done' && dC < 2.0 && ok && !againNear) { againNear = true; speak('near'); } else if (dC > 4) againNear = false;
    const want = ok && dD < .8 && ['meter', 'in', 'torch', 'done'].includes(c.stage);
    if (want !== doorShown) { doorShown = want; nearEl.hidden = !want; nearEl.innerHTML = want ? `<button type="button" class="btn primary" id="hDoor"><span class="l">${h('r5.job.cafe.door')}</span><span class="c">${h('free')}</span></button>` : ''; if (want) $('#hDoor').onclick = () => enter(); }
  });
  addEventListener('keydown', e => { if (e.code === 'KeyE' && doorShown && !open && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) { e.preventDefault(); enter(); } });
  K.rooms.cafeDoor = () => { const c = C(); if (open) return; if (c.stage === 'meet') { if (free()) meet(); return; } if (c.stage === 'fetch') { speak('near'); return; } enter(); };

  function endCard(who, react) {
    if (!react) { K.hub(); return; }
    K.card({ who: WHO(who), av: FACEOF(who, 'pleased'), text: react, btns: [] });
    clearTimeout(endCard.t); endCard.t = setTimeout(() => { if (!$('#dock').hidden && $('#dock').querySelector('.acts')?.children.length === 0) K.hub(); }, RM ? 1500 : 3400);
  }
  // the owner's talk at her door: her bet (or "later"), then she sends Ingrid for the engineer's lux meter
  function meet() {
    const c = C(); K.log?.('hub_meet');
    talkOut.play(talkFor('meet', 'near'), { done: r => {
      if (r.picks.meet && r.picks.meet !== 'later') { c.bet = r.picks.meet; K.log?.('hub_bet', { thing: 'candle', b: c.bet }); }
      if (r.end === 'fetch') { c.stage = 'fetch'; cookNear = true; }
      save(); endCard('cook', r.react);
    } });
  }
  // the engineer's talk: what the meter does, and "measure twice: before and after"; then it goes into the bag
  function give() {
    const c = C();
    talkOut.play(talkFor('give', 'near', 'engineer'), { done: r => { K.hub(); K.take('meter', () => { c.stage = K.inBag('meter') ? 'meter' : 'fetch'; save(); endCard('engineer', r.react); }); } });
  }

  // ---------------------------------------------------------------- inside: the room
  const el = document.createElement('div'); el.id = 'hCafe'; el.className = 'h-room'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="h-stage" id="hStage"><canvas id="hCanvas" aria-hidden="true"></canvas><div class="h-tags" id="hTags"><div class="h-read" id="hRead" hidden></div><div class="h-ring" id="hRing" hidden></div></div>
    <div class="h-talk"><div class="av" id="hFace"></div><div class="tx"><small id="hWho"></small><p id="hSay" aria-live="polite"></p><p class="h-fb" id="hFb" aria-live="polite" hidden></p><p class="h-hint" id="hHint" hidden></p><p class="h-idea" id="hIdea" hidden></p><div class="b" id="hTalkB"></div></div></div>
    <div class="h-exit"><button type="button" class="btn" id="hLeave"><span class="l">${h('r5.job.leave')}</span></button></div>
    <div class="h-ba" id="hBA" hidden></div>
    <div class="h-bar" id="hBar" role="group"></div>
    <div class="h-ev" id="hEv" hidden></div></div>`;
  document.body.append(el);
  let open = false, R = null, renderer = null, cam = null, step = '', hint = 0, lastAct = 0, clock = 0, view = 'room', camTw = null;
  let justDone = false, meterHeld = false, meterAt = null, meterSpr = null, torchOn = false, onEyes = false, eyesT = 0, offT = 0, readBT = 0, quizOn = false;
  let drag = null, ghostAt = null, noClick = 0, catPic = null;
  const ndc = new THREE.Vector2(0, 0), rc = new THREE.Raycaster(); let pointerIn = false;
  const camP = { eye: V(...VIEWS.room.eye), yaw: VIEWS.room.yaw, pitch: VIEWS.room.pitch, fov: VIEWS.room.fov };
  $('#hLeave', el).onclick = () => leave();

  function setCam() { cam.position.copy(camP.eye); cam.fov = camP.fov; cam.updateProjectionMatrix(); cam.lookAt(camP.eye.clone().add(dirOf(camP.yaw, camP.pitch))); cam.updateMatrixWorld(); }
  function goView(id, now) {
    view = id; const v = VIEWS[id]; R.dimNook = id === 'corner'; R.setLights(); camTw?.kill();
    if (now || RM) { camP.eye.set(...v.eye); camP.yaw = v.yaw; camP.pitch = v.pitch; camP.fov = v.fov; setCam(); return; }
    const from = { ...camP, eye: camP.eye.clone() }, to = V(...v.eye), o = { k: 0 };
    camTw = gsap.to(o, { k: 1, duration: 1.4, ease: 'power2.inOut', onUpdate: () => { camP.eye.lerpVectors(from.eye, to, o.k); camP.yaw = from.yaw + (v.yaw - from.yaw) * o.k; camP.pitch = from.pitch + (v.pitch - from.pitch) * o.k; camP.fov = from.fov + (v.fov - from.fov) * o.k; setCam(); } });
  }
  const toScreen = p => { const v = p.clone().project(cam), c = $('#hCanvas').getBoundingClientRect(); return { x: c.left + (v.x * .5 + .5) * c.width, y: c.top + (-v.y * .5 + .5) * c.height, behind: v.z > 1 }; };
  const stageXY = p => { const s = toScreen(p), r = $('#hStage').getBoundingClientRect(); return { x: s.x - r.left, y: s.y - r.top, behind: s.behind }; };

  // the talk strip: the owner's face and line; Ingrid's 2-3 sentences under it, or nothing while her hands are busy
  function say(key, mood = 'neutral', v, lead = '') {
    $('#hFace').innerHTML = FACEOF('cook', mood); $('#hWho').innerHTML = WHO('cook');
    const t = typeof key === 'string' && key.startsWith('<') ? key : h(key, v);
    $('#hSay').innerHTML = [lead, t].filter(Boolean).join(' '); $('#hSay').dataset.key = key;
    $('#hFb').hidden = true; $('#hTalkB').innerHTML = ''; $('#hTalkB').classList.remove('col');
    if (!RM) gsap.fromTo('#hSay', { autoAlpha: .3 }, { autoAlpha: 1, duration: .3 });
  }
  const roomView = {
    show(o) {
      quizOn = true; $('#hFace').innerHTML = FACEOF(o.who, o.mood); $('#hWho').innerHTML = WHO(o.who);
      $('#hSay').innerHTML = o.html; $('#hSay').dataset.key = 'talk:' + o.id; $('#hFb').hidden = true;
      const box = $('#hTalkB'); box.classList.toggle('col', !!o.col);
      box.innerHTML = ME() + o.replies.map(r => `<button type="button" class="btn opt h-reply" id="t-${o.id}-${r.value ?? r.i}" data-o="${r.i}" data-kind="${r.kind || ''}"${o.kind === 'why' ? ` data-ok="${r.ok ? 1 : 0}"` : ''}><span class="l">${r.html}</span></button>`).join('');
      box.querySelectorAll('button').forEach(b => { b.onclick = () => { if (b.disabled) return; act(); sfx('click');
        if (o.kind !== 'why') { box.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.classList.add('picked'); quizOn = false; }
        o.pick(+b.dataset.o, b); }; });
      if (!RM) { gsap.fromTo('#hSay', { autoAlpha: .3 }, { autoAlpha: 1, duration: .3 }); const bs = [...box.querySelectorAll('button')]; gsap.fromTo(bs, { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: .3, stagger: .08, delay: .25, clearProps: 'opacity,transform' });
        setTimeout(() => bs.forEach(x => { x.style.opacity = ''; x.style.transform = ''; x.style.visibility = ''; }), 1300); }   // never left hidden (seen once at 1920 under load)
    },
    feedback(html, kind) { fb(html, kind); },
    good(b) { sfx('found'); b?.classList.add('good'); },
    strike(b) { sfx('click'); if (!b) return; b.classList.add('bad'); b.disabled = true; if (!RM) gsap.fromTo(b, { x: -8 }, { x: 0, duration: .5, ease: 'elastic.out(1,.25)' }); },
    lock() { $('#hTalkB').querySelectorAll('button').forEach(x => { x.disabled = true; }); },
  };
  const talk = makeTalk({ h, view: roomView, lv: LV, log: K.log, bus: K.bus });
  const why = (id, lead, then) => talk.why(id, { lead, done: first => { quizOn = false; then(first); } });
  function fb(html, kind) { const f = $('#hFb'); f.innerHTML = html; f.className = 'h-fb ' + kind; f.hidden = false; }
  function idea(key) { const i = $('#hIdea'); i.innerHTML = `<b>${h('hub.ideaTag')}</b> ${h(key)}`; i.hidden = false; if (!RM) gsap.fromTo(i, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: .4 }); }
  function hintLine(key) { const e = $('#hHint'); if (!key) { e.hidden = true; return; } e.innerHTML = h(key); e.hidden = false; if (!RM) gsap.fromTo(e, { autoAlpha: 0 }, { autoAlpha: 1, duration: .3 }); }
  const now = () => performance.now() / 1000;
  const act = () => { lastAct = now(); offered = false; };

  // the before / after boxes, named by the state of the light (v3 readout + baLabels): the number flies into its box
  function baDraw() {
    const c = C(), on = ['measure', 'predict', 'unplug', 'why', 'plug'].includes(step) || (step === 'ev' && c.B != null && !c.ev.candle);
    const e = $('#hBA'); e.hidden = !on; if (!on) return;
    const box = (k, v, i) => `<div class="h-box${v == null ? ' wait' : ''}${v == null && (i === 0 ? c.A == null : c.A != null) ? ' next' : ''}" data-i="${i}"><small>${h(k)}</small><b>${v == null ? '?' : fmtLux(v)}</b><span>${h('hub.lux')}</span></div>`;
    e.innerHTML = box('hub.ev.on', c.A, 0) + box('hub.ev.off', c.B, 1);
  }
  function baFly(i, n, from) {
    baDraw(); const to = $(`#hBA .h-box[data-i="${i}"]`); if (!to || RM || !from) return;
    const r = $('#hStage').getBoundingClientRect(), t = to.getBoundingClientRect(), f = document.createElement('div'); f.className = 'h-fly'; f.textContent = fmtLux(n);
    Object.assign(f.style, { left: from.x + 'px', top: from.y + 'px' }); $('#hStage').append(f);
    gsap.fromTo(f, { scale: 1.4 }, { left: t.left - r.left + t.width / 2, top: t.top - r.top + t.height / 2, scale: .9, duration: .8, ease: 'power2.inOut', onComplete: () => { f.remove(); gsap.fromTo(to, { scale: 1.15 }, { scale: 1, duration: .45, ease: 'back.out(2)' }); } });
  }

  // the bar: the lux meter (dragged onto the table, or clicked then placed) and the torch, from her bag; a hint
  function bar() {
    const b = [];
    if (K.inBag('meter') && ['measure', 'unplug', 'plug'].includes(step)) b.push(`<button type="button" class="btn h-tool${meterHeld ? ' held' : ''}" id="hMeter" aria-pressed="${meterHeld}"><img alt="" src="${asset('img/hub/meter.webp')}"><span class="l">${h(meterAt ? 'hub.cafe.meterMove' : 'hub.cafe.meterBtn')}</span></button>`);
    if (K.inBag('torch') && ['torch', 'catWhy', 'end'].includes(step)) b.push(`<button type="button" class="btn h-tool${torchOn ? ' held' : ''}" id="hTorch" aria-pressed="${torchOn}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l-2 6v12h-4V9zM10 13h4"/></svg><span class="l">${h('hub.cafe.torchBtn')}</span></button>`);
    if (meterAt && ['measure', 'unplug', 'plug'].includes(step)) b.push(`<div class="h-meter" role="status"><span class="t">${h('hub.cafe.readLabel')}</span><b id="hNow">${liveLux(R.luxAt(meterAt))}</b><span class="u">${h('hub.lux')}</span></div>`);
    if (ACTION.includes(step)) b.push(`<button type="button" class="btn h-hintb" id="hHintB"><span class="l">${h('hub.hintBtn')}</span></button>`);
    $('#hBar').innerHTML = b.join(''); baDraw();
    const m = $('#hMeter');
    if (m) { m.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); act(); drag = { x: e.clientX, y: e.clientY, moved: false, btn: true }; torchOn = R.s.torch = false; });
      m.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); meterHeld = !meterHeld; bar(); cursor(); } }); }
    $('#hTorch')?.addEventListener('click', () => { act(); changes++; tookTime = false; torchOn = !torchOn; R.s.torch = torchOn; meterHeld = false; sfx('click'); bar(); cursor(); });
    $('#hHintB')?.addEventListener('click', () => { act(); hintUp(); });
  }
  function cursor() { $('#hCanvas').style.cursor = drag ? 'grabbing' : meterHeld ? 'copy' : torchOn ? 'none' : 'default'; }
  const setNdc = e => { const r = $('#hCanvas').getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  // the meter follows her pointer while she drags it: its number is live on the way, and it lands where she lets go
  addEventListener('pointermove', e => {
    if (!open || !drag) return; const inside = setNdc(e); act();
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
    if (!drag.moved) return; const hit = inside ? pick() : null; ghostAt = hit && !onGen(hit) ? hit.point.clone().add(V(0, .04, 0)) : null;
    if (ghostAt) placeMeter(ghostAt); else if (meterAt) placeMeter(meterAt); else if (meterSpr) meterSpr.visible = false;
    cursor();
  });
  addEventListener('pointerup', e => {
    if (!open || !drag) return; const d = drag; drag = null;
    if (!d.moved) { if (d.btn) { meterHeld = !meterHeld; sfx('click'); bar(); } cursor(); return; }
    noClick = performance.now() + 250;
    if (ghostAt) { meterAt = ghostAt; ghostAt = null; meterHeld = false; changes++; placeMeter(meterAt); sfx('click'); measureNow(); bar(); }
    else { ghostAt = null; if (meterAt) placeMeter(meterAt); else if (meterSpr) meterSpr.visible = false; }
    cursor();
  });

  // help (round 3): the Hint button asks the engine; level 1 and 2 are words, then only the demonstration she chooses (a ring, logged as shown)
  // where the ring points: with the generator on and a bulb dark it is the first dark bulb, never the generator (a click there would switch the whole room off)
  const lightsAt = () => { const k = R.s.gen ? R.s.bulbs.findIndex((x, n) => !R.bulbOn(n)) : -1; return k >= 0 ? R.bulbAt[k] : R.genAt; };
  const ringAt = () => step === 'torch' ? (R.cat ? R.catAt.clone().add(V(0, .3, 0)) : null) : step === 'measure' ? (R.litN() < 3 ? lightsAt() : R.candleAt) : step === 'plug' ? lightsAt() : step === 'unplug' ? (C().A != null && !R.litN() ? R.candleAt : R.genAt) : null;
  function hintUp() { const d = speak('hint'), bs = [...$('#hTalkB').querySelectorAll('[id^=t-offer-]')]; if (d && d.act === 'Stay-silent' && bs.length) pulse(bs); }

  // ---------------------------------------------------------------- the steps
  function go(s, lead = '') { step = s; hint = 0; changes = 0; tookTime = false; clearHelp(); helpSig = sig(); act(); quizOn = false; bar(); cursor(); const f = STEPS[s]; f && f(lead); }
  const litN = () => R.litN();
  const STEPS = {
    measure(lead) { speak('step', { lead }); },
    // her guess at the number, before she changes anything (v3's candle challenge, now for everyone)
    predict() {
      const c = C();
      talk.play(talkFor('predict'), { vars: { n: fmtLux(c.A) }, done: r => { c.pred = r.value; save(); K.log?.('hub_guess', { thing: 'candle', pred: c.pred }); go('unplug', r.react); } });
    },
    unplug(lead) { speak('step', { lead }); },
    why() {
      const c = C();
      const lead = speak('deed', { vars: { a: fmtLux(c.A), b: fmtLux(c.B) } })?.text || h('hub.t.after', { a: fmtLux(c.A), b: fmtLux(c.B) });   // her guess next to the result
      why(talkFor('why'), lead, first => { K.log?.('hub_why', { thing: 'candle', first }); c.why = true; save(); evidence('candle', () => { speak('named', { f: { thing: 'candle' } }); go('plug'); }); });
    },
    plug() { speak('step'); },
    bulbsWhy() {
      const c = C(); $('#hIdea').hidden = true;
      why(talkFor('bulbs'), '', first => { K.log?.('hub_why', { thing: 'bulbs', first }); c.bulbsWhy = true; save(); go('catTalk', h('hub.t.plugged')); });
    },
    catTalk(lead) {
      const c = C(); goView('corner'); $('#hIdea').hidden = true; if (meterSpr) meterSpr.visible = false;
      talk.play(talkFor('cat'), { lead, done: r => { c.catBet = r.value; K.log?.('hub_bet', { thing: 'cat', b: c.catBet }); save(); toTorch(r.react); } });
    },
    torch(lead) { speak('step', { lead }); },
    catWhy() {
      const c = C(); const lead = speak('deed', { f: { thing: 'cat' } })?.text || h('hub.cafe.cat.gone.glow');   // her bet next to what the eyes did
      why(talkFor('catWhy'), lead, first => { K.log?.('hub_why', { thing: 'cat', first }); c.catWhy = true; save();
        evidence('cat', () => { justDone = true; c.done = true; c.stage = 'done'; roomMark(); save(); speak('named', { f: { thing: 'cat' } }); setTimeout(() => go('end'), RM ? 300 : 900); }); });
    },
    end() { if (R.cat) R.cat.visible = false; goView('room'); speak('step'); justDone = false; $('#hLeave').classList.add('primary'); },
  };
  function toTorch(lead = '') {
    const c = C();
    if (K.inBag('torch')) { c.stage = 'in'; save(); go('torch', lead); return; }
    step = 'needTorch'; bar();
    talk.play(talkFor('noTorch'), { lead, done: r => { c.stage = 'torch'; c.wentTorch = true; save(); say(`<span>${r.react}</span>`, 'neutral'); quizOn = true; setTimeout(() => { quizOn = false; if (open && step === 'needTorch') leave(); }, RM ? 400 : 2400); } });
  }
  // where to start (or carry on) when she comes in
  function resume() {
    const c = C(); R.s.bulbs = [1, 1, 1];
    if (c.done) { R.s.gen = 1; R.setLights(); R.extraCandles(); if (R.cat) R.cat.visible = false; go('end'); return; }
    if (!c.why && c.B == null) { if (c.A != null) { c.A = null; c.pred = null; save(); } R.s.gen = 1; R.setLights(); go('measure'); return; }   // back before the "after": the meter was picked up, so a fresh "before"
    if (!c.why) { R.s.gen = 0; R.setLights(); go('why'); return; }
    if (!c.ev.candle) { R.s.gen = 0; R.setLights(); step = 'ev'; bar(); evidence('candle', () => go('plug')); return; }
    if (!c.plugged) { R.s.gen = 0; R.setLights(); go('plug'); return; }
    R.s.gen = 1; R.setLights(); R.extraCandles();
    if (!c.bulbsWhy) { go('bulbsWhy'); return; }
    if (!c.catBet) { go('catTalk'); return; }
    goView('corner', true);
    if (!c.cat) { toTorch(); return; }
    if (!c.catWhy) { go('catWhy'); return; }
    step = 'ev'; bar(); evidence('cat', () => { c.done = true; c.stage = 'done'; roomMark(); save(); go('end'); });
  }

  // ---------------------------------------------------------------- her hands: a click in the room
  function pick(filter) {
    rc.setFromCamera(ndc, cam);
    const hits = rc.intersectObjects(R.scene.children, true).filter(x => x.object.isMesh && !x.object.userData.noPick && x.object.visible && x.object !== R.cat && !(meterSpr && x.object === meterSpr));
    return filter ? hits.filter(filter)[0] : hits[0];
  }
  const under = (hit, g) => { let o = hit?.object; while (o) { if (o === g) return true; o = o.parent; } return false; };
  const onGen = hit => !!hit && (under(hit, R.genG) || hit.point.distanceTo(R.genAt) < .55);
  const onBulb = hit => { if (!hit) return -1; const i = R.bulbG.findIndex(g => g && under(hit, g)); return i >= 0 ? i : R.bulbAt.findIndex(b => b.distanceTo(hit.point) < .3); };
  const handsOn = () => ['measure', 'unplug', 'plug'].includes(step);
  function click() {
    if (!open || quizOn || performance.now() < noClick) return; act();
    const hit = pick();
    if (meterHeld) {                                       // put the meter down where she clicked
      if (!hit || onGen(hit)) return;
      meterAt = hit.point.clone().add(V(0, .04, 0)); meterHeld = false; changes++; placeMeter(meterAt); sfx('click'); cursor(); measureNow(); bar(); return;
    }
    if (!handsOn()) return;
    const bi = onBulb(hit); if (bi >= 0) { toggleBulb(bi); return; }
    if (onGen(hit)) { setGen(R.s.gen ? 0 : 1); afterLight(true); }
  }
  function toggleBulb(i) { R.s.bulbs[i] ^= 1; R.setLights(); sfx('click'); K.log?.('hub_bulb', { i, on: R.s.bulbs[i] }); afterLight(); }
  function setGen(on) { R.s.gen = on ? 1 : 0; R.setLights(); sfx('click'); K.log?.('hub_gen', { on }); }
  // the world after each switch: what the owner says depends on the step and on how many bulbs still shine
  function afterLight(viaGen = false) {   // viaGen: the change was the generator switch (the bulb hint only then: a hint line in the card must not cover a bulb she is clicking)
    const c = C(), n = litN(); changes++;
    if (step === 'measure') { speak('change'); if (n === 3 && byCandle()) measureNow(); return; }
    if (step === 'unplug') {
      if (n === 0) { K.bus?.emit('EVT_SOURCE_OFF', { cause: 'player', subject: R.s.gen ? 'OBJ_CAFE_BULBS' : 'OBJ_CAFE_GENERATOR' }); if (byCandle()) readBT = 0; }
      speak('change', { vars: { n } });
      return;
    }
    if (step === 'plug') {
      if (n === 3) { c.plugged = true; save(); K.log?.('hub_plug'); R.extraCandles(); hintLine(''); go('bulbsWhy'); }
      else speak('change', { f: { viaGen } });
    }
  }
  function placeMeter(p) {
    if (!meterSpr) { const t = new THREE.TextureLoader().load(asset('img/hub/meter.webp')); t.colorSpace = THREE.SRGBColorSpace; meterSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, alphaTest: .4 })); meterSpr.scale.set(.095, .2, 1); meterSpr.center.set(.5, 0); meterSpr.userData.noPick = true; R.scene.add(meterSpr); }
    meterSpr.position.copy(p).add(V(0, -.04, 0)); meterSpr.visible = true;
  }
  const byCandle = () => meterAt && meterAt.distanceTo(R.candleAt) < NEAR_CANDLE;
  function measureNow() {
    const c = C(), n = R.luxAt(meterAt);
    if (step === 'measure') {
      if (byCandle() && litN() === 3) { speak('measure'); c.A = +n.toFixed(1); c.stage = 'in'; save(); K.log?.('hub_measure', { thing: 'candle', when: 'before', lux: c.A }); baFly(0, c.A, stageXY(meterAt.clone().add(V(0, .24, 0)))); go('predict'); }
      else speak('measure', { vars: { n: fmtLux(n) } });   // not by the candle, or a bulb is off before the "before"
      return;
    }
    if (step === 'unplug' && !byCandle()) speak('measure', { vars: { n: fmtLux(n) } });
  }

  // ---------------------------------------------------------------- the evidence card (v3 core.js evCard): the picture, the readings, her sentence
  function snap() { try { renderer.render(R.scene, cam); const s = document.createElement('canvas'); s.width = 320; s.height = 180; s.getContext('2d').drawImage(renderer.domElement, 0, 0, 320, 180); return s.toDataURL('image/jpeg', .72); } catch (e) { return null; } }
  function evidence(id, then) {
    const c = C(); if (c.ev[id]) { then(); return; }
    const cards = ((K.S.hub ||= {}).cards ||= {}), n = Object.keys(cards).length + 1;
    const pic = id === 'cat' ? (catPic || snap()) : (c.pic || snap());
    const reads = id === 'candle' ? `<div class="h-evr"><b>${h('hub.ev.lux')}</b><span>${h('hub.ev.on')}: <i>${fmtLux(c.A)}</i></span><span>${h('hub.ev.off')}: <i>${fmtLux(c.B)}</i></span><small>${h('hub.lux')}</small></div>`
      : `<div class="h-evr"><b>${h('hub.ev.saw')}</b><span>${h('hub.ev.seen')}</span></div>`;
    const bet = id === 'candle' ? c.bet && plain('hub.t.meet.r.' + c.bet) : c.catBet && plain('hub.cafe.cat.bet.' + c.catBet);
    const chips = plain('hub.ev.chips.' + id).split('|');
    const e = $('#hEv'); quizOn = true; step = step === 'end' ? step : 'ev'; bar();
    e.innerHTML = `<div class="h-evc" role="dialog" aria-label="${esc(plain('hub.ev.' + id))}"><h3>${h('hub.ev.' + id)}<span class="h-tag">${h('hub.ev.num', { n })}</span></h3>
      <div class="h-evm"><div class="h-evp">${pic ? `<img alt="" src="${pic}">` : ''}</div>${reads}</div>
      ${bet ? `<p class="h-evg"><b>${h('hub.ev.guess')}</b> ${esc(bet)}</p>` : ''}
      <p class="q">${h('hub.ev.write')}</p><div class="h-evw"><span>${h('hub.ev.starter')}</span><textarea id="hEvT" rows="2" maxlength="160" placeholder="${esc(plain('hub.ev.ph'))}"></textarea></div>
      <p class="h-evn" hidden>${h('hub.ev.nudge')}</p><div class="h-chips">${chips.map((t, i) => `<button type="button" class="h-chip" data-c="${i}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
      <div class="h-evb"><button type="button" class="btn primary" id="hEvGo" disabled><span class="l">${h('hub.ev.save')}</span></button></div></div>`;
    e.hidden = false; const T = $('#hEvT'), go2 = $('#hEvGo'), KEYW = plain('hub.ev.keys.' + id).split('|'), nudge = e.querySelector('.h-evn');
    const fits = () => { const v = T.value.trim(); return v.split(/\s+/).length >= 2 && KEYW.some(k => v.includes(k)); };
    const ok = () => { const v = T.value.trim(); go2.disabled = !fits(); nudge.hidden = !(v.length >= 4 && !fits()); };
    if (!RM) { gsap.fromTo(e.querySelector('.h-evc'), { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .35 }); const im = e.querySelector('.h-evp img'); if (im) gsap.fromTo(im, { filter: 'brightness(2.4) saturate(0) blur(3px)' }, { filter: 'brightness(1) saturate(1) blur(0px)', duration: 1.4, ease: 'power2.out' }); }
    e.querySelectorAll('.h-chip').forEach(b => { b.onclick = () => { act(); T.value = (T.value.trim() + ' ' + b.textContent).trim(); b.setAttribute('aria-pressed', 'true'); ok(); if (!RM) gsap.fromTo(b, { scale: 1.15 }, { scale: 1, duration: .4, ease: 'back.out(2)' }); }; });
    T.oninput = () => { act(); ok(); };
    go2.onclick = () => {
      const starter = plain('hub.ev.starter');
      cards[id] = { n, pic, A: id === 'candle' ? c.A : null, B: id === 'candle' ? c.B : null, line: `${starter}${T.value.trim()}`, bet: bet || '' };
      c.ev[id] = true; if (id === 'candle') delete c.pic; save(); K.log?.('hub_evidence', { thing: id, len: T.value.trim().length });
      const card = e.querySelector('.h-evc');
      const fin = () => { e.hidden = true; e.innerHTML = ''; quizOn = false; toast(plain('hub.ev.saved'), 2200, 'good'); then(); };
      if (RM) fin(); else gsap.to(card, { x: -innerWidth * .35, y: -innerHeight * .4, scale: .12, rotate: -8, autoAlpha: .2, duration: .7, ease: 'power2.in', onComplete: fin });
    };
    setTimeout(() => T.focus({ preventScroll: true }), 50);
  }

  // ---------------------------------------------------------------- the frame: the world answers
  function loop() {
    const first = !clock, dt = Math.min(.1, clock ? (performance.now() / 1000 - clock) : 0); clock = performance.now() / 1000;
    if (!open) return; const c = C();
    R.tick(dt, clock);
    // the torch: from her hand, toward where the pointer meets the room
    if (torchOn) {
      const right = V(1, 0, 0).applyQuaternion(cam.quaternion), down = V(0, -1, 0).applyQuaternion(cam.quaternion);
      R.torch.position.copy(cam.position).addScaledVector(right, .22).addScaledVector(down, .25);
      rc.setFromCamera(ndc, cam); const hit = pick(); R.torch.target.position.copy(hit ? hit.point : rc.ray.origin.clone().addScaledVector(rc.ray.direction, 4)); R.torch.target.updateMatrixWorld();
      R.torch.intensity = 9 * (1 + Math.sin(clock * 31) * .015);
    } else R.torch.intensity = 0;
    // the cat's eyes: they send back only the light that reaches them (in the beam, in clear view of her hand)
    let lit = false;
    if (torchOn && R.eyes) { const eye = R.eyeWorld()[0].lerp(R.eyeWorld()[1], .5); if (R.inBeam(eye) > 0) { const d = eye.clone().sub(R.torch.position), L = d.length(); rc.set(R.torch.position, d.normalize()); const blk = rc.intersectObjects(R.scene.children, true).find(x => x.object.isMesh && !x.object.userData.noPick && x.object !== R.cat); lit = !blk || blk.distance > L - .05; rc.setFromCamera(ndc, cam); } }
    onEyes = lit;
    if (R.eyes) for (const e of R.eyes) e.material.opacity += ((lit ? 1 : 0) - e.material.opacity) * Math.min(1, dt * 14);
    if (step === 'torch') {
      if (lit) { eyesT += dt; offT = 0; if (eyesT > 1.0 && !c.eyesSeen) { c.eyesSeen = true; save(); sfx('found'); say('hub.cafe.cat.seen', 'pleased'); K.bus?.emit('EVT_REFLECTOR_LIT', { cause: 'player', subject: 'OBJ_TORCH', target: 'OBJ_CAFE_CAT_EYES' }); setTimeout(() => { if (open && onEyes) catPic = snap(); }, 300); } }
      else { eyesT = 0; if (c.eyesSeen) { offT += dt; if (offT > .6) catDeed(); } }
    }
    // all the bulbs dark with the meter by the candle: the reading after (the light has to settle first)
    if (step === 'unplug' && !drag && litN() === 0 && c.A != null && byCandle()) { readBT += dt; if (readBT > .8) candleDeed(); } else readBT = 0;
    // the meter's number, live, over it (and over the meter she is dragging) and on the bar
    const rd = $('#hRead'), at = drag && ghostAt ? ghostAt : meterAt;
    if (at && meterSpr?.visible) { const n = R.luxAt(at), p = stageXY(at.clone().add(V(0, .24, 0))); rd.hidden = p.behind; rd.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; const ln = liveLux(n), tx = `${ln} ${plain('hub.lux')}`; if (rd.textContent !== tx) rd.textContent = tx; const nw = $('#hNow'); if (nw && nw.textContent !== String(ln)) nw.textContent = ln; } else rd.hidden = true;
    // the third hint: a ring on the thing
    watch(); const ring = $('#hRing'), rp = demo && ACTION.includes(step) ? ringPt : null;
    if (rp) { const p = stageXY(rp); ring.hidden = p.behind; ring.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`; } else ring.hidden = true;
    // quiet for a while: the owner may offer help (never a hint by itself: filter FIL_IDLE_ONLY_OFFERS); once per quiet stretch
    if (ACTION.includes(step) && !quizOn && !drag && !offered && now() - lastAct > idleAfter(K)) { K.bus?.emit('EVT_IDLE', { cause: 'world', step, idle: Math.round(now() - lastAct) }); speak('wait'); offered = true; }
    size(); renderer.render(R.scene, cam);
    if (first) act();                                      // the first frame can stall (shaders compile): the idle clock starts after it
  }
  function candleDeed() {
    const c = C(); if (c.deed && c.B != null) return;
    c.B = +R.luxAt(meterAt).toFixed(1); c.deed = true; c.pic = snap(); save();
    K.log?.('hub_measure', { thing: 'candle', when: 'after', lux: c.B }); K.log?.('hub_candle', { bet: c.bet, pred: c.pred, A: c.A, B: c.B, help: c.help.candle }); K.tried?.('returns');
    // round 3: the result against her bet and her guess, read from the two readings (the journal and the teacher log listen)
    K.bus?.emit('EVT_DEED', { cause: 'player', thing: 'candle', idea: 'returns', said: c.bet || null, saw: c.B > .5 ? 'keep' : 'out', help: c.help.candle });
    K.bus?.emit('EVT_DEED', { cause: 'player', thing: 'candleNumber', idea: 'returns', said: c.pred || null, saw: c.B < .5 ? 'zero' : c.B >= c.A * .97 ? 'same' : 'some', help: c.help.candle });
    K.evid?.('src'); if (!K.S.ideas.returns) K.gain?.('returns', 'saw'); if (K.S.ideas.returns) K.S.ideas.returns.room = 'cafe';   // the deed: a source goes on making light with every other light off (the half "makes light")
    baFly(1, c.B, stageXY(meterAt.clone().add(V(0, .24, 0))));
    go('why');
  }
  function catDeed() {
    const c = C(); if (c.cat) return; c.cat = true; save(); K.tried?.('returns');
    K.log?.('hub_cat', { bet: c.catBet, help: c.help.cat });
    K.bus?.emit('EVT_DEED', { cause: 'player', thing: 'cat', idea: 'returns', said: c.catBet || null, saw: c.eyesSeen ? 'lit' : 'glow', help: c.help.cat });
    K.evid?.('dark'); if (K.S.ideas.returns) K.S.ideas.returns.room = 'cafe';                                      // the deed: the eyes give nothing without light reaching them (the half "only sends back")
    torchOn = R.s.torch = false; cursor(); go('catWhy');
  }
  function size() {
    const cv = renderer.domElement, w = cv.clientWidth, hh = cv.clientHeight; if (!w || !hh) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.25); if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { renderer.setPixelRatio(dpr); renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); }
  }

  // the journal and the suggestions read S.rooms.cafe (the old room's record): keep it in step with the hub café
  function roomMark() { const r = ((K.S.rooms ||= {}).cafe ||= {}); r.met = true; if (C().done) r.done = true; }
  function enter() {
    if (open) return; const c = C(); nearEl.hidden = true; doorShown = false; sfx('click');
    if (K.tools.held) K.tools.put(null);
    walker.cancelWay(); open = true; c.visits = (c.visits || 0) + 1; roomMark(); save();
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ canvas: $('#hCanvas'), antialias: true }); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      cam = new THREE.PerspectiveCamera(VIEWS.room.fov, 16 / 9, .03, 40);
      const cv = $('#hCanvas');
      cv.addEventListener('pointermove', e => { if (drag) return; setNdc(e); pointerIn = true; if (torchOn || meterHeld) act();
        if (!meterHeld && !torchOn) { const hit = pick(), near = meterAt && meterSpr?.visible && (() => { const p = toScreen(meterAt.clone().add(V(0, .08, 0))); return Math.hypot(p.x - e.clientX, p.y - e.clientY) < 34; })();
          cv.style.cursor = near && handsOn() ? 'grab' : hit && handsOn() && (onGen(hit) || onBulb(hit) >= 0) ? 'pointer' : 'default'; } });
      // she can pick the meter up again where it stands and drag it on
      cv.addEventListener('pointerdown', e => { if (e.button || quizOn || !meterAt || !handsOn() || meterHeld || torchOn) return; const p = toScreen(meterAt.clone().add(V(0, .08, 0)));
        if (Math.hypot(p.x - e.clientX, p.y - e.clientY) < 34) { e.preventDefault(); act(); drag = { x: e.clientX, y: e.clientY, moved: false, btn: false }; } });
      cv.addEventListener('pointerleave', () => { pointerIn = false; });
      cv.addEventListener('click', click);
    }
    if (!R) { R = buildCafe(); const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; R.scene.environment = env; R.scene.environmentIntensity = .12; }
    if (c.plugged) R.extraCandles();
    meterHeld = false; drag = null; ghostAt = null; torchOn = R.s.torch = false; meterAt = null; if (meterSpr) meterSpr.visible = false; onEyes = false; eyesT = offT = 0;
    el.hidden = false; document.body.classList.add('d-room-open', 'h-room-open'); $('#hIdea').hidden = true; $('#hLeave').classList.remove('primary'); $('#hEv').hidden = true;
    W.renderer.setAnimationLoop(null);                     // the valley stops while she is inside (as in the other rooms)
    goView('room', true); clock = 0; act();
    gsap.killTweensOf(el); gsap.set(el, { opacity: 0 });
    Promise.race([R.ready, new Promise(r => setTimeout(r, 2500))]).then(() => {
      if (!open) return; resume(); renderer.setAnimationLoop(loop);
      if (RM) gsap.set(el, { clearProps: 'opacity' }); else gsap.to(el, { opacity: 1, duration: .35, clearProps: 'opacity' });
    });
    $('#hLeave').focus({ preventScroll: true });
  }
  function leave() {
    if (!open) return; sfx('click'); open = false; renderer.setAnimationLoop(null); camTw?.kill(); quizOn = false; drag = null;
    save(); gsap.killTweensOf(el); gsap.set(el, { clearProps: 'opacity' }); el.hidden = true; $('#hEv').hidden = true; document.body.classList.remove('d-room-open', 'h-room-open');
    W.renderer.setAnimationLoop(() => W.frame()); K.hub();
  }

  // ---------------------------------------------------------------- free transfer: the road sign answers her torch like the cat's eyes
  K.tools.onRest?.((id, kind) => {
    const c = C(); if (kind !== 'torch' || !(id === 'town:sign' || id === 'town:eyes') || W.lampOn || !c.cat || c.sign) return;
    c.sign = true; save(); K.log?.('hub_transfer', { thing: id }); K.bus?.emit('EVT_TRANSFER', { cause: 'player', subject: 'OBJ_TORCH', target: id === 'town:sign' ? 'OBJ_SIGN' : 'OBJ_CATS_EYE' });
    sayLine(h('hub.sign.like'), 8000);
  });

  return {
    enter, leave, get open() { return open; }, get step() { return step; }, state: () => JSON.parse(JSON.stringify(C())),
    // for the checks: what the room's rule and the scene say now, and where things are on the screen
    read() { const c = C(); const dl = K.dlg?.history.at(-1); return { dlg: dl ? { who: dl.who, ev: dl.ev, act: dl.act, line: dl.line?.id || null } : null, changes, offered, demo, tookTime, pulses, offer: [...$('#hTalkB').querySelectorAll('[id^=t-offer-]')].map(b => b.dataset.v), step, view, gen: R?.s.gen, bulbs: R ? [...R.s.bulbs] : null, lit: R ? R.litN() : null, torch: torchOn, meterHeld, dragging: !!drag, meterAt: meterAt?.toArray(), lux: meterAt ? R.luxAt(meterAt) : null, byCandle: !!byCandle(), onEyes, eyes: R?.eyes?.map(e => +e.material.opacity.toFixed(2)), hint, quiz: quizOn, A: c.A, B: c.B, pred: c.pred, say: $('#hSay').dataset.key, opts: [...$('#hTalkB').querySelectorAll('button')].map(b => b.textContent), ring: !$('#hRing').hidden, catShown: !!R?.cat?.visible, ev: !$('#hEv').hidden, ba: !$('#hBA').hidden && [...$('#hBA').querySelectorAll('b')].map(b => b.textContent) }; },
    points() { if (!R) return null; return { candle: toScreen(R.candleAt), table: toScreen(V(.28, R.tableTop + .003, -.58)), far: toScreen(V(1.0, .005, -.2)), gen: toScreen(R.genAt), bulbs: R.bulbAt.map(b => toScreen(b.clone().add(V(0, .02, 0)))), cat: R.cat ? toScreen(R.eyeWorld()[0]) : null, nookWall: toScreen(V(-5.6, 1, -1.9)) }; },
    ready: () => R?.ready,
    dev(o) { Object.assign(C(), o); save(); },
  };
}
