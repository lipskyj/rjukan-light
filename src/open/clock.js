// The clock: month (the 1st and the middle of each month, as in part 2) and hour (8 to 16). Every move puts the real sun
// of that day and hour over the valley (W.setSun) and is counted in S.clockMoves (the learner profile reads it in a later slice).
import * as THREE from 'three';
import { H } from '../world.js';
import { sunlit } from './light-core.js';   // step 1: the one light rule
import { U } from '../content.js';
import { sfx } from '../audio.js';
import { S, save } from './state.js';

const FIRST = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
export const STOPS = FIRST.flatMap((d, m) => [{ day: d + 1, m, mid: false }, { day: d + 15, m, mid: true }]);
export const stopOf = day => STOPS.reduce((b, s, i) => Math.abs(s.day - day) < Math.abs(STOPS[b].day - day) ? i : b, 0);
export const stopName = i => { const s = STOPS[i], n = U('open.months')[s.m]; return s.mid ? U('open.midMonth', { month: n }) : n; };
export const hourText = h => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`;
const SQ = new THREE.Vector3(0, H(0, 0) + .05, 0);

export function makeClock(el, { W, here }) {
  el.innerHTML = `<div class="o-row"><label for="oMon">${U('open.month')} <b id="oMonV"></b></label><input id="oMon" type="range" min="0" max="${STOPS.length - 1}" step="1" aria-describedby="oMonV"></div>
    <div class="o-row"><label for="oHr">${U('open.hour')} <b id="oHrV" class="num"></b></label><input id="oHr" type="range" min="8" max="16" step="0.5" aria-describedby="oHrV"></div>
    <div class="o-chips" aria-live="polite"><span class="chip" id="oSq"></span><span class="chip" id="oHere"></span></div>`;
  const mon = el.querySelector('#oMon'), hr = el.querySelector('#oHr'), q = s => el.querySelector(s);
  const p = new THREE.Vector3();
  let sqKey = '', sq = false;
  function chips() {
    const up = W.sunV.y > 0, key = W.day + '/' + W.hour; if (key !== sqKey) { sqKey = key; sq = up && sunlit(SQ, W.sunV, .5); }   // the square changes only with the clock
    const [x, z] = here(), me = up && sunlit(p.set(x, H(x, z) + .12, z), W.sunV, 1);
    const a = q('#oSq'), b = q('#oHere'), ta = up ? (sq ? U('p2.sqSun') : U('p2.sqShade')) : U('open.noSun'), tb = me ? U('open.here.sun') : U('open.here.shade');
    if (a.textContent !== ta) { a.textContent = ta; a.className = 'chip ' + (sq ? 'sun' : 'shade'); }
    if (b.hidden !== !up) b.hidden = !up; if (b.textContent !== tb) { b.textContent = tb; b.className = 'chip ' + (me ? 'sun' : 'shade'); }
    return { up, sq, me };
  }
  function apply(count) {
    const i = +mon.value; S.day = STOPS[i].day; S.hour = +hr.value; if (count) { S.clockMoves++; sfx('tick'); }
    W.setSun(S.day, S.hour); if (W.moon) W.moon.visible = W.sunV.y <= .02;                      // the evening moon of part 1 must not hang in a noon sky and pass for the sun
    q('#oMonV').textContent = stopName(i); q('#oHrV').textContent = hourText(S.hour); chips(); save();
  }
  mon.value = stopOf(S.day); hr.value = S.hour; apply(false);
  mon.oninput = hr.oninput = () => apply(true);
  // after a drag with the mouse or a finger the slider lets go of the keyboard, so the arrow keys walk again
  for (const s of [mon, hr]) s.addEventListener('pointerup', () => s.blur());
  return { chips, name: stopName, set(day, hour) { mon.value = stopOf(day); hr.value = hour; apply(true); } };
}
