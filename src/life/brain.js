// The living square (2026-12-01): the minds, pure (no THREE, no DOM; node tests them in test/life.test.mjs).
// People decide by utility: four needs (src/data/life.json FAC_), each served by one action; a score is
// need x trait/50 x context (+ a small "keep doing it" bonus); one action is drawn by softmax with the randomness knob, from the
// day's seeded random stream. The cat is a state machine of four states. The day's plan (who comes out when, when the big light
// comes on and where it is aimed, when Ingrid visits) is drawn once from the seed: the same seed gives the same morning.

// a small seeded random stream (mulberry32)
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * next());
  next.pick = arr => arr[Math.floor(next() * arr.length)];
  return next;
}

// the day's plan from the seed. ledge = [from, to]: the minutes the big mirrors' ledge is in the sun (the light rule's answer)
export function planDay(L, seed, ledge) {
  const R = rng(seed * 7919 + 17), C = L.clock, P = { seed, people: {}, light: null, ingrid: null, cat: null };
  for (const r of L.routines) {
    const out = r.out.map(([a, b]) => { const j = r.jitter || 0; let f = Math.round(a + R.range(-j, j)), t = Math.round(b + R.range(-j, j)); f = Math.max(C.from, f); t = Math.min(C.to, t); if (b >= C.to) t = C.to; return [f, b >= C.to ? C.to + 1 : Math.max(f + 10, t)]; });   // out until the end: still on the square at 13:00
    const needs = {}; for (const f of L.factors) needs[f.id] = +R.range(f.start[0], f.start[1]).toFixed(3);
    P.people[r.id] = { out, needs, slot: R.range(0, Math.PI * 2) };
  }
  const Lt = L.light, on = ledge[0] + R.int(Lt.onAfterLedgeLit[0], Lt.onAfterLedgeLit[1]);
  const order = Lt.mirrors.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = R.int(0, i); [order[i], order[j]] = [order[j], order[i]]; }
  const mirrorOn = {}; let t = on; order.forEach((i, k) => { if (k) t += R.int(Lt.stagger[0], Lt.stagger[1]); mirrorOn[i] = t; });
  const aims = [R.int(0, Lt.aims.length - 1)], moves = R.int(Lt.moves[0], Lt.moves[1]), span = Math.max(10, Math.min(ledge[1], C.to) - on), times = [on];
  for (let k = 1; k <= moves; k++) { let a = R.int(0, Lt.aims.length - 1); if (a === aims[k - 1]) a = (a + 1) % Lt.aims.length; aims.push(a); times.push(Math.round(on + span * k / (moves + 1) + R.range(-6, 6))); }
  P.light = { on, mirrorOn, aims, times };
  const I = L.ingrid; P.ingrid = { from: R.int(I.from[0], I.from[1]), stay: R.int(I.stay[0], I.stay[1]), phase: R.range(0, Math.PI * 2) };
  P.cat = { curlFor: R.range(L.cat.curl[0], L.cat.curl[1]) };
  P.decide = R.range(C.decideEvery[0], C.decideEvery[1]);
  return P;
}
// the big light's aim at minute t (an index into L.light.aims), or -1 before it comes on
export function aimAt(plan, t) { const L = plan.light; if (t < L.on) return -1; let k = 0; for (let i = 0; i < L.times.length; i++) if (t >= L.times[i]) k = i; return L.aims[k]; }
export const isOut = (plan, rutId, t) => plan.people[rutId].out.some(([a, b]) => t >= a && t < b);
export const taskNow = (r, t) => r.tasks.find(k => t >= k.from && t < k.to) || null;

// the four scores. ctx: { warm, task, company, curious } in 0..1 (what the square offers this person now), current = the action now
export function scores(L, needs, traits, ctx, current) {
  const C = L.clock, out = {};
  for (const f of L.factors) { if (!(ctx[f.act] > 0)) { out[f.act] = -Infinity; continue; }   // nothing on offer now (no work, nobody around, no news): never drawn
    const s = (needs[f.id] || 0) * (traits[f.id] ?? 50) / 50 * ctx[f.act]; out[f.act] = s + (f.act === current ? C.stick : 0); }
  return out;
}
// softmax with the randomness knob (a temperature): low = always the best, high = often another
export function choose(sc, tau, R) {
  const k = Object.keys(sc), m = Math.max(...k.map(a => sc[a])), w = k.map(a => Math.exp((sc[a] - m) / Math.max(.01, tau))), sum = w.reduce((a, b) => a + b, 0);
  let x = R() * sum; for (let i = 0; i < k.length; i++) { x -= w[i]; if (x <= 0) return k[i]; } return k[k.length - 1];
}
export const percents = sc => { const k = Object.keys(sc), w = k.map(a => (sc[a] > 0 ? sc[a] : 0)), s = w.reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(k.map((a, i) => [a, Math.round(w[i] / s * 100)])); };

// the needs move by the minute: cold in the shade, warmer in the light or inside; work waits; company and news fade
export function updateNeeds(L, needs, env, dt) {
  const clamp = v => Math.max(0, Math.min(1, v));
  for (const f of L.factors) {
    let v = needs[f.id];
    if (f.act === 'warm') v += (env.inside ? f.inside : env.lit ? f.inLight : f.riseShade) * dt;
    else if (f.act === 'task') v += (env.taskOpen ? (env.atTask ? f.doingRate : f.rise) : -0.004) * dt;
    else if (f.act === 'company') v += (env.withSomeone ? f.near : f.rise) * dt;
    else if (f.act === 'curious') v += (env.watching ? f.watching : f.decay) * dt;
    needs[f.id] = +clamp(v).toFixed(4);
  }
}

// the cat: curl -> prowl -> curl ... ; bask while a big light lies on the square; chase while the small mirror's spot is near
// env: { spot: {x,z} | null, spotDist, chaseFrom, hold, patch: {x,z,r} | null, t }; st.lastSpot = the last minute it saw the spot. Returns the next state (the same one = stay)
export function catNext(st, env) {
  if (env.spot && env.spotDist < env.chaseFrom) return 'chase';
  if (st.state === 'chase' && env.t - (st.lastSpot ?? -99) < env.hold) return 'chase';   // the spot slipped under someone for a moment: it waits, crouched
  if (env.patch) return 'bask';
  if (st.state === 'chase' || st.state === 'bask') return 'prowl';
  if (env.t >= st.until) return st.state === 'curl' ? 'prowl' : 'curl';
  return st.state;
}
