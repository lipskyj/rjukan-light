// Art-director panel (3D build loop, 2026-10-29): sliders for light, snow and relief on the NEW Rjukan world, plus the game's own views and moments.
// The sun's direction is NOT a slider: it is the lesson (the real sun over Rjukan for a date and hour), so the panel offers the game's moments instead.
// Every change is saved to the page's db (doc "ad/<viewer id>") so Claude can read the values back; works without db too (then nothing is sent).
import * as THREE from 'three';
import { H } from './world.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), LIM = { yaw: [-1.3, 1.3], pitch: [-.15, .7] };
const VIEWS = {
  valley: ['Valley (part 2)', 'העמק', (w, c) => c.orbit(V(0, 22, 22), 215, Math.PI / 2 - .32, .2, { dur: 1.2, fov: 48, lim: LIM })],
  square: ['Square (part 1)', 'הכיכר', (w, c) => c.look(0, 1.2, Math.PI, .12, { dur: 1.2, fov: 60 })],
  mirrors: ['Mirrors (part 3)', 'המראות', (w, c) => c.orbit(V(0, 16, -34), 92, .5, .3, { dur: 1.2, fov: 50, lim: LIM })],
  helio: ['Heliostat', 'מראה מקרוב', (w, c) => c.orbit(V(0, H(0, -77.6) + 1, -77.6), 4.6, .61, .2, { dur: 1.2, fov: 50, lim: LIM })],
  vemork: ['Vemork', 'תחנת הכוח', (w, c) => c.orbit(V(-134, 1.6, -13), 21.6, .65, .14, { dur: 1.2, fov: 50, lim: LIM })],
};
// the game's moments: [day of year, hour, mirrors on]
const MOMENTS = { noon: ['1 Dec, noon', '1 בדצמבר, צהריים', 335, 12.5, true], dusk: ['1 Dec, 14:00', '1 בדצמבר, 14:00', 335, 14, false], march: ['15 Mar, noon', '15 במרץ, צהריים', 74, 12, false] };
const S = [
  ['sun', 'Sunlight', 'אור שמש', .3, 2, .05, '×'], ['fill', 'Sky light (shadows)', 'אור שמיים', .3, 2, .05, '×'],
  ['exp', 'Brightness', 'בהירות', .6, 1.6, .02, '×'], ['fog', 'Haze in the valley', 'אובך בעמק', 0, 2.5, .05, '×'],
  ['snow', 'Snow colour (cool ↔ warm)', 'צבע השלג', -1, 1, .05, ''], ['bump', 'Relief (rock, snow)', 'תבליט', 0, 2.5, .05, '×'],
  ['env', 'Mirror and steel reflections', 'השתקפויות', 0, 2, .05, ''], ['ao', 'Corner shadows (slower)', 'צל בפינות (איטי)', 0, 1.5, .05, ''],
  /* painted look only (2026-12-01): which brightness counts as paper white, the ink outlines, the halftone dots */
  ['key', 'Painted: paper white from', 'מצויר: סף הלבן', .6, 1.6, .02, '×'], ['ink', 'Painted: ink outlines', 'מצויר: קווי דיו', 0, 2, .05, '×'], ['tone', 'Painted: halftone dots', 'מצויר: נקודות דפוס', 0, 1.5, .05, '×'],
];
const LOOKS = { 0: ['Photoreal (current)', 'פוטוריאלי (הנוכחי)'], 1: ['Pulp comic', 'קומיקס'], 2: ['Ink over real', 'דיו על אמיתי'], 3: ['Painted realism', 'ריאליזם מצויר'], 4: ['Stepped colour', 'צבע מדורג'] };
export function adPanel(world, cam) {
  const base = { ...world.ad }; let view = 'valley', moment = 'noon', db = null, uid = null, timer = 0;
  const css = document.createElement('style'); css.textContent = `
  #ad{position:fixed;right:12px;top:12px;width:310px;max-height:calc(100vh - 24px);overflow:auto;background:rgba(14,26,44,.9);color:#fff;font:14px/1.35 system-ui,sans-serif;border-radius:14px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.35)}
  #ad h2{font-size:15px;margin:0 0 6px;display:flex;justify-content:space-between;align-items:center}#ad .tg{background:none;border:0;color:#9fdcff;font-size:14px;padding:8px;cursor:pointer}
  #ad h3{font-size:12px;margin:10px 0 2px;color:#9fdcff;font-weight:600;text-transform:uppercase;letter-spacing:.04em}
  #ad label{display:block;margin:9px 0 2px;font-size:13px;color:#cfe3f5}#ad label b{float:right;color:#fff;font-variant-numeric:tabular-nums}
  #ad input[type=range]{width:100%;height:30px;accent-color:#00aeef}
  #ad .chips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px}#ad .chips button,#ad .act button{border:1px solid #2f5a85;background:#17365e;color:#fff;border-radius:999px;padding:8px 12px;font-size:13px;min-height:38px;cursor:pointer}
  #ad .chips button.on{background:#00aeef;border-color:#00aeef;color:#0b1a2c;font-weight:600}
  #ad .act{display:flex;gap:8px;margin-top:12px}#ad .act button{flex:1}#ad .st{margin-top:8px;font-size:13px;color:#b0bc22;min-height:18px}
  #ad.min .body{display:none}
  @media (max-width:640px){#ad{left:8px;right:8px;top:auto;bottom:8px;width:auto;max-height:52vh}}`;
  document.head.append(css);
  const el = document.createElement('div'); el.id = 'ad';
  el.innerHTML = `<h2><span>Art director · במאי אמנותי</span><button class="tg" aria-expanded="true">Hide</button></h2><div class="body">
    <h3>View · מבט</h3><div class="chips" id="adViews">${Object.entries(VIEWS).map(([k, [t]]) => `<button data-v="${k}">${t}</button>`).join('')}</div>
    <h3>Look · מראה</h3><div class="chips" id="adLook">${Object.entries(LOOKS).map(([k, [t]]) => `<button data-l="${k}">${t}</button>`).join('')}</div>
    <h3>Moment · רגע במשחק</h3><div class="chips" id="adMom">${Object.entries(MOMENTS).map(([k, [t]]) => `<button data-m="${k}">${t}</button>`).join('')}</div>
    ${S.map(([k, en, he, mn, mx, st]) => `<label for="ad-${k}">${en} · ${he} <b id="adv-${k}"></b></label><input id="ad-${k}" type="range" min="${mn}" max="${mx}" step="${st}" value="${world.ad[k]}">`).join('')}
    <div class="act"><button id="ad-reset">Reset</button><button id="ad-save">Send to Claude</button></div><div class="st" id="ad-st" role="status"></div></div>`;
  document.body.append(el);
  const $ = s => el.querySelector(s), show = () => S.forEach(([k, , , , , , u]) => { $('#adv-' + k).textContent = (+world.ad[k]).toFixed(2) + u; $('#ad-' + k).value = world.ad[k]; });
  const goLook = k => { world.setAD({ look: +k }); el.querySelectorAll('#adLook button').forEach(b => b.classList.toggle('on', b.dataset.l === String(k))); };
  const goView = k => { view = k; el.querySelectorAll('#adViews button').forEach(b => b.classList.toggle('on', b.dataset.v === k)); VIEWS[k][2](world, cam); };
  const goMoment = k => {
    moment = k; el.querySelectorAll('#adMom button').forEach(b => b.classList.toggle('on', b.dataset.m === k)); const [, , day, hour, on] = MOMENTS[k];
    world.showMirrors(true); world.setSun(day, hour); world.mirrors.forEach((M, i) => { M.on = on; if (on) world.aimAt(M, V((i - 1) * .5, 0, (i - 1) * .3)); world.updateMirror(M); });
  };
  const save = async () => {
    if (!db) { $('#ad-st').textContent = 'Saved on this screen only (open from claude.ai to send)'; return; }
    try { await db.doc('ad/' + (uid || 'anon')).set({ values: { ...world.ad }, view, moment, savedAt: new Date().toISOString() }); $('#ad-st').textContent = '✓ נשלח ל-Claude'; }
    catch (e) { $('#ad-st').textContent = 'Not sent: ' + (e?.code || e?.message || e); }
  };
  const later = () => { clearTimeout(timer); $('#ad-st').textContent = '…'; timer = setTimeout(save, 900); };
  S.forEach(([k]) => $('#ad-' + k).addEventListener('input', e => { world.setAD({ [k]: +e.target.value }); show(); later(); }));
  el.querySelectorAll('#adViews button').forEach(b => b.onclick = () => { goView(b.dataset.v); later(); });
  el.querySelectorAll('#adMom button').forEach(b => b.onclick = () => { goMoment(b.dataset.m); later(); });
  el.querySelectorAll('#adLook button').forEach(b => b.onclick = () => { goLook(b.dataset.l); later(); });
  $('#ad-reset').onclick = () => { world.setAD({ ...base }); show(); later(); };
  $('#ad-save').onclick = save;
  $('.tg').onclick = () => { const m = el.classList.toggle('min'); $('.tg').textContent = m ? 'Show' : 'Hide'; $('.tg').setAttribute('aria-expanded', String(!m)); };
  world.alive(4); show(); goMoment('noon'); goView('valley'); goLook(world.ad.look || 0);
  // db and user arrive later (claude.ai only); load this viewer's last settings when they do
  (async () => {
    try {
      if (!window.claude?.use) return;
      const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!d) return; db = d; uid = u ? await u.id() : null;
      const snap = await db.doc('ad/' + (uid || 'anon')).get(); const v = snap.exists && snap.data();
      if (v?.values) { world.setAD(v.values); show(); goLook(world.ad.look || 0); if (v.moment && MOMENTS[v.moment]) goMoment(v.moment); if (v.view && VIEWS[v.view]) goView(v.view); $('#ad-st').textContent = 'Your last settings are loaded'; }
    } catch (e) { /* no db here: the panel still works on this screen */ }
  })();
}
