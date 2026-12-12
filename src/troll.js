// Stein (סטיין), the little mountain troll who guides the player. In Norwegian folk tales trolls turn to stone in sunlight,
// so he wears huge sunglasses and helps bring the sun anyway. Drawn in SVG; poses are CSS classes on the root (.p-point, .p-cheer, .p-scared, .p-think).
export function troll(pose = 'point') {
  return `<svg class="troll p-${pose}" viewBox="0 0 220 250" aria-hidden="true">
  <defs>
    <radialGradient id="tSkin" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#a9b896"/><stop offset="1" stop-color="#6e7f62"/></radialGradient>
    <radialGradient id="tNose" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#d59b84"/><stop offset="1" stop-color="#9c6553"/></radialGradient>
    <linearGradient id="tLens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d2238"/><stop offset=".55" stop-color="#17365e"/><stop offset="1" stop-color="#00aeef"/></linearGradient>
  </defs>
  <ellipse cx="110" cy="240" rx="62" ry="8" fill="rgba(0,0,0,.25)"/>
  <g class="t-arm t-armR"><path d="M150 150 q28 6 40 -22" stroke="#7d8e70" stroke-width="16" stroke-linecap="round" fill="none"/><circle cx="191" cy="126" r="11" fill="#8fa07f"/></g>
  <g class="t-body">
    <path d="M58 170 q-6 -60 52 -64 q58 4 52 64 q2 62 -52 66 q-54 -4 -52 -66z" fill="url(#tSkin)"/>
    <path d="M70 190 q40 26 80 0" stroke="#5d6c52" stroke-width="3" fill="none" opacity=".5"/>
    <rect x="76" y="226" width="22" height="14" rx="7" fill="#3c3a37"/><rect x="122" y="226" width="22" height="14" rx="7" fill="#3c3a37"/>
    <path d="M62 138 q48 22 96 0 l4 18 q-52 22 -104 0z" fill="#17365e"/>
    <path d="M70 142 l0 18 M86 148 l0 18 M134 148 l0 18 M150 142 l0 18" stroke="#b0bc22" stroke-width="5"/>
    <path d="M128 152 q6 30 -4 52 l16 -2 q8 -26 0 -50z" fill="#17365e"/><path d="M126 196 l18 -2" stroke="#b0bc22" stroke-width="4"/>
  </g>
  <g class="t-head">
    <path d="M44 92 q-24 -8 -30 -30 q22 4 36 18z" fill="#8fa07f"/><path d="M176 92 q24 -8 30 -30 q-22 4 -36 18z" fill="#8fa07f"/>
    <ellipse cx="110" cy="96" rx="68" ry="58" fill="url(#tSkin)"/>
    <path d="M52 64 q58 -66 116 0 q-8 -8 -16 -10 q-42 -14 -84 0 q-8 2 -16 10z" fill="#c23b2b"/>
    <path d="M50 66 q60 -20 120 0 l-2 12 q-58 -18 -116 0z" fill="#e9e2d2"/>
    <path d="M62 64 l8 -8 l8 8 l8 -8 l8 8 l8 -8 l8 8 l8 -8 l8 8 l8 -8 l8 8 l8 -8 l8 8" stroke="#9b3324" stroke-width="3" fill="none"/>
    <circle class="t-pom" cx="110" cy="10" r="14" fill="#e9e2d2"/>
    <path d="M110 22 q-2 -6 0 -8" stroke="#c23b2b" stroke-width="6"/>
    <g class="t-glasses"><rect x="56" y="80" width="46" height="34" rx="15" fill="url(#tLens)" stroke="#0b1a2b" stroke-width="4"/><rect x="118" y="80" width="46" height="34" rx="15" fill="url(#tLens)" stroke="#0b1a2b" stroke-width="4"/><path d="M102 94 q8 -6 16 0" stroke="#0b1a2b" stroke-width="4" fill="none"/><path d="M64 86 l12 -2 M126 86 l12 -2" stroke="#bfefff" stroke-width="4" stroke-linecap="round" opacity=".8"/></g>
    <ellipse cx="110" cy="122" rx="20" ry="17" fill="url(#tNose)"/><circle cx="103" cy="116" r="4" fill="#efc2ae" opacity=".7"/>
    <path class="t-mouth" d="M88 140 q22 14 44 0" stroke="#3b2b25" stroke-width="4" fill="none" stroke-linecap="round"/>
    <rect x="104" y="142" width="8" height="7" rx="2" fill="#f4efe1"/>
    <path d="M78 52 q-4 -12 4 -18 M92 50 q0 -10 8 -14" stroke="#5f7a3a" stroke-width="5" stroke-linecap="round" fill="none"/>
  </g>
  <g class="t-arm t-armL"><path d="M70 150 q-28 6 -40 -22" stroke="#7d8e70" stroke-width="16" stroke-linecap="round" fill="none"/><circle cx="29" cy="126" r="11" fill="#8fa07f"/></g>
</svg>`;
}
