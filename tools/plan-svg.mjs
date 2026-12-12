// node tools/plan-svg.mjs <out.svg> [full]: draws src/plan.js (top view, metres) with a 100 m grid and a scale bar.
// Default sheet = the town (square, ring, streets, river, cable car, mirrors). "full" = the whole valley with Vemork.
import fs from 'node:fs';
import { PLAN as P } from '../src/plan.js';
const full = process.argv[3] === 'full';
const [X0, X1, Z0, Z1] = full ? [-1500, 600, -1100, 400] : [-450, 500, -1050, 300], S = full ? .5 : .9;
const W = (X1 - X0) * S, H = (Z1 - Z0) * S, x = v => ((v - X0) * S).toFixed(1), y = v => ((v - Z0) * S).toFixed(1), m = v => (v * S).toFixed(1);
const o = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + 40}" font-family="system-ui,sans-serif" font-size="12">`, `<rect width="${W}" height="${H + 40}" fill="#eef3f8"/>`];
for (let v = Math.ceil(X0 / 100) * 100; v <= X1; v += 100) o.push(`<line x1="${x(v)}" y1="0" x2="${x(v)}" y2="${H}" stroke="#17365e" stroke-opacity=".08"/>`);
for (let v = Math.ceil(Z0 / 100) * 100; v <= Z1; v += 100) o.push(`<line x1="0" y1="${y(v)}" x2="${W}" y2="${y(v)}" stroke="#17365e" stroke-opacity=".08"/>`);
// slopes: the valley floor band, the north wall above it, the south ridge below
o.push(`<rect x="0" y="0" width="${W}" height="${y(-250)}" fill="#c9d3dd"/><text x="8" y="16" fill="#17365e">north wall (sunny side, the mirrors and the cable car)</text>`);
o.push(`<rect x="0" y="${y(250)}" width="${W}" height="${H - +y(250)}" fill="#aab6c4"/><text x="8" y="${H - 8}" fill="#17365e">south ridge → crest ${P.valley.southCrest.h} m up, ${P.valley.southCrest.z} m away (hides the sun Oct–Mar)</text>`);
o.push(`<rect x="0" y="${y(P.river.z - P.river.halfWidth)}" width="${W}" height="${m(P.river.halfWidth * 2)}" fill="#7fa6c4"/><text x="8" y="${y(P.river.z) + 4}" fill="#fff">Måna river</text>`);
for (const z of P.streets.z) o.push(`<rect x="0" y="${y(z - P.streets.halfWidth)}" width="${W}" height="${m(P.streets.halfWidth * 2)}" fill="#fff" fill-opacity=".8"/>`);
for (let v = Math.ceil(X0 / P.streets.everyX) * P.streets.everyX; v <= X1; v += P.streets.everyX) o.push(`<rect x="${x(v - 10)}" y="${y(-210)}" width="${m(20)}" height="${m(420)}" fill="#fff" fill-opacity=".6"/>`);
// the ring of picture houses and the square
o.push(`<rect x="${x(-P.ring.x)}" y="${y(-P.ring.z)}" width="${m(P.ring.x * 2)}" height="${m(P.ring.z * 2)}" fill="none" stroke="#b0bc22" stroke-width="2" stroke-dasharray="6 4"/><text x="${x(-P.ring.x) + 4}" y="${y(-P.ring.z) - 4}" fill="#5a6410">picture houses face the square inside this box</text>`);
const K = P.square.keepClear; o.push(`<rect x="${x(K.x[0])}" y="${y(K.z[0])}" width="${m(K.x[1] - K.x[0])}" height="${m(K.z[1] - K.z[0])}" fill="#fff" stroke="#17365e"/>`);
o.push(`<circle cx="${x(0)}" cy="${y(0)}" r="${m(P.square.r)}" fill="#e3ecf5" stroke="#00aeef" stroke-width="1.5"/><text x="${x(-30)}" y="${y(4)}" fill="#17365e" font-weight="600">Torget</text>`);
const dir = { east: 1, west: -1 };
for (const f of P.fronts) o.push(`<rect x="${x(f.x - (f.depth || 11) / 2)}" y="${y(f.z - f.w / 2)}" width="${m(f.depth || 11)}" height="${m(f.w)}" fill="#c9734f"/><line x1="${x(f.x)}" y1="${y(f.z)}" x2="${x(f.x + dir[f.ry] * 14)}" y2="${y(f.z)}" stroke="#17365e" stroke-width="1.5"/>`);
o.push(`<rect x="${x(P.cafe.x - P.cafe.w / 2)}" y="${y(P.cafe.z - 11)}" width="${m(P.cafe.w)}" height="${m(11)}" fill="#c9734f"/>`);
const C = P.candleHouse; o.push(`<rect x="${x(C.x - C.w / 2)}" y="${y(C.z - C.d / 2)}" width="${m(C.w)}" height="${m(C.d)}" fill="#9b3324"/>`);
for (const [k, c] of [['lamp', '#ffb000'], ['sign', '#d8282e'], ['cateyes', '#ff9a1a'], ['bench', '#5a3d2a']]) o.push(`<circle cx="${x(P[k].x)}" cy="${y(P[k].z)}" r="4" fill="${c}"/><text x="${x(P[k].x) + 6}" y="${y(P[k].z) + 4}" font-size="10">${k}</text>`);
o.push(`<circle cx="${x(C.window.x)}" cy="${y(C.window.z)}" r="4" fill="#ffd36b" stroke="#333"/><text x="${x(C.window.x) + 6}" y="${y(C.window.z) + 12}" font-size="10">candle</text>`);
// the mirrors and the cable car
const Mi = P.mirrors; o.push(`<rect x="${x(Mi.ledge.x[0])}" y="${y(Mi.z - Mi.ledge.depth / 2)}" width="${m(Mi.ledge.x[1] - Mi.ledge.x[0])}" height="${m(Mi.ledge.depth)}" fill="#8d949c"/>`);
for (const mx of Mi.x) o.push(`<rect x="${x(mx - Mi.panel / 2)}" y="${y(Mi.z) - 2}" width="${m(Mi.panel)}" height="4" fill="#00aeef"/>`);
o.push(`<text x="${x(80)}" y="${y(Mi.z) + 4}" fill="#17365e" font-weight="600">3 sun mirrors, 450 m up</text>`);
o.push(`<line x1="${x(P.cable.x)}" y1="${y(P.cable.from)}" x2="${x(P.cable.x)}" y2="${y(P.cable.to)}" stroke="#222" stroke-width="2"/><text x="${x(P.cable.x) + 6}" y="${y(-600)}">Krossobanen 1928</text>`);
if (full) { const V = P.vemork; o.push(`<rect x="${x(V.x - V.len / 2)}" y="${y(V.z - V.depth / 2)}" width="${m(V.len)}" height="${m(V.depth)}" fill="#6f6a62"/><text x="${x(V.x - 60)}" y="${y(V.z + 40)}" font-weight="600">Vemork 1911</text>`); for (const px of V.penstocks.x) o.push(`<line x1="${x(px)}" y1="${y(V.penstocks.from)}" x2="${x(px)}" y2="${y(V.penstocks.to)}" stroke="#333" stroke-width="2"/>`); }
o.push(`<circle cx="${x(P.church.x)}" cy="${y(P.church.z)}" r="5" fill="#8c8780"/><text x="${x(P.church.x) + 7}" y="${y(P.church.z) + 4}" font-size="10">church</text>`);
o.push(`<g transform="translate(10 ${H + 12})"><rect width="${m(100)}" height="6" fill="#17365e"/><rect width="${m(50)}" height="6" fill="#00aeef"/><text x="0" y="22">0</text><text x="${m(100) - 30}" y="22">100 m</text></g>`);
o.push(`<text x="${W - 300}" y="${H + 26}" fill="#17365e">top view · 1 square = 100 × 100 m · north at the top</text></svg>`);
fs.writeFileSync(process.argv[2] || 'qa-out/plan.svg', o.join('\n')); console.log('ok', W.toFixed(0), H.toFixed(0));
