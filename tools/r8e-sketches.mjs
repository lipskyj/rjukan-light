// Round 8, E: Ingrid's notebook sketches (public/img/open/journal/*.svg): the five ideas and the places, drawn in ink with a light
// wash of colour and a hand wobble. In the journal a sketch not found yet is shown as faint pencil (CSS: grey, light), and fills in
// (ink and colour) when the idea is held.   node tools/r8e-sketches.mjs
import fs from 'fs';
const DIR = 'public/img/open/journal'; fs.mkdirSync(DIR, { recursive: true });
const INK = '#2b3a55', SUN = '#f6c445', CY = '#00aeef', SHADE = '#17365e', SNOW = '#eef3f8', RED = '#b0413e';
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}">
<defs><filter id="w" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="1.8"/></filter>
<filter id="wash" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter></defs>
${body}</svg>`;
// washes (colour) under the ink lines, both wobbled
const wash = s => `<g filter="url(#wash)" opacity=".55">${s}</g>`;
const ink = (s, sw = 1.6) => `<g filter="url(#w)" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${s}</g>`;
const sunR = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>` + [...Array(8)].map((_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `<path d="M${(cx + c * (r + 2.5)).toFixed(1)} ${(cy + s * (r + 2.5)).toFixed(1)}L${(cx + c * (r + 6)).toFixed(1)} ${(cy + s * (r + 6)).toFixed(1)}"/>`; }).join('');
const arrow = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), L = 5; return `<path d="M${x1} ${y1}L${x2} ${y2}M${(x2 - L * Math.cos(a - .5)).toFixed(1)} ${(y2 - L * Math.sin(a - .5)).toFixed(1)}L${x2} ${y2}L${(x2 - L * Math.cos(a + .5)).toFixed(1)} ${(y2 - L * Math.sin(a + .5)).toFixed(1)}"/>`; };

const IDEAS = {
  // light goes in a straight line: a torch, a ruler-straight beam through two holes in cards, a spot on the wall
  straight: svg(120, 80, wash(`<path d="M30 40 L104 30 L104 50 Z" fill="${SUN}"/><circle cx="106" cy="40" r="7" fill="${SUN}"/>`) +
    ink(`<rect x="8" y="33" width="20" height="14" rx="3"/><path d="M28 35l5-3v16l-5-3"/><path d="M56 22v13M56 45v13M78 20v15M78 45v15"/><path d="M110 14v52"/>`) +
    ink(`<path d="M33 40 H104" stroke-dasharray="1 0"/>`, 2.2) + ink(`<path d="M50 70 h20 M50 68v4 M55 69v2 M60 68v4 M65 69v2 M70 68v4"/>`, 1)),
  // in winter the low sun's straight line to the square hits the mountain: the town in its shadow
  blocks: svg(120, 80, wash(`<path d="M0 80 L0 52 L28 18 L52 50 L60 44 L60 80 Z" fill="${SHADE}" opacity=".5"/><path d="M60 80 L60 66 L120 66 L120 80Z" fill="${SHADE}" opacity=".35"/><circle cx="12" cy="12" r="7" fill="${SUN}"/>`) +
    ink(`<path d="M0 54 L28 18 L52 50 L64 40 L84 66 H120"/><path d="M84 66 L120 66"/><path d="M92 66v-8h8v8M96 54l-5 4h10z"/><path d="M106 66v-6h6v6"/>`) +
    ink(sunR(12, 12, 6), 1.3) + ink(`<path d="M18 16 L36 30" stroke-dasharray="3 3"/><path d="M33 26l4 5-6 0"/><path d="M40 33l3 3M43 33l-3 3"/>`, 1.6)),
  // a mirror sends the light back at the same angle: two equal arcs
  reflect: svg(120, 80, wash(`<rect x="30" y="64" width="60" height="7" fill="${CY}"/><path d="M20 12 L60 64 L100 12" fill="none" stroke="${SUN}" stroke-width="5"/>`) +
    ink(`<path d="M28 64 H92"/><path d="M28 71 H92"/><path d="M34 71l-4 5M44 71l-4 5M54 71l-4 5M64 71l-4 5M74 71l-4 5M84 71l-4 5"/>`) +
    ink(arrow(20, 12, 58, 61) + arrow(62, 61, 100, 12), 2) + ink(`<path d="M48 64 a12 12 0 0 1 4 -10"/><path d="M72 64 a12 12 0 0 0 -4 -10"/><path d="M60 64 V30" stroke-dasharray="2 3"/>`, 1.1)),
  // the sun moves across the sky, so the mirror must turn to follow it: three suns on an arc, a mirror at three angles
  moves: svg(120, 80, wash(`<circle cx="22" cy="34" r="6" fill="${SUN}"/><circle cx="60" cy="14" r="6" fill="${SUN}"/><circle cx="98" cy="34" r="6" fill="${SUN}"/><rect x="52" y="60" width="16" height="4" fill="${CY}"/>`) +
    ink(`<path d="M8 50 Q60 -14 112 50" stroke-dasharray="2 4"/>`, 1.1) + ink(`<circle cx="22" cy="34" r="5.5"/><circle cx="60" cy="14" r="5.5"/><circle cx="98" cy="34" r="5.5"/>`, 1.4) +
    ink(`<path d="M52 66 L68 58"/><path d="M60 62 V74 M54 74h12"/><path d="M50 60 L70 64" opacity=".45"/><path d="M53 56 L67 68" opacity=".45"/>`, 2) + ink(`<path d="M70 52 q8 -2 10 -10"/><path d="M77 44l3 -2 1 4"/>`, 1.2)),
  // some things make light (a torch, the sun), others only give it back (the moon, a mirror)
  returns: svg(120, 80, wash(`<path d="M30 40 L54 26 L54 54 Z" fill="${SUN}"/><circle cx="92" cy="28" r="12" fill="${SNOW}"/><path d="M70 62 h40" stroke="${CY}" stroke-width="5"/>`) +
    ink(`<rect x="8" y="33" width="18" height="14" rx="3"/><path d="M26 35l4-3v16l-4-3"/><path d="M33 40h18M32 33l16-7M32 47l16 7"/>`) +
    ink(`<path d="M92 16 a12 12 0 1 0 10 18 a10 10 0 1 1 -10 -18z"/><path d="M68 62 h44"/><path d="M78 50 l6 10 6 -10" />`, 1.5) + ink(`<path d="M60 12 v56" stroke-dasharray="2 4"/>`, 1)),
};
const PLACES = {
  home: svg(64, 48, wash(`<rect x="22" y="22" width="9" height="9" fill="${SUN}"/><path d="M12 20 L32 6 L52 20 V42 H12 Z" fill="${RED}" opacity=".6"/>`) + ink(`<path d="M8 22 L32 5 L56 22"/><path d="M12 20 V42 H52 V20"/><rect x="22" y="22" width="9" height="9"/><path d="M38 42 V28 h8 v14"/><path d="M4 42 H60"/>`)),
  square: svg(64, 48, wash(`<ellipse cx="32" cy="38" rx="24" ry="6" fill="${SHADE}" opacity=".4"/><circle cx="20" cy="12" r="4" fill="${SUN}"/>`) + ink(`<ellipse cx="32" cy="38" rx="24" ry="6"/><path d="M20 38 V12 M16 12 h8 l-2 -4 h-4z"/><path d="M36 33 h14 M38 33 v4 M48 33 v4 M36 30 h14"/>`)),
  school: svg(64, 48, wash(`<rect x="14" y="14" width="36" height="22" fill="#d8a23a" opacity=".6"/><path d="M24 36 h16 v8 H24z" fill="${SHADE}" opacity=".5"/>`) + ink(`<path d="M10 16 L32 4 L54 16"/><path d="M14 14 V36 H50 V14"/><path d="M20 20 h6 v6 h-6z M38 20 h6 v6 h-6z"/><path d="M24 36 v8 H40 V36 M27 39 h10 M29 42 h6"/><path d="M4 36 H60"/>`)),
  vemork: svg(64, 48, wash(`<rect x="12" y="18" width="40" height="22" fill="#9b8a7a" opacity=".55"/><path d="M4 6 Q10 20 14 40" stroke="${CY}" stroke-width="3" fill="none"/>`) + ink(`<path d="M12 40 V18 H52 V40"/><path d="M12 18 L18 12 H46 L52 18"/><path d="M18 24 v8 M24 24 v8 M30 24 v8 M36 24 v8 M42 24 v8 M48 24 v8"/><path d="M4 6 Q10 20 14 40 M8 6 Q14 20 18 40"/><path d="M2 40 H62"/>`)),
  cable: svg(64, 48, wash(`<rect x="24" y="22" width="16" height="12" fill="${RED}" opacity=".65"/>`) + ink(`<path d="M2 8 L62 24"/><path d="M32 16 v6"/><rect x="24" y="22" width="16" height="12" rx="2"/><path d="M24 27 h16"/><path d="M4 46 L14 30 L20 38 L30 26 L42 46"/>`)),
  mirror: svg(64, 48, wash(`<path d="M8 22 l12 -4 v10 l-12 4z M26 16 l12 -4 v10 l-12 4z M44 22 l12 -4 v10 l-12 4z" fill="${CY}"/>`) + ink(`<path d="M8 22 l12 -4 v10 l-12 4z M26 16 l12 -4 v10 l-12 4z M44 22 l12 -4 v10 l-12 4z"/><path d="M14 30 v8 M32 24 v8 M50 30 v8"/><path d="M2 44 Q30 30 62 40"/>`)),
  ridge: svg(64, 48, wash(`<path d="M2 44 L22 12 L32 24 L42 8 L62 44 Z" fill="${SNOW}"/>`) + ink(`<path d="M2 44 L22 12 L32 24 L42 8 L62 44"/><path d="M18 18 l4 -6 4 6 M38 14 l4 -6 4 6"/><path d="M42 8 V0 h7 l-2 3 2 3 h-7"/>`)),
  ws: svg(64, 48, wash(`<rect x="10" y="16" width="26" height="20" fill="#9b8a7a" opacity=".55"/><circle cx="48" cy="24" r="7" fill="${SUN}"/>`) + ink(`<rect x="10" y="16" width="26" height="20" rx="3"/><circle cx="19" cy="26" r="5"/><path d="M28 21 h4 M28 26 h4 M28 31 h4"/><path d="M48 12 v4 M48 32 v4 M36 24 h4 M56 24 h4"/><circle cx="48" cy="24" r="6"/><path d="M4 40 H60"/>`)),
  cafe: svg(64, 48, wash(`<path d="M18 18 h24 v14 a10 10 0 0 1 -10 10 h-4 a10 10 0 0 1 -10 -10z" fill="#c98a5a" opacity=".6"/>`) + ink(`<path d="M18 18 h24 v14 a10 10 0 0 1 -10 10 h-4 a10 10 0 0 1 -10 -10z"/><path d="M42 22 h4 a5 5 0 0 1 0 10 h-4"/><path d="M24 6 q3 4 0 8 M32 4 q3 4 0 8"/><path d="M12 44 H50"/>`)),
  bench: svg(64, 48, wash(`<rect x="10" y="22" width="44" height="6" fill="#c98a5a" opacity=".6"/>`) + ink(`<path d="M10 22 h44 M10 28 h44 M12 16 h40 M12 12 h40"/><path d="M14 28 v12 M50 28 v12 M14 12 v16 M50 12 v16"/><path d="M4 40 H60"/>`)),
};
for (const [k, s] of Object.entries(IDEAS)) fs.writeFileSync(`${DIR}/idea-${k}.svg`, s);
for (const [k, s] of Object.entries(PLACES)) fs.writeFileSync(`${DIR}/place-${k}.svg`, s);
console.log('wrote', Object.keys(IDEAS).length + Object.keys(PLACES).length, 'sketches to', DIR);
// the game shows rasters (webp, twice the largest size on screen): an SVG with filters is slow to draw the first time a page opens
import sharp from 'sharp';
for (const f of fs.readdirSync(DIR).filter(f => /^(idea|place)-.*\.svg$/.test(f))) {
  const big = f.startsWith('idea') ? [264, 176] : [176, 132];
  await sharp(`${DIR}/${f}`, { density: 300 }).resize(...big).webp({ quality: 88, alphaQuality: 100 }).toFile(`${DIR}/${f.replace('.svg', '.webp')}`);
}
console.log('and their webp copies');
