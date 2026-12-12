// Small synthesized sound kit (no files): mountain wind and short UI cues. Starts only after the first tap; the bar's button mutes it.
let ac = null, master = null, wind = null, muted = false;
try { muted = localStorage.getItem('rj-mute') === '1'; } catch {}
export function audioStart() {
  if (ac) { ac.resume?.(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ac.createGain(); master.gain.value = muted ? 0 : .8; master.connect(ac.destination);
  const len = ac.sampleRate * 4, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520;
  const g = ac.createGain(); g.gain.value = .07; wind = g;
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .09; lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  src.connect(f); f.connect(g); g.connect(master); src.start();
}
export function setMuted(m) { muted = m; try { localStorage.setItem('rj-mute', m ? '1' : '0'); } catch {} if (master) master.gain.value = m ? 0 : .8; }
export const isMuted = () => muted;
function tone(freq, t0, dur, type = 'sine', vol = .15) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .01); g.gain.exponentialRampToValueAtTime(.0005, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .05);
}
export function sfx(kind) {
  if (!ac || muted) return; const t = ac.currentTime;
  if (kind === 'click') tone(660, t, .08, 'triangle', .06);
  else if (kind === 'lock') { tone(520, t, .1, 'triangle', .08); tone(780, t + .06, .12, 'triangle', .08); }
  else if (kind === 'found') { tone(880, t, .25, 'sine', .1); tone(1320, t + .07, .3, 'sine', .07); }
  else if (kind === 'good') [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * .08, .5, 'sine', .09));
  else if (kind === 'bad') { tone(240, t, .18, 'square', .04); tone(200, t + .12, .22, 'square', .04); }
  else if (kind === 'aha') [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, t + i * .07, .9, 'sine', .07));
  else if (kind === 'stamp') { tone(140, t, .2, 'square', .08); tone(90, t + .02, .25, 'sine', .15); }
  else if (kind === 'switch') { tone(1800, t, .03, 'square', .05); tone(120, t + .02, .08, 'square', .06); }
  else if (kind === 'tick') tone(1200, t, .03, 'triangle', .03);
}
