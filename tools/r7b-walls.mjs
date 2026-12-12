// node tools/r7b-walls.mjs : the wall part (below the eaves, above the snow) of the owner's R15 side and back pictures
// -> public/img/look/walls/<kind>_<side|back>.webp, for the house boxes' side and back faces (the roofs and gable tops are separate meshes)
import sharp from 'sharp';
const G = 'assets-in/handoff-2026-11-24/generated/R15_', O = 'public/img/look/walls/';
// left, top, right, bottom in the 887 px pictures (read off the contact sheet, inset a little)
const C = {
  cafe_side: [156, 404, 732, 812], cafe_back: [66, 368, 846, 818], church_side: [190, 598, 698, 838], church_back: [184, 598, 756, 838],
  gondola_side: [96, 420, 776, 800], gondola_back: [96, 360, 790, 800], redcottage_side: [220, 352, 680, 770], redcottage_back: [82, 362, 806, 770],
  whitecottage_side: [82, 348, 584, 792], whitecottage_back: [66, 332, 820, 788], residence_side: [190, 274, 658, 778], residence_back: [42, 280, 836, 778],
};
for (const [k, [l, t, r, b]] of Object.entries(C)) { const w = r - l, h = b - t;
  const o = await sharp(G + k + '.png').extract({ left: l, top: t, width: w, height: h }).resize(512, Math.round(512 * h / w / 64) * 64 || 256, { fit: 'fill' }).webp({ quality: 82 }).toFile(O + k + '.webp'); console.log(k, o.width, o.height); }
