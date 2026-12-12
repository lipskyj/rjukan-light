// one-off: wire look.html?cabin=1 to the cabin QA scenario
const fs = require('fs'); let t = fs.readFileSync('src/look.js', 'utf8');
if (!t.includes('cabin-qa')) {
  t = t.replace("import { bakeAll } from './tex3d.js';", "import { bakeAll } from './tex3d.js';\nimport { cabinQA } from './look/cabin-qa.js'; /* ?cabin=1: the cable-car interior scenario (QA only, 2026-12-01) */");
  t = t.replace("window.LOOK = {", "if (location.search.includes('cabin')) cabinQA(world, +(new URLSearchParams(location.search).get('ih')) || .17);\nwindow.LOOK = {");
  fs.writeFileSync('src/look.js', t); console.log('look.js: cabin flag added');
} else console.log('look.js: already patched');
