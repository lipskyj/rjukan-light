import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 800, height: 600 } });
await p.goto('http://127.0.0.1:5182/'); await p.waitForTimeout(3000);
const r = await p.evaluate(() => new Promise(res => { const gl = document.createElement('canvas').getContext('webgl2'); const d = gl.getExtension('WEBGL_debug_renderer_info'); const rend = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'; let n = 0; const t0 = performance.now(); const f = () => { if (++n < 60) requestAnimationFrame(f); else res({ rend, fps: (60000 / (performance.now() - t0)).toFixed(1) }); }; requestAnimationFrame(f); }));
console.log(r); await b.close();
