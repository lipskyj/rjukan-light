import sharp from 'sharp';
const [,, out, ...ins] = process.argv;
// contact sheet: each 480 wide, 2 columns
const W=480; const tiles=[];
for (const f of ins){ const b=await sharp(f).resize(W).flatten({background:'#ff00ff'}).png().toBuffer(); const m=await sharp(b).metadata(); tiles.push({b,h:m.height}); }
const cols=2; let rows=[]; for(let i=0;i<tiles.length;i+=cols) rows.push(tiles.slice(i,i+cols));
const H=rows.reduce((a,r)=>a+Math.max(...r.map(t=>t.h)),0);
const comp=[]; let y=0; for(const r of rows){ r.forEach((t,j)=>comp.push({input:t.b,left:j*W,top:y})); y+=Math.max(...r.map(t=>t.h)); }
await sharp({create:{width:W*cols,height:H,channels:3,background:'#000'}}).composite(comp).png().toFile(out);
