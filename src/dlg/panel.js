// Round 3: the hidden dialogue debug panel (?dlg=1 or Ctrl+Alt+D). For Jonatan, Nitzan and the team, never the children:
//  - the last decision: who, what happened, the facts the engine read
//  - every act with its points (which factor rows added them) and which filter removed it
//  - the chosen line, its words and its why; the last decisions
//  - "what if": change a fact and see which act and line would change, in gold (Dialogue rules v3 point 8)
//  - the predictions per idea (guess against result) and the tabs' start-up errors
const css = `
#dlgP{position:fixed;top:8px;left:8px;z-index:99999;width:440px;max-height:60vh;overflow:auto;background:#0f1c2e;color:#e8eef6;
 font:12px/1.4 ui-monospace,Consolas,monospace;border:1px solid #00aeef;border-radius:8px;box-shadow:0 8px 30px #0008;direction:ltr;text-align:left}
#dlgP h3{margin:0;padding:6px 10px;background:#17365e;font:600 13px system-ui;display:flex;gap:8px;align-items:center;cursor:move}
#dlgP h3 button{margin-left:auto;background:none;border:0;color:#fff;font-size:16px;cursor:pointer}
#dlgP section{padding:6px 10px;border-top:1px solid #234}
#dlgP b{color:#b0bc22} #dlgP .why{color:#9fd8f0} #dlgP .he{direction:rtl;text-align:right;font:14px system-ui;color:#fff}
#dlgP table{border-collapse:collapse;width:100%} #dlgP td{padding:1px 4px;vertical-align:top} #dlgP tr.win td{background:#24425f}
#dlgP tr.off td{color:#7a8899;text-decoration:line-through} #dlgP .gold{background:#6b5a12!important;color:#ffe27a!important}
#dlgP .facts{display:flex;flex-wrap:wrap;gap:3px} #dlgP .f{background:#1b2d44;border-radius:4px;padding:0 5px;cursor:pointer}
#dlgP .f.chg{outline:1px solid #ffe27a} #dlgP .err{color:#ff8a80} #dlgP select{font:inherit;background:#1b2d44;color:#fff;border:1px solid #345}
#dlgP.min section{display:none}`;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const val = v => v === true ? 'yes' : v === false ? 'no' : v == null ? 'none' : v;

export function openPanel(api) {
  if (document.getElementById('dlgP')) return;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const el = document.createElement('div'); el.id = 'dlgP'; document.body.append(el);
  let pick = null, edits = {};                      // pick: which past decision is shown; edits: the what-if facts
  const text = keys => String(keys || '').split('|').filter(Boolean).map(k => api.text(k)).join(' ');
  function render() {
    const H = api.history, d = pick != null ? H[pick] : H[H.length - 1];
    let html = `<h3>Dialogue engine <small>${H.length} decisions</small><button data-x="min" title="fold">–</button><button data-x="close" title="close">×</button></h3>`;
    if (api.errors.length) html += `<section class="err"><b>Tab errors</b><br>${api.errors.map(esc).join('<br>')}</section>`;
    if (!d) { el.innerHTML = html + '<section>No decision yet. Talk to someone.</section>'; wire(); return; }
    const w = Object.keys(edits).length ? api.whatIf(d.who, { ...d.facts, ...edits }) : null;
    html += `<section><b>${esc(d.who)}</b> · ev <b>${esc(d.ev)}</b> · act <b>${esc(d.act)}</b>${w && w.act !== d.act ? ` <span class="gold">→ ${esc(w.act)}</span>` : ''}<br>
      line <b>${esc(d.line?.id || '-')}</b>${w && (w.line?.id || '-') !== (d.line?.id || '-') ? ` <span class="gold">→ ${esc(w.line?.id || '-')}</span>` : ''}
      ${d.line?.key ? `<div class="he">${esc(text(d.line.key))}</div>` : ''}${d.line?.talk ? `<div>talk: ${esc(d.line.talk)}</div>` : ''}
      <div class="why">why: ${esc(d.why)}</div>${w ? `<div class="why gold">what if: ${esc(w.why)}</div>` : ''}</section>`;
    // the acts: points, the factor rows, the filter that removed it
    const wr = w ? new Map(w.rows.map(r => [r.act, r])) : null;
    html += `<section><b>Acts</b><table>${d.rows.map(r => { const o = wr?.get(r.act), ch = o && (o.pts !== r.pts || o.removed !== r.removed);
      return `<tr class="${r.act === d.act ? 'win' : ''} ${r.removed ? 'off' : ''}"><td>${esc(r.act)}</td><td class="${ch ? 'gold' : ''}">${r.removed ? esc(r.removed) : r.pts}${ch ? ` → ${o.removed || o.pts}` : ''}</td><td>${r.parts.map(p => `${esc(p.id)} ${p.pts > 0 ? '+' : ''}${p.pts}`).join(', ')}</td></tr>`; }).join('')}</table>
      ${d.skipped?.length ? `<div>skipped: ${d.skipped.map(s => esc((s.id || s.act) + ' (' + s.why + ')')).join(', ')}</div>` : ''}</section>`;
    // the facts: click to change one (what if); changed lines and acts light up in gold
    html += `<section><b>Facts</b> <small>(click to change: what if)</small> ${Object.keys(edits).length ? '<button data-x="reset">reset</button>' : ''}<div class="facts">${Object.entries(d.facts).filter(([k]) => !['who', 'role'].includes(k)).map(([k, v]) => `<span class="f ${k in edits ? 'chg' : ''}" data-k="${esc(k)}">${esc(k)}=${esc(val(k in edits ? edits[k] : v))}</span>`).join('')}</div></section>`;
    if (w) {     // every line row of this person whose match changes under the what-if
      const flips = api.eng.lines.filter(L => L.who === d.who || L.who === '*' || L.who === api.char(d.who)?.role).filter(L => {
        const a = match(L, d.facts), b = match(L, { ...d.facts, ...edits }); return a !== b; });
      html += `<section><b>Lines that changed</b>${flips.length ? flips.map(L => `<div class="gold">${esc(L.id)} (${esc(L.act)}): ${match(L, { ...d.facts, ...edits }) ? 'now fits' : 'no longer fits'}</div>`).join('') : '<div>none</div>'}</section>`;
    }
    html += `<section><b>Last decisions</b> <small>(click one)</small>${H.slice(-10).reverse().map((x, i) => { const k = H.length - 1 - i; return `<div class="f" data-p="${k}" style="display:block;margin:1px 0${k === (pick ?? H.length - 1) ? ';outline:1px solid #00aeef' : ''}">${x.t ?? ''}s ${esc(x.who)} ${esc(x.ev)} → ${esc(x.act)} ${esc(x.line?.id || '')}</div>`; }).join('')}</section>`;
    const P = api.predictions();
    html += `<section><b>Predictions per idea</b>${Object.keys(P).length ? Object.entries(P).map(([id, p]) => `<div>${esc(id)}: ${p.hit}/${p.n} hits · ${p.rows.map(r => `${esc(r.thing)} said ${esc(val(r.said))} saw ${esc(r.saw)} (${esc(r.help)})`).join('; ')}</div>`).join('') : '<div>none yet</div>'}</section>`;
    el.innerHTML = html; wire();
  }
  const match = (L, f) => api.holds(L.c, f);
  function wire() {
    el.querySelector('[data-x="close"]')?.addEventListener('click', () => { el.remove(); st.remove(); off(); });
    el.querySelector('[data-x="min"]')?.addEventListener('click', () => el.classList.toggle('min'));
    el.querySelector('[data-x="reset"]')?.addEventListener('click', () => { edits = {}; render(); });
    el.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => { pick = +b.dataset.p; edits = {}; render(); }));
    el.querySelectorAll('.f[data-k]').forEach(b => b.addEventListener('click', () => {
      const H = api.history, d = pick != null ? H[pick] : H[H.length - 1], k = b.dataset.k, cur = k in edits ? edits[k] : d.facts[k];
      let nv;
      if (typeof cur === 'boolean' || cur == null && /^(deed|named|byCandle|gen|meterOn|hands|offered|done|justDone|plugged|eyesSeen|wentTorch|bagTorch|bagMeter|guessOpen)$/.test(k)) nv = !cur;
      else { const s = prompt(`${k} = ? (yes / no / none / a number / a word)`, String(val(cur))); if (s == null) return; nv = s === 'yes' ? true : s === 'no' ? false : s === 'none' ? null : /^-?\d+(\.\d+)?$/.test(s) ? +s : s; }
      if (nv === d.facts[k]) delete edits[k]; else edits[k] = nv; render();
    }));
  }
  const off = api.onDecide(() => { if (pick == null && !Object.keys(edits).length) render(); });
  render();
}
