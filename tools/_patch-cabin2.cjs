// one-off: cabin scenario fixes after the first shots (floor texture, eye height at the window, approach camera, Ingrid's size)
const fs = require('fs');
let s = fs.readFileSync('src/look/cabin-qa.js', 'utf8');
s = s.replace("const wood = woodTex().clone(); wood.repeat.set(3, 5); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.needsUpdate = true;",
  "const wood = tex(256, 256, (c, w, h) => { c.fillStyle = '#7a5a3c'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { c.fillStyle = y % 64 ? '#86654a' : '#6e4f33'; c.fillRect(0, y, w, 30); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, y + 30, w, 2); } }); wood.repeat.set(3, 5); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; /* painted planks: the baked wood texture loads later than this clone */");
s = s.replace("const floorM = new THREE.MeshStandardMaterial({ map: wood, color: 0x9a7a58, roughness: .85, side: THREE.BackSide })", "const floorM = new THREE.MeshStandardMaterial({ map: wood, roughness: .85, side: THREE.BackSide })");
fs.writeFileSync('src/look/cabin-qa.js', s);
let t = fs.readFileSync('tools/cabin-shots.mjs', 'utf8');
t = t.replace("look.html?cabin=1'", "look.html?cabin=1&ih=.28'");
t = t.replace("at([41.6, H(41.6, -18) + .3, -18], [40, g.y - .3, -24], 55)", "at([43.2, H(43.2, -15) + .4, -15], [40, g.y - .55, -24], 52)");
t = t.replace("at([c.x + .18, fy + .15, c.z + .32], [c.x - .12, fy + .12, c.z - .38], 75)", "at([c.x + .18, fy + .2, c.z + .32], [c.x - .12, fy + .22, c.z - .38], 75)");
t = t.split("at([c.x, fy + .16, c.z + .22], [c.x - .4, fy - .6, c.z + 4], 60)").join("at([c.x, fy + .3, c.z + .18], [c.x - .35, fy - .45, c.z + 2.4], 62)");
fs.writeFileSync('tools/cabin-shots.mjs', t); console.log('cabin patch 2 applied');
