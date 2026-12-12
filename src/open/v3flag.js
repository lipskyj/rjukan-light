// The open world with v3's experiments behind its doors (rjukan-v3-3d docs/openworld-brief_2026-12-10.md): only with ?v3=1.
// The world, walking, camera, people and radar stay; the open version's own day (clock, minutes, place cards, missions) is off,
// and the café door opens v3's restaurant in a frame (src/open/v3frame.js).
export const V3W = new URLSearchParams(location.search).get('v3') === '1';
