// The 2D plan of the Rjukan valley in METRES (top view). tools/plan-svg.mjs draws it; world.js builds the 3D from it (u() turns metres into world units).
// Axes as in world.js: x along the valley (+x = east), z across it (+z = south, towards the ridge that hides the sun), 1 world unit = 10 m.
// Fixed by the lesson, not by looks: the terrain heights H() (the sun's return on 15 March, the shadow edge, every mirror hit) and the positions
// parts.js taps or aims at (lamp, sign, candle window, cat's eyes, the mirrors, the cable line). Change those only together with parts.js.
// Real Rjukan figures, for scale: valley floor ~300 m wide at the centre, walls ~800 m high on the south side (Gaustatoppen 1,883 m),
// the sun mirrors 450 m above the square on the north wall (3 × 17 m² in reality; the game shows them 12 m wide so a child can see them from the square),
// Vemork (1911) 6 km west of the town, here moved to 1.3 km so it stays in the valley view.
export const UNIT = 10;
export const u = m => m / UNIT;
// Walk round (2026-11-30, Jonatan: "a smaller village, but accurate"): every picture house is as wide as makes its own front door
// about 2.1 m tall. door = the door leaf's share of the picture's height, measured on the pictures (qa/walk/doors-zoom.png);
// asp = picture height / width. Church doors are big (2.6 m). doorW(url) -> the front's width in metres.
export const DOORS = {
  'img/v02/house-white.webp': { door: .248, asp: 847 / 1024 }, 'img/v02/house-red.webp': { door: .24, asp: 808 / 910 },
  'img/v02/house-ochre.webp': { door: .17, asp: 861 / 1024 }, 'img/v02/cafe.webp': { door: .205, asp: 869 / 1024 },
  'img/v02/church.webp': { door: .13, asp: 894 / 1024, m: 2.6 },
};
export const DOOR_M = 2.1;
export const doorW = url => { const d = DOORS[url]; return d ? (d.m || DOOR_M) / (d.door * d.asp) : null; };

export const PLAN = {
  valley: { x: [-3200, 3200], z: [-1500, 3100], floorHalfWidth: 250, southCrest: { z: 1250, h: 650 }, gausta: { x: 1200, z: 2050, h: 920 } },
  river: { z: 160, halfWidth: 20 },                                      // Måna, frozen, along the valley floor
  streets: { z: [-95, 95], everyX: 260, halfWidth: 9 },                  // two long streets and cross lanes every 260 m
  // the market square (Torget): the stage of the whole game. Nothing is built inside the box; the plaza disc is 70 m across
  square: { r: 70, keepClear: { x: [-90, 90], z: [-75, 75] } },
  ring: { x: 320, z: 220 },                                               // inside this box every house faces the square (picture fronts)
  // the four named picture houses at the square's east and west edges (ry = which way the front looks)
  fronts: [
    { url: 'img/v02/house-red.webp', x: -85, z: -47, w: doorW('img/v02/house-red.webp'), ry: 'east', wall: 0x8e2f22 },
    { url: 'img/v02/church.webp', x: -87, z: 33, w: doorW('img/v02/church.webp'), ry: 'east', wall: 0x8c8780, eave: .42, depth: 14 },
    { url: 'img/v02/house-white.webp', x: 85, z: -47, w: doorW('img/v02/house-white.webp'), ry: 'west', wall: 0xe4ddcc },
    { url: 'img/v02/house-ochre.webp', x: 87, z: 34, w: doorW('img/v02/house-ochre.webp'), ry: 'west', wall: 0xc8a24a, eave: .7 },
  ],
  cafe: { x: 43, z: -76, w: doorW('img/v02/cafe.webp'), wall: 0xb9ad94, eave: .62 },
  // part 1's six lights: positions parts.js taps (do not move)
  lamp: { x: 32, z: -34 }, sign: { x: 20, z: -44 }, cateyes: { x: 26, z: -24 }, // cat's eyes post (Nitzan 2026-11-02, instead of the torch)
  candleHouse: { x: -48, z: -72, w: 22, h: 13, d: 12, window: { x: -42, y: 5.7, z: -65.75 } },
  bench: { x: -42, z: -26 },
  // the heliostats on the north wall (the real ones stand on a ledge above the town)
  mirrors: { z: -776, x: [-32, 0, 32], panel: 12.4, ledge: { x: [-70, 70], depth: 40 } },
  // Krossobanen (1928): valley station → top station, straight up the sunny north side
  cable: { x: 400, from: -240, to: -1000 },
  // Vemork power station (1911): a long stone hall on a terrace, two penstocks up the north slope to the intake
  vemork: { x: -1340, z: -120, len: 120, depth: 36, h: 30, terrace: 8, penstocks: { x: [-1310, -1290], from: -140, to: -700 } },
  church: { x: -300, z: -40 },                                            // the old stone church in the west of town (far view)
};
