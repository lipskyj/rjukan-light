# Cut ChatGPT pictures into game pieces: remove the sky (facades) or the grey studio wall (people) by flood-fill from the edges.
import sys
from collections import deque
from PIL import Image, ImageFilter
TOL = 7
def cut(src, out, kind, crop_bottom=None, maxw=1024):
    im = Image.open(src).convert('RGBA')
    if crop_bottom: im = im.crop((0, 0, im.width, int(im.height * crop_bottom)))
    w, h = im.size; px = im.load()
    def bg(p):
        r, g, b, a = p
        if kind == 'sky': return b > 140 and b >= g and b >= r
        return abs(r - g) < 14 and abs(g - b) < 16 and 140 < (r + g + b) / 3 < 225
    mask = Image.new('L', (w, h), 255); mp = mask.load(); seen = bytearray(w * h); q = deque()
    starts = [(x, 0) for x in range(w)] + [(0, y) for y in range(int(h * .8))] + [(w - 1, y) for y in range(int(h * .8))]
    if kind == 'person': starts += [(x, h - 1) for x in range(w)]
    for x, y in starts:
        if bg(px[x, y]) and not seen[y * w + x]: seen[y * w + x] = 1; q.append((x, y))
    while q:
        x, y = q.popleft(); mp[x, y] = 0
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and bg(px[nx, ny]) and (kind != 'sky' or sum(abs(a - b) for a, b in zip(px[x, y][:3], px[nx, ny][:3])) < TOL):
                seen[ny * w + nx] = 1; q.append((nx, ny))
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    im.putalpha(mask)
    bbox = mask.point(lambda v: 255 if v > 40 else 0).getbbox(); im = im.crop(bbox)
    if im.width > maxw: im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    if im.height > maxw: im = im.resize((round(im.width * maxw / im.height), maxw), Image.LANCZOS)
    im.save(out, 'WEBP', quality=84); print(out, im.size)
D = 'C:/Users/User/Downloads/'
cut(D + 'Snowy Nordic Café at Dusk.png', 'public/img/v02/cafe.webp', 'sky', crop_bottom=0.885)
cut(D + 'Snowy Alpine Gondola Station.png', 'public/img/v02/station.webp', 'sky', crop_bottom=0.885)
cut(D + 'Elderly Lantern Keeper in Winter Attire.png', 'public/img/v02/grandpa.webp', 'person', maxw=900)
