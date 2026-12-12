// The art-director tuner: the NEW Rjukan world with the slider panel (published as its own Artifact page with db)
import { World } from './world.js';
import { Cam } from './cam.js';
import { adPanel } from './adpanel.js';
const el = document.getElementById('gl');
const low = matchMedia('(max-width: 640px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
const world = new World(el, { low }); const cam = new Cam(world, el); world.setMoon(-45, 42);
adPanel(world, cam);
