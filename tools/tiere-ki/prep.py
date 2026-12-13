# KI-Strichzeichnung -> transparentes Linienbild 1600x1200 ohne Augen/Mund + Ankerpunkte (viewBox 800x600)
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

W, H = 1600, 1200
name, out_dir = sys.argv[1], sys.argv[2]

src = Image.open(f'raw/{name}.png').convert('L')
sw, sh = src.size
scale = min(W / sw, H / sh)
im = src.resize((round(sw * scale), round(sh * scale)), Image.LANCZOS)
canvas = Image.new('L', (W, H), 255)
canvas.paste(im, ((W - im.width) // 2, (H - im.height) // 2))
a = np.array(canvas).astype(np.int32)

line = a < 140
lab, n = ndi.label(line, structure=np.ones((3, 3)))
objs = ndi.find_objects(lab)
areas = ndi.sum(np.ones_like(lab), lab, index=range(1, n + 1))
main = int(np.argmax(areas)) + 1

# Augen: die zwei größten gefüllten Teile in der oberen Hälfte
cand = []
for i, sl in enumerate(objs, 1):
    if i == main: continue
    ys, xs = sl
    h, w = ys.stop - ys.start, xs.stop - xs.start
    fill = areas[i - 1] / (h * w)
    if ys.stop < H * 0.6 and areas[i - 1] > 3000 and fill > 0.45:
        cand.append((areas[i - 1], i))
cand.sort(reverse=True)
eye_ids = [i for _, i in cand[:2]]
eyes = []
for i in eye_ids:
    ys, xs = objs[i - 1]
    eyes.append(dict(x=(xs.start + xs.stop) / 4, y=(ys.start + ys.stop) / 4, rx=(xs.stop - xs.start) / 4, ry=(ys.stop - ys.start) / 4))
eyes.sort(key=lambda e: e['x'])
ex = (eyes[0]['x'] + eyes[1]['x']) / 2
ey = max(e['y'] + e['ry'] for e in eyes)

# Nase+Mund: Teil zwischen/unter den Augen
best = None
for i, sl in enumerate(objs, 1):
    if i in eye_ids or i == main: continue
    ys, xs = sl
    cx, cy = (xs.start + xs.stop) / 4, (ys.start + ys.stop) / 4
    bh, bw = ys.stop - ys.start, xs.stop - xs.start
    if abs(cx - ex) < 60 and ey - 40 < cy < ey + 80 and 800 < areas[i - 1] < 8000 and bh < 220 and bw < 260:
        if best is None or areas[i - 1] > areas[best - 1]: best = i
# Von Hand: wenn Nase/Mund an einer Linie hängen (Tiger), Mund-Rechteck löschen, Nase bleibt gezeichnet
MANUAL = {'tiger': dict(erase=(885, 492, 1055, 575), nose=dict(x=482, y=235), mouth=dict(x=485, y=263, w=30), nose_drawn=True)}
man = MANUAL.get(name)
nose_drawn = False
if man:
    best = None
    x0, y0, x1, y1 = man['erase']
    nm_box = dict(x0=x0 / 2, x1=x1 / 2, y0=y0 / 2 - 30, y1=y1 / 2)
    nose, mouth, nose_drawn = man['nose'], man['mouth'], man['nose_drawn']
else:
    nm = objs[best - 1]
    ys, xs = nm
    nm_box = dict(x0=xs.start / 2, x1=xs.stop / 2, y0=ys.start / 2, y1=ys.stop / 2)
    hgt = nm_box['y1'] - nm_box['y0']
    nose = dict(x=(nm_box['x0'] + nm_box['x1']) / 2, y=nm_box['y0'] + hgt * 0.28)
    mouth = dict(x=nose['x'], y=nm_box['y0'] + hgt * 0.78, w=min(34, max(22, (nm_box['x1'] - nm_box['x0']) * 0.42)))

# Augen, Nase und Mund ausradieren (mit Rand gegen Kantenreste): alle kleinen Teile in der Gesichtszone
face_ids = list(eye_ids) + ([best] if best else [])
fx0 = min(e['x'] - e['rx'] for e in eyes) * 2 + 20; fx1 = max(e['x'] + e['rx'] for e in eyes) * 2 - 20
fy0 = min(e['y'] for e in eyes) * 2; fy1 = (nm_box['y1'] + 25) * 2
for i, sl in enumerate(objs, 1):
    if i == main or i in face_ids: continue
    ys, xs = sl
    cx, cy = (xs.start + xs.stop) / 2, (ys.start + ys.stop) / 2
    # Ringe um die Augen (Panda-Flecken, Koboldmaki) bleiben stehen
    ring = any(xs.start < e['x'] * 2 < xs.stop and ys.start < e['y'] * 2 < ys.stop for e in eyes)
    if fx0 < cx < fx1 and fy0 < cy < fy1 and areas[i - 1] < 6000 and not ring: face_ids.append(i)
erase = np.isin(lab, face_ids)
erase = ndi.binary_dilation(erase, iterations=4)
if man:
    x0, y0, x1, y1 = man['erase']; erase[y0:y1, x0:x1] = True
a[erase] = 255

# Offene Strichenden verlängern, damit Ohren, Beine, Hals eigene Flächen werden
from skimage.morphology import skeletonize
lm = a < 140
sk = skeletonize(lm)
nb = ndi.convolve(sk.astype(np.uint8), np.ones((3, 3), np.uint8), mode='constant') - sk
ends = np.argwhere(sk & (nb == 1))
dtl = ndi.distance_transform_edt(lm)
added = 0
for (y, x) in ends:
    # 25 Schritte zurück auf dem Skelett
    path = [(y, x)]; prev = None; cur = (y, x)
    for _ in range(25):
        nxt = None
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                q = (cur[0] + dy, cur[1] + dx)
                if (dy or dx) and 0 <= q[0] < H and 0 <= q[1] < W and sk[q] and q != prev and q not in path:
                    nxt = q
        if nxt is None: break
        prev, cur = cur, nxt; path.append(cur)
    if len(path) < 12: continue
    vy, vx = y - path[-1][0], x - path[-1][1]
    L = math.hypot(vy, vx) or 1; vy /= L; vx /= L
    own = set(path)
    width = max(4, max(dtl[p] for p in path) * 2)
    hit = None
    for t in range(4, 90):
        qy, qx = int(round(y + vy * t)), int(round(x + vx * t))
        if not (0 <= qy < H and 0 <= qx < W): break
        if lm[qy, qx] and min(abs(qy - py) + abs(qx - px) for py, px in path) > width + 4:
            hit = (qy, qx, t); break
    if hit and hit[2] > 3:
        img = Image.fromarray(a.astype(np.uint8)); dr = ImageDraw.Draw(img)
        dr.line([x, y, hit[1], hit[0]], fill=30, width=int(width)); a = np.array(img).astype(np.int32); added += 1
print('Lücken geschlossen:', added)

# Linienbild: Alpha = Dunkelheit
alpha = np.clip((255 - a) * 1.25, 0, 255).astype(np.uint8)
alpha[alpha < 24] = 0
rgba = np.zeros((H, W, 4), np.uint8)
rgba[..., 0:3] = 34
rgba[..., 3] = alpha
Image.fromarray(rgba, 'RGBA').save(f'{out_dir}/{name}.png', optimize=True)

# Flächen
barrier = alpha > 110
reg, nreg = ndi.label(~barrier)
bg = reg[2, 2]
head = reg[int(ex * 0 + (eyes[0]['y'] + eyes[1]['y'])), int(ex * 2)]  # Punkt zwischen den Augen
face_ok = head != bg
dt = ndi.distance_transform_edt(~barrier)

def region_at(x, y): return reg[int(y * 2), int(x * 2)]

# Bäckchen: unter/außen an den Augen
cheeks = []
for e, side in ((eyes[0], -1), (eyes[1], 1)):
    cheeks.append(dict(x=e['x'] + side * e['rx'] * 0.55, y=e['y'] + e['ry'] * 1.45))

# Beule: oberster Punkt der Kopffläche über der Gesichtsmitte
col = reg[:, int(ex * 2)]
top = int(np.argmax(col == head))
bump = dict(x=ex, y=top / 2, r=32)

# Freie Stellen: Maxima im Abstandsbild, weg von Gesicht
avoid = [(e['x'], e['y'], max(e['rx'], e['ry']) + 30) for e in eyes] + [(mouth['x'], mouth['y'], 50), (nose['x'], nose['y'], 30)] + [(c['x'], c['y'], 35) for c in cheeks]
spots = []
d2 = dt.copy(); d2[reg == bg] = 0
for _ in range(40):
    yx = np.unravel_index(np.argmax(d2), d2.shape)
    r = d2[yx] / 2
    if r < 32: break
    x, y = yx[1] / 2, yx[0] / 2
    rr = min(38, r - 6)
    ok = all(math.hypot(x - ax, y - ay) > ar + rr for ax, ay, ar in avoid) and all(math.hypot(x - s['x'], y - s['y']) > 2 * rr + 20 for s in spots)
    if ok: spots.append(dict(x=round(x), y=round(y), r=round(rr)))
    yy, xx = np.ogrid[:H, :W]
    d2[(yy - yx[0]) ** 2 + (xx - yx[1]) ** 2 < ((rr * 2 + 24) * 2) ** 2] = 0
    if len(spots) >= 4: break

# Verbände: waagrechte Strecken durch große Flächen unterhalb des Kopfes, ganz innen
wraps = []
for frac in (0.6, 0.7, 0.8):
    y = int(H * frac)
    row = (reg[y] != bg) & ~barrier[y]
    # längstes zusammenhängendes Stück innerhalb der Figur (darf Linien kreuzen, nicht Hintergrund)
    inside = reg[y] != bg
    best_run, run_start = (0, 0, 0), None
    for x in range(W):
        if inside[x] and run_start is None: run_start = x
        if (not inside[x] or x == W - 1) and run_start is not None:
            L = x - run_start
            if L > best_run[0]: best_run = (L, run_start, x)
            run_start = None
    L, x0, x1 = best_run
    if L / 2 > 150:
        m = (x0 + x1) / 4; half = min(125, L / 4 - 28)
        wraps.append(dict(a=dict(x=round(m - half), y=y // 2), b=dict(x=round(m + half), y=y // 2 + (10 if frac > 0.5 else -6))))
wraps = wraps[:3]

# Splitter: auf einer großen Pfotenballen-Fläche unten
sp = None
for i, sl in enumerate(objs, 1):
    ys, xs = sl
    if ys.start > H * 0.75 and 1300 < areas[i - 1] < 2500:
        sp = dict(x=round((xs.start + xs.stop) / 4), y=round(ys.start / 2 - 6), angle=-70)
        break

np.save(f'{out_dir}/{name}_reg.npy', reg.astype(np.int16)); np.save(f'{out_dir}/{name}_bg.npy', np.array([bg]))
meta = dict(eyes=eyes, nose=nose, nose_drawn=nose_drawn, mouth=mouth, cheeks=cheeks, bump=bump, spots=spots, wraps=wraps, splinter=sp, regions=int(nreg), face_closed=bool(face_ok))
json.dump(meta, open(f'{out_dir}/{name}.json', 'w'), indent=1, default=float)

# Debug-Bild
dbg = Image.new('RGB', (W, H), 'white')
rng = np.random.default_rng(1)
cols = rng.integers(120, 255, size=(nreg + 1, 3)).astype(np.uint8); cols[bg] = (215, 235, 255)
dbg = Image.fromarray(cols[reg]); dbg.paste((40, 40, 40), mask=Image.fromarray((barrier * 255).astype(np.uint8)))
d = ImageDraw.Draw(dbg)
S = lambda v: v * 2
for e in eyes: d.ellipse([S(e['x'] - e['rx']), S(e['y'] - e['ry']), S(e['x'] + e['rx']), S(e['y'] + e['ry'])], outline='blue', width=4)
d.ellipse([S(nose['x']) - 10, S(nose['y']) - 10, S(nose['x']) + 10, S(nose['y']) + 10], fill='blue')
d.rectangle([S(mouth['x'] - mouth['w']), S(mouth['y'] - 10), S(mouth['x'] + mouth['w']), S(mouth['y'] + 20)], outline='blue', width=4)
for c in cheeks: d.ellipse([S(c['x']) - 30, S(c['y']) - 18, S(c['x']) + 30, S(c['y']) + 18], outline='magenta', width=4)
d.ellipse([S(bump['x'] - 32), S(bump['y'] - 32), S(bump['x'] + 32), S(bump['y'] + 32)], outline='orange', width=6)
for s in spots: d.ellipse([S(s['x'] - s['r']), S(s['y'] - s['r']), S(s['x'] + s['r']), S(s['y'] + s['r'])], outline='red', width=6)
for w_ in wraps: d.line([S(w_['a']['x']), S(w_['a']['y']), S(w_['b']['x']), S(w_['b']['y'])], fill=(200, 150, 80), width=60)
if sp: d.ellipse([S(sp['x']) - 12, S(sp['y']) - 12, S(sp['x']) + 12, S(sp['y']) + 12], fill='green')
dbg.resize((800, 600)).save(f'{out_dir}/{name}_dbg.png')
print(name, json.dumps(dict(eyes=len(eyes), spots=len(spots), wraps=len(wraps), splinter=bool(sp), face_closed=bool(face_ok), regions=int(nreg))))
