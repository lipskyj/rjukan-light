import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text().slice(0, 200)); }); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
await p.goto(process.argv[2]); await p.waitForTimeout(25000);
console.log(JSON.stringify({ ready: await p.evaluate(() => document.body.dataset.ready), st: await p.evaluate(() => !!window.ST), props: await p.evaluate(() => [window.ST?.propsSolid, window.ST.props.children.length, window.ST.world.scene.children.filter(o => o.isInstancedMesh && o.material?.emissiveMap).map(o => o.material.map?.image?.src).slice(0,4)]), errs: errs.filter(e => !/Texture marked|X4122/.test(e)) }, null, 1)); await b.close();
