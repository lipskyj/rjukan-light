// Headless, muted play-through of docs/day-loop-proto.html with real clicks.
// Three routes at two screen sizes:
//   A  a planned winning day (right reasons)
//   B  a wandering day that runs out, then a win on day 2 (wrong reasons on purpose)
//   C  only the things that do not help, until the day ends
// Usage: node tools/day-loop-check.mjs            (both sizes)
//        node tools/day-loop-check.mjs 390 844    (one size)
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.env.PROTO || path.join(here, '..', 'docs', 'day-loop-proto.html');
const URL = pathToFileURL(FILE).href;
const SIZES = process.argv[2] ? [[+process.argv[2], +process.argv[3]]] : [[390, 844], [1366, 768], [360, 780]];
const EMOJI = /\p{Extended_Pictographic}/u;

let fails = 0, passes = 0;
const out = [];
function check(tag, name, ok, detail = '') { if (ok) passes++; else fails++; out.push(`${ok ? 'PASS' : 'FAIL'} [${tag}] ${name}${detail ? ' · ' + detail : ''}`); }

async function open(browser, w, h, tag) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(URL);
  await page.waitForFunction(() => window.__g && window.__g.mode === 'intro');
  const g = {
    page, errors, tag, small: [],
    st: () => page.evaluate(() => { const S = window.__g.S; return JSON.parse(JSON.stringify({ t: S.t, at: S.at, day: S.day, bag: S.bag, loc: S.loc, ideas: S.ideas, notes: S.notes, won: S.won, m: S.m, routes: S.routes, thingWhy: S.thingWhy, mode: window.__g.mode })); }),
    idle: () => page.waitForFunction(() => !window.__g.busy, null, { timeout: 15000 }),
    async tap(sel) { await page.locator(sel).first().click(); await g.idle(); await g.audit(); },
    async act(id) { await g.tap(`#panel [data-act="${id}"], #sheet [data-act="${id}"]`); },
    async go(place) { await g.tap(`[data-place="${place}"] .hit`); },
    async take(k) { await g.tap(`[data-take="${k}"]`); },
    // walk through cards until the place panel, the aim panel, a sheet or the end
    async drain(right = true, prefer = []) {
      for (let i = 0; i < 30; i++) {
        const s = await page.evaluate(() => ({ mode: window.__g.mode, sheet: !document.getElementById('overlay').hidden }));
        if (s.mode !== 'card' || s.sheet) return;
        const pick = await page.evaluate(({ right, prefer }) => {
          const bs = [...document.querySelectorAll('#panel .btn')];
          const withOk = bs.filter(b => b.dataset.ok !== undefined);
          if (withOk.length) return bs.indexOf(withOk.find(b => (b.dataset.ok === '1') === right));
          for (const p of prefer) { const b = bs.find(x => x.dataset.act === p); if (b) return bs.indexOf(b); }
          return 0;
        }, { right, prefer });
        await page.locator('#panel .btn').nth(pick).click();
        await g.idle(); await g.audit();
      }
      throw new Error('drain did not end');
    },
    async doAct(id, right = true, prefer = []) { await g.act(id); await g.drain(right, prefer); },
    // every visible control at least 44 px, no emoji, no sideways scroll
    async audit() {
      const r = await page.evaluate(() => {
        const bad = [];
        const vis = el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
        const overlay = !document.getElementById('overlay').hidden;
        const locked = document.getElementById('map').classList.contains('locked');
        const els = [...document.querySelectorAll('button, input, a')].filter(vis).filter(el => !overlay || el.closest('#overlay'));
        if (!overlay && !locked) els.push(...document.querySelectorAll('.place .hit'));
        for (const el of els) { const b = el.getBoundingClientRect(); if (Math.min(b.width, b.height) < 43.5) bad.push((el.id || el.dataset.act || el.dataset.take || el.dataset.bag || (el.parentNode.dataset && el.parentNode.dataset.place) || el.className.baseVal || el.className) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); }
        return { bad, text: document.body.innerText + ' ' + [...document.querySelectorAll('svg text')].map(t => t.textContent).join(' '), wide: document.documentElement.scrollWidth - window.innerWidth };
      });
      for (const b of r.bad) if (!g.small.includes(b)) g.small.push(b);
      if (EMOJI.test(r.text)) g.emoji = (r.text.match(EMOJI) || [''])[0];
      if (r.wide > 1) g.wide = r.wide;
    },
    // turn the mirror with the round buttons until it stands at the wanted whole degree
    async aimTo(deg) {
      for (let i = 0; i < 70; i++) {
        const y = await page.evaluate(() => Math.round(window.__g.S.m.yaw));
        if (y === deg) return;
        await page.locator(y < deg ? '#yawR' : '#yawL').click();
      }
      throw new Error('aim did not reach ' + deg);
    },
    need: (plus) => page.evaluate(p => Math.round(window.__g.needYaw(window.__g.S.t + p)), plus),
    async finish() {
      check(tag, 'no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
      check(tag, 'every tap target at least 44 px', g.small.length === 0, g.small.slice(0, 6).join(', '));
      check(tag, 'no emoji', !g.emoji, g.emoji || '');
      check(tag, 'no sideways scroll', !g.wide, g.wide ? g.wide + ' px' : '');
      await ctx.close();
    }
  };
  await g.audit();
  return g;
}

async function routeA(browser, w, h) {
  const tag = `A planned ${w}x${h}`, g = await open(browser, w, h, tag), p = g.page;
  const geo = await p.evaluate(() => ({ from: window.__g.LIT_FROM, to: window.__g.LIT_TO, sq: [540, 720, 900].some(t => window.__g.litAt('square', t)), cable: [window.__g.litAt('cable', 560), window.__g.litAt('cable', 570), window.__g.litAt('cable', 880)], ridge: window.__g.litAt('ridge', 545) }));
  check(tag, 'the sun is on the mirror ledge 10:10 to 13:50', geo.from === 610 && geo.to === 830, `${geo.from}-${geo.to}`);
  check(tag, 'the square is never in the sun in winter', geo.sq === false);
  check(tag, 'cable-car top: shade at 9:20, sun at 9:30, shade at 14:40', geo.cable.join() === 'false,true,false', geo.cable.join());
  check(tag, 'mission stated in one line on the first screen', (await p.locator('#mission').innerText()).includes('המשימה'));
  await g.act('start');
  check(tag, 'trip costs shown before the tap', (await p.locator('[data-place="ridge"] .cost').textContent()).includes('50'));
  await g.take('torch'); await g.take('scraper');
  await g.doAct('moon');
  let s = await g.st();
  check(tag, 'moon: 5 minutes, idea "returns" in the journal', s.t === 545 && !!s.ideas.returns, 't=' + s.t);
  await g.go('square');
  await g.act('peaks');
  await p.locator('#panel .btn').first().dblclick({ delay: 60 });
  await g.idle();
  check(tag, 'a double tap on "next" does not answer the question that follows', await p.locator('#panel .btn[data-ok]').count() === 3 && !(await g.st()).ideas.blocks);
  await g.drain();
  await g.go('cellar');
  await g.doAct('tool', true, ['take-wrench']); await g.doAct('pipeAsk'); await g.doAct('pipe');
  s = await g.st();
  check(tag, 'plumber in the cellar in the morning gives the wrench', s.bag.includes('wrench') && s.bag.length === 3, s.bag.join());
  check(tag, 'three ideas earned in town before the ledge (square, plumber, torch in the pipe)', !!s.ideas.blocks && !!s.ideas.reflect && !!s.ideas.straight);
  await g.go('ledge');
  s = await g.st();
  check(tag, 'arrives at the ledge in the sun', s.t >= 610 && s.t <= 830, 't=' + s.t);
  await g.doAct('thor');
  s = await g.st();
  check(tag, 'the mirror task opens by ideas; right reason locks "blocks"', s.m.open && s.ideas.blocks.why === 'ok');
  await g.doAct('scrape'); await g.doAct('loosen');
  s = await g.st();
  check(tag, 'scraper and wrench used, both reasons locked', s.m.clean && s.m.loose && s.thingWhy.scraper === 'ok' && s.thingWhy.wrench === 'ok');
  await g.act('aim');
  const t0 = (await g.st()).t;
  await g.aimTo(-12); await g.act('send');          // a miss on purpose
  s = await g.st();
  check(tag, 'a wrong angle misses, and costs 5 minutes with the wrench', !s.m.hit && s.t === t0 + 5);
  await g.drain();
  await g.aimTo(await g.need(5)); await g.act('send');
  s = await g.st();
  check(tag, 'the right angle lights the square', s.m.hit === true);
  await g.drain(true, ['wait']);                      // hit, why, the hour moves, the spot runs away
  s = await g.st();
  check(tag, 'the sun moved 40 minutes and the spot left the square; idea "moves" earned by trying', !s.m.hit && !!s.ideas.moves && s.ideas.reflect.why === 'ok' && s.mode === 'aim', 'mode=' + s.mode);
  const drift = await p.evaluate(() => { const S = window.__g.S; return Math.abs(window.__g.landing(S.t, S.m.yaw).x - 500); });
  check(tag, 'the drifted spot is outside the square ring', drift > 20, drift.toFixed(1) + ' px');
  await g.aimTo(await g.need(5)); await g.act('send');
  await g.drain(true, ['motor', 'to-end']);
  s = await g.st();
  check(tag, 'win on day 1 before the sun leaves the ledge', s.won && s.day === 1 && s.t <= 830 && s.mode === 'fin', `t=${s.t} mode=${s.mode}`);
  const fin = await p.locator('#finSum').innerText();
  check(tag, 'the end shows the route, what was taken and what was left, no score', fin.includes('הבית') && fin.includes('מפתח שוודי') && fin.includes('פנס') && !/ניקוד|נקודות|ציון/.test(fin));
  check(tag, 'the route is drawn on the map', await p.locator('#routes polyline').count() === 1 && await p.locator('#routes .num').count() >= 4);
  await g.act('fin-journal');
  check(tag, 'journal: five ideas, three with "know why", two only seen', await p.locator('.idea.known').count() === 5 && await p.locator('.idea .st').count() === 3 && await p.locator('.idea .sn').count() === 2);
  await g.act('close');
  await g.finish();
}

async function routeB(browser, w, h) {
  const tag = `B wander ${w}x${h}`, g = await open(browser, w, h, tag), p = g.page;
  await g.act('start');
  await g.take('torch');
  await g.go('ridge'); await g.doAct('side', false); await g.doAct('bend', false);
  await g.go('vemork'); await g.doAct('filmA'); await g.take('lens');
  await g.go('cable'); await g.doAct('look'); await g.doAct('operator');
  await g.go('ledge'); await g.doAct('thor');
  let s = await g.st();
  check(tag, 'without the idea "reflect" the mirrors stay closed', !s.m.open && !s.ideas.reflect && !!s.ideas.blocks);
  await g.doAct('check');
  await g.tap('[data-bag="torch"]'); await g.act('try'); await g.drain();
  s = await g.st();
  check(tag, 'the torch at the ledge: a true reason it does not help', s.notes.torch === 'n.torch');
  await g.go('square');
  s = await g.st();
  check(tag, 'after 13:50 the game says the sun left the ledge', s.t > 830 && s.mode === 'card' && await p.locator('[data-act="late-go"]').count() === 1, `t=${s.t}`);
  await g.act('late-go');
  check(tag, 'the plumber has left the square after 13:00, and the day can be ended from the panel', await p.locator('[data-act="tool"]').count() === 0 && await p.locator('[data-act="end-day"]').count() === 1);
  await g.doAct('peaks', false);
  await g.go('cellar'); await g.doAct('pipe', false);
  await g.go('vemork'); await g.doAct('filmB');
  const sheet = await p.locator('#sheet').innerText();
  s = await g.st();
  check(tag, 'the day ends at 15:00 without light on the square', s.t >= 900 && !s.won && sheet.includes('הכיכר נשארה בצל'));
  check(tag, 'one line says what is known now that was not known this morning', await p.locator('#newList li').count() >= 3);
  const kept = Object.keys(s.ideas).length;
  await g.act('new-day');
  s = await g.st();
  check(tag, 'day 2: things are gone, the journal stays', s.day === 2 && s.t === 540 && s.at === 'home' && s.bag.length === 0 && s.loc.torch === 'home' && s.loc.lens === 'vemork' && Object.keys(s.ideas).length === kept && !s.m.open, `ideas=${kept}`);
  await g.take('mirror'); await g.take('scraper');
  await g.go('cellar'); await g.doAct('tool', false, ['take-wrench']);
  await g.go('cable');
  await g.tap('[data-bag="mirror"]'); await g.act('try'); await g.drain(false);
  s = await g.st();
  check(tag, 'the small mirror tried in the sun earns "reflect"', !!s.ideas.reflect && s.notes.mirror === 'n.mirror');
  await g.go('ledge');
  await g.doAct('thor', false);
  await g.doAct('scrape', false); await g.doAct('loosen', false);
  await g.act('aim'); await g.aimTo(await g.need(5)); await g.act('send');
  await g.drain(false, ['motor', 'to-end']);
  s = await g.st();
  check(tag, 'win on day 2', s.won && s.day === 2 && s.mode === 'fin', `day=${s.day} mode=${s.mode} t=${s.t}`);
  check(tag, 'wrong reasons: the world answered, journal says "worked, no reason yet"', s.ideas.blocks.why === 'no' && s.ideas.reflect.why === 'no' && s.ideas.moves.why === 'no' && s.thingWhy.scraper === 'no');
  check(tag, 'two days drawn on the map', await p.locator('#routes polyline').count() === 2);
  await g.act('fin-journal');
  const before = await p.locator('.idea .st').allInnerTexts();
  await p.locator('[data-idea="blocks"] [data-retry]').click(); await g.idle();
  await p.locator('#sheet .btn[data-ok="0"]').first().click(); await g.idle();
  await g.act('retry-back');
  await p.locator('[data-idea="blocks"] [data-retry]').click(); await g.idle();
  await p.locator('#sheet .btn[data-ok="1"]').click(); await g.idle();
  s = await g.st();
  check(tag, 'a wrong reason can be tried again from the journal, also at the end', s.ideas.blocks.why === 'ok' && before.length === 3 && await p.locator('[data-retry]').count() === 4);
  await g.act('close');
  await g.finish();
}

async function routeC(browser, w, h) {
  const tag = `C no-help ${w}x${h}`, g = await open(browser, w, h, tag), p = g.page;
  await g.act('start');
  await g.take('torch');
  await g.go('cellar'); await g.take('cloth');
  await g.go('vemork'); await g.take('lens');
  let s = await g.st();
  check(tag, 'the bag holds three things', s.bag.length === 3 && await p.locator('.slot.full').count() === 3);
  await g.go('ledge'); await g.doAct('thor');
  check(tag, 'Thor names the three missing ideas', await p.locator('#panel').count() === 1 && !(await g.st()).m.open);
  for (const k of ['torch', 'cloth', 'lens']) { await g.tap(`[data-bag="${k}"]`); await g.act('try'); await g.drain(); }
  s = await g.st();
  check(tag, 'torch, cloth and lens each answered with a reason', s.notes.torch === 'n.torch' && s.notes.cloth === 'n.cloth' && s.notes.lens === 'n.lens' && s.t === 540 + 10 + 20 + 60 + 5 + 15, 't=' + s.t);
  await p.locator('#jbtn').click();
  check(tag, 'the journal lists the three tries', await p.locator('#sheet [data-note]').count() === 3);
  await g.act('close');
  await g.go('home'); await g.take('mirror');
  check(tag, 'a fourth thing asks what to leave', await p.locator('[data-act="swap-none"]').count() === 1);
  await g.act('swap-none');
  s = await g.st();
  check(tag, 'choosing not to take keeps the bag', s.bag.length === 3 && s.loc.mirror === 'home');
  await g.tap('[data-bag="cloth"]'); await g.act('leave');
  s = await g.st();
  check(tag, 'a thing left stays at that place', s.loc.cloth === 'home' && s.bag.length === 2);
  for (let i = 0; i < 8; i++) {
    s = await g.st();
    if (s.mode === 'card' && await p.locator('[data-act="late-end"]').count()) break;
    await g.go(s.at === 'home' ? 'ridge' : 'home');
  }
  s = await g.st();
  check(tag, 'the mission is lost for today once the sun leaves the ledge', s.t > 830 && !s.won && !s.m.open);
  await g.act('late-end');
  const sheet = await p.locator('#sheet').innerText();
  check(tag, 'ending the day early works, and no idea was added', sheet.includes('לא נוסף רעיון'));
  await g.act('new-day');
  s = await g.st();
  check(tag, 'day 2 starts at home at 9:00 with the tries still in the journal', s.day === 2 && s.t === 540 && s.bag.length === 0 && Object.keys(s.notes).length === 3);
  await g.finish();
}

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
const t0 = Date.now();
try {
  for (const [w, h] of SIZES) {
    for (const r of [routeA, routeB, routeC]) {
      try { await r(browser, w, h); } catch (e) { fails++; out.push(`FAIL [${r.name} ${w}x${h}] stopped: ${String(e).split('\n')[0]}`); }
    }
  }
} finally { await browser.close(); }
console.log(out.join('\n'));
console.log(`\n${passes} passed, ${fails} failed, ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(fails ? 1 : 0);
