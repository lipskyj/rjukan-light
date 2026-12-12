// Real photos (Wikimedia Commons, licences in the credits) and the picture icons / medals.
import vemork from './img/vemork.webp';
import kross from './img/kross.webp';
import eyde from './img/eyde.webp';
import shadow from './img/shadow.webp';
export const PHOTOS = { vemork, kross, eyde, shadow };

// picture icons and prize medals (made from the game's own ChatGPT images by tools/medals.mjs in assets/medals-v01):
// a round picture in a gold rim (icon), and the same with two ribbon tails (medal: stamp card, certificate)
const md = import.meta.glob('./img/medals/*.webp', { eager: true, query: '?url', import: 'default' });
const M = k => md['./img/medals/' + k + '.webp'];
const PART = { source: 'p1', shadow: 'p2', mirror: 'p3', prism: 'p4', color: 'p4' };
export const MEDAL_SRC = Object.fromEntries(Object.entries(PART).map(([k, p]) => [k, M(p + '-medal')]));
export const ICONS = Object.fromEntries(Object.entries(PART).map(([k, p]) => [k, `<img class="pic" src="${M(p)}" alt="" draggable="false">`]));
export const MEDALS = Object.fromEntries(Object.entries(MEDAL_SRC).map(([k, u]) => [k, `<img class="pic medal" src="${u}" alt="" draggable="false">`]));
