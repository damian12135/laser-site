"""Рисува леда на Антарктида за глобуса: static/img/ice.webp (целият континент) и ice-base.webp (Южните Шетландски острови).

Пуска се ръчно, веднъж: python3 tools/antarctica.py ПАПКА   (иска numpy, scipy, pillow)
В ПАПКА трябва да са ne_10m_land, ne_10m_minor_islands и ne_10m_antarctic_ice_shelves_polys (.geojson, Natural Earth).
Релефът се тегли от Terrain Tiles на AWS (ETOPO1, NOAA). Плаващият лед е рисуван, не е измерен.
"""
import sys, json, math, io, urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt, zoom

NE = Path(sys.argv[1]); OUT = Path(__file__).parent.parent / 'static/img'; N = 2048
rad = np.radians

def at(la, lo):
    la, lo = rad(la), rad(lo)
    return np.stack([np.cos(la) * np.sin(lo), np.sin(la), np.cos(la) * np.cos(lo)], -1)

def frame(la, lo):  # същата рамка като в globe.js: изток, север
    c = at(la, lo); e = np.cross([0, 1, 0], c); e = e / np.linalg.norm(e); return c, e, np.cross(c, e)

def tile(z, x, y):
    f = NE / f'{z}-{x}-{y}.png'
    if not f.exists():
        f.write_bytes(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', timeout=60).read())
    a = np.asarray(Image.open(f).convert('RGB')).astype(float)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def relief(la, lo, z):
    n = 2 ** z; X = (lo + 180) / 360 * n; q = np.clip(la, -85.0, 85); Y = (1 - np.arcsinh(np.tan(rad(q))) / math.pi) / 2 * n
    X = np.clip(X, 0, n - 1e-6); Y = np.clip(Y, 0, n - 1e-6)
    x0, x1, y0, y1 = int(X.min()), int(X.max()), int(Y.min()), int(Y.max())
    todo = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    with ThreadPoolExecutor(16) as ex: got = list(ex.map(lambda c: tile(z, *c), todo))
    big = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
    for (x, y), a in zip(todo, got): big[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a
    return map_coordinates(big, [(Y - y0) * 256 - .5, (X - x0) * 256 - .5], order=1, mode='nearest')

def noise(n, cells, rng, oct=5):
    o = np.zeros((n, n)); amp = 1; tot = 0
    for i in range(oct):
        c = cells * 2 ** i + 3; g = rng.random((c, c)); o += amp * map_coordinates(g, np.meshgrid(np.linspace(0, c - 2, n), np.linspace(0, c - 2, n), indexing='ij'), order=3, mode='nearest'); tot += amp; amp *= .55
    return o / tot

def polygons(name, la_max):
    for f in json.load(open(NE / f'{name}.geojson'))['features']:
        g = f['geometry']
        for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
            a = np.array(poly[0])
            if a[:, 1].min() < la_max: yield [np.array(r) for r in poly]

def bake(out, c, R, z, seed, edge):
    c, e, n = c; S = math.sin(rad(R)); rng = np.random.default_rng(seed)
    v, u = np.meshgrid(np.linspace(1, -1, N), np.linspace(-1, 1, N), indexing='ij'); r2 = (u * u + v * v) * S * S
    p = e * (u * S)[..., None] + n * (v * S)[..., None] + c * np.sqrt(np.clip(1 - r2, 0, 1))[..., None]
    la = np.degrees(np.arcsin(np.clip(p[..., 1], -1, 1))); lo = np.degrees(np.arctan2(p[..., 0], p[..., 2]))
    h = relief(la, lo, z)
    def mask(name, la_max=-55):
        im = Image.new('L', (N * 2, N * 2)); d = ImageDraw.Draw(im)
        for poly in polygons(name, la_max):
            for i, ring in enumerate(poly):
                # изкуственият ръб по 180° и по -90° се сгъстява, за да легне правилно в проекцията
                q = np.concatenate([np.linspace(a, b, max(2, int(np.abs(b - a).max() / 1.0) + 1))[:-1] for a, b in zip(ring[:-1], ring[1:])])
                w = at(q[:, 1], q[:, 0]); k = w @ c > .2
                if k.sum() < 3: continue
                xy = np.stack([(w @ e / S + 1) * N, (1 - w @ n / S) * N], -1)[k]
                d.polygon([tuple(t) for t in xy], fill=0 if i else 255)
        return np.asarray(im.resize((N, N), Image.BOX)).astype(float) / 255
    land = np.maximum(mask('ne_10m_land'), mask('ne_10m_minor_islands')) * (la < -60); shelf = mask('ne_10m_antarctic_ice_shelves_polys')
    ice = np.maximum(land, shelf); km = 2 * S * 6371 / N  # км на пиксел
    print(out, 'км/пиксел', round(km, 2), 'релеф', h.min().round(), h.max().round())
    pole = np.clip((la + 85.05) / -.6, 0, 1) if la.min() < -85 else 0
    if la.min() < -85:  # над 85° юг няма плочки: платото е почти равно
        h = h * (1 - pole) + gaussian_filter(h, 60) * pole
    hh = np.where(land > .3, np.clip(h, 5, None), np.where(shelf > .3, 45, 0))
    hh = gaussian_filter(hh, .8) + ice * (noise(N, 60, rng, 5) - .5) * 260 * (edge ** .5)
    # светлина ниско над хоризонта, от северозапад
    gy, gx = np.gradient(hh, km * 1000); ex = 26 * edge
    nx, ny, nz = -gx * ex, gy * ex, np.ones_like(gx); l = np.sqrt(nx * nx + ny * ny + 1)
    L = np.array([-.62, .50, .60]); L = L / np.linalg.norm(L); lit = np.clip((nx * L[0] + ny * L[1] + nz * L[2]) / l, 0, 1)
    k = np.clip((lit - .10) / .56, 0, 1)[..., None]
    snow = np.array([.17, .30, .50]) * (1 - k) + np.array([.95, .97, 1.0]) * k
    snow = snow * (.90 + .10 * noise(N, 8, rng, 4))[..., None]
    rock = np.clip((np.hypot(gx, gy) * ex - 2.6) / 2.5, 0, 1)[..., None] * (land > .5)[..., None] * .55
    snow = snow * (1 - rock) + np.array([.16, .18, .23]) * rock
    # морето: плаващ лед, най-гъст до брега, и светла ивица плитка вода
    dist = distance_transform_edt(ice < .5) * km
    f = noise(N, 26, rng, 3); c1 = noise(N, 150, rng, 4); c2 = noise(N, 340 if edge < 1 else 260, rng, 2)
    dens = np.exp(-dist / 420) * .75 - np.exp(-dist / (60 if edge == 1 else 22)) * .75 + (f - .5) * 1.8 - .5
    crack = np.abs(c1 - .5) * 2
    floe = np.clip((dens - .28 * (1 - np.clip(crack * 7, 0, 1)) - (c2 - .5) * 1.1) * 6, 0, 1)
    floe = floe * (ice < .5); fc = np.array([.50, .64, .80]) * (.7 + .5 * c2)[..., None]
    shallow = np.exp(-dist / (22 if edge < 1 else 45)) * .5
    a_sea = np.maximum(floe * .7, shallow); w = (floe * .7 / np.maximum(a_sea, 1e-3))[..., None].clip(0, 1)
    sea = fc * w + np.array([.07, .26, .40]) * (1 - w)
    i = ice[..., None]; rgb = np.clip(snow * i + sea * (1 - i), 0, 1); al = np.maximum(ice, a_sea * (1 - ice))
    rr = np.sqrt(u * u + v * v); al = al * np.clip((1 - rr) / (.10 if edge == 1 else .28), 0, 1)
    im = Image.fromarray(np.dstack([rgb * 255, al * 255]).round().astype('uint8'), 'RGBA')
    im.save(OUT / out, quality=68, alpha_quality=60, method=6); print((OUT / out).stat().st_size // 1024, 'KB')
    bg = Image.new('RGBA', im.size, (5, 12, 30, 255)); bg.alpha_composite(im); bg.convert('RGB').save(NE / (out + '.jpg'))

bake('ice.webp', (np.array([0., -1, 0]), np.array([1., 0, 0]), np.array([0., 0, 1])), 36, 4, 3, 1)
bake('ice-base.webp', frame(-65, -61), 9, 6, 5, .3)
