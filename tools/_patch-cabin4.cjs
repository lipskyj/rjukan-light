// one-off: approach from the slope behind the station; the window shot back to the close framing that showed the town
const fs = require('fs'); let t = fs.readFileSync('tools/cabin-shots.mjs', 'utf8');
t = t.replace("world.qaIngrid('back', 40.6, y0, -21, Math.PI); at([42.8, H(42.8, -17) + 1.1, -17], [40.2, g.y - .6, -24], 50)", "world.qaIngrid('side', 40.6, y0, -21.5, Math.PI / 2); at([41.2, g.y + .9, -30.5], [40.2, g.y - .7, -21], 52)");
t = t.split("at([c.x + .05, fy + .28, c.z + .02], [c.x - .3, fy - .4, c.z + 2.2], 66)").join("at([c.x, fy + .3, c.z + .18], [c.x - .35, fy - .45, c.z + 2.4], 62)");
fs.writeFileSync('tools/cabin-shots.mjs', t); console.log('cabin patch 4 applied');
