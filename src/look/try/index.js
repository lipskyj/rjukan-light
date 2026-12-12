// TRY-OUTS ONLY (2026-12-08, "build all those in parallel - just to try"): code-made shader ideas, each in its own file here,
// loaded only when the address names it: ?try=sky,snow,beam,opener,fog2 (any subset). Without ?try the game is unchanged.
// Each module: export function install(world, THREE, q) { ... }  q = URLSearchParams for its own tuning params.
// Per-frame work: push a function (dt, t) => {} into world.tryHooks (called before each frame), or use onBeforeRender.
import * as THREE from 'three';

const q = new URLSearchParams(location.search);
const want = (q.get('try') || '').split(',').map(s => s.trim()).filter(Boolean);
const MODS = import.meta.glob('./*.js');   // every try-out file in this folder (index.js itself is skipped below)

export function tryInstall(world) {
  if (!want.length || !world) return;
  if (!world.tryHooks) {
    world.tryHooks = []; const f = world.frame.bind(world), t0 = performance.now(); let last = t0;
    world.frame = () => { const n = performance.now(), dt = Math.min(.05, (n - last) / 1000), t = (n - t0) / 1000; last = n; for (const h of world.tryHooks) { try { h(dt, t); } catch (e) { console.error('try hook', e); } } f(); };
  }
  globalThis.TRY = { world, loaded: [] };
  for (const name of want) {
    const key = `./${name}.js`;
    if (!MODS[key] || name === 'index') { console.warn('try: no module', name); continue; }
    MODS[key]().then(m => { m.install(world, THREE, q); globalThis.TRY.loaded.push(name); }).catch(e => console.error('try ' + name, e));
  }
}
