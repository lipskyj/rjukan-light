# before/after close-ups: builds the pre-model world (_pre-glb-world.js) and the current one, same camera views
cd /c/Dev/rjukan-light
cp src/world.js _cur-world.js
cp _pre-glb-world.js src/world.js; npx vite build > /dev/null; node tools/deploy-prep.mjs > /dev/null; node tools/obj-shots.mjs before
cp _cur-world.js src/world.js; npx vite build > /dev/null; node tools/deploy-prep.mjs > /dev/null; node tools/obj-shots.mjs after
python -c "
from PIL import Image
for t in ['before','after']:
  ims=[Image.open('qa-out/obj_%s_%s.png'%(t,k)).resize((480,300)) for k in ['cabin','mirrors','crystal','lamp']]
  s=Image.new('RGB',(960,600)); [s.paste(im,((i%2)*480,(i//2)*300)) for i,im in enumerate(ims)]; s.save('qa-out/obj_%s.png'%t)"
