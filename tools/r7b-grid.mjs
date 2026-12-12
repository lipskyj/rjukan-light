// node grid.mjs out.png cols cellW file1 file2 ...
import sharp from 'sharp';
const [out, cols, cw, ...fs] = process.argv.slice(2); const C=+cols, W=+cw, H=Math.round(W*9/16);
const tiles = await Promise.all(fs.map(f=>sharp(f).resize(W,H,{fit:'cover'}).png().toBuffer()));
const rows = Math.ceil(fs.length/C);
await sharp({create:{width:C*W,height:rows*H,channels:3,background:'#000'}}).composite(tiles.map((b,i)=>({input:b,left:(i%C)*W,top:Math.floor(i/C)*H}))).png().toFile(out);
console.log('ok', out);
