// one-off: approach camera above the houses; window shot one step back
const fs = require('fs'); let t = fs.readFileSync('tools/cabin-shots.mjs', 'utf8');
t = t.replace("at([43.2, H(43.2, -15) + .4, -15], [40, g.y - .55, -24], 52)", "at([42.8, H(42.8, -17) + 1.1, -17], [40.2, g.y - .6, -24], 50)");
t = t.split("at([c.x, fy + .3, c.z + .18], [c.x - .35, fy - .45, c.z + 2.4], 62)").join("at([c.x + .05, fy + .28, c.z + .02], [c.x - .3, fy - .4, c.z + 2.2], 66)");
fs.writeFileSync('tools/cabin-shots.mjs', t); console.log('cabin patch 3 applied');
