// The living square (2026-12-01) is a watch-only preview behind ?open=1&square=1 (src/life/square.js). With the flag on, nothing
// the square does may touch a child's game: the open valley's saves and the mute choice are not written while it runs.
export function squareMode() {
  let on = false; try { on = new URLSearchParams(location.search).get('square') === '1'; } catch {}
  if (on && typeof Storage !== 'undefined') {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (/^(rjukan-open|rj-mute)/.test(String(k))) return; return set.call(this, k, v); };
  }
  return on;
}
