# Cuts Ingrid's run-cycle sheets (raw/open/run-<view>.png: two poses side by side on a transparent background, from codex-imagegen)
# into game frames public/img/open/run-<view>-1.webp and -2.webp. Both frames of a view get the same canvas and the same scale, stand
# on the bottom line, and are centred on the head and shoulders, so only the legs and arms change when the game swaps them.
# python tools/open-frames.py [view ...]
import sys
import numpy as np
from PIL import Image, ImageFilter

OUT_H = 640

def clean(rgba):  # spread the opaque colours under the soft edge, so texture filtering never picks up the dark fringe
    a = np.array(rgba); al = a[..., 3]
    mask = Image.fromarray(((al > 200) * 255).astype('uint8'))
    base = Image.new('RGB', rgba.size, (40, 44, 60)); base.paste(Image.fromarray(a[..., :3]), mask=mask)
    for _ in range(3):
        b2 = base.filter(ImageFilter.MaxFilter(5)); b2.paste(base, mask=mask); base = b2
    return Image.fromarray(np.dstack([np.array(base), al]))

def split(al):  # the widest empty run of columns in the middle half of the sheet
    cols = (al > 40).sum(axis=0) > 2; w = len(cols); best = (0, w // 2, w // 2); run = None
    for x in range(w // 4, 3 * w // 4):
        if not cols[x]:
            run = x if run is None else run
            if x - run + 1 > best[0]: best = (x - run + 1, run, x)
        else: run = None
    if best[0] < 8: raise SystemExit('no gap between the two poses')
    return (best[1] + best[2]) // 2

for view in (sys.argv[1:] or ['back', 'side', 'front']):
    im = Image.open(f'raw/open/run-{view}.png').convert('RGBA'); A = np.array(im); al = A[..., 3]
    print(view, im.size, 'transparent %.0f%%' % ((al < 10).mean() * 100))
    if (al < 10).mean() < .3: raise SystemExit(f'{view}: the sheet has no real transparency (cut it out first: tools/cutout.py)')
    cut = split(al); parts = []
    for x0, x1 in ((0, cut), (cut, im.width)):
        sub = al[:, x0:x1]; ys, xs = np.where(sub > 128)
        # drop specks: keep the columns and rows that belong to the big figure
        l, r, t, b = xs.min() + x0, xs.max() + x0 + 1, ys.min(), ys.max() + 1
        top = al[t:t + int((b - t) * .35), l:r]; cx = l + (np.arange(r - l) * (top > 128).sum(axis=0)).sum() / max(1, (top > 128).sum())
        parts.append(dict(l=l, r=r, t=t, b=b, cx=cx))
    Hm = max(p['b'] - p['t'] for p in parts) + 8; half = max(max(p['cx'] - p['l'], p['r'] - p['cx']) for p in parts) + 6
    scale = OUT_H / Hm
    for i, p in enumerate(parts):
        canvas = Image.new('RGBA', (int(round(half * 2)), Hm), (0, 0, 0, 0))
        fig = im.crop((p['l'], p['t'], p['r'], p['b']))
        # each pose stands with its own lower foot on the bottom line (every pose of a run has a foot down), centred on its head and shoulders
        canvas.paste(fig, (int(round(half - (p['cx'] - p['l']))), Hm - (p['b'] - p['t'])))
        out = clean(canvas).resize((int(round(canvas.width * scale)), OUT_H), Image.LANCZOS)
        out.save(f'public/img/open/run-{view}-{i + 1}.webp', quality=88, method=6)
        print(f'  frame {i + 1}: {out.size}, figure height {(p["b"] - p["t"]) * scale:.0f}px of {OUT_H}')
