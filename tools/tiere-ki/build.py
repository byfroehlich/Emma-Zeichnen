# Baut src/art/animals.ts und public/tiere/*.png aus den aufbereiteten KI-Zeichnungen
import json, shutil, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

repo = sys.argv[1]
H, W = 1200, 1600
ANIMALS = [
  # id, Name, Fellfarbe, {Region-ID: Farbe}
  ('hund', 'Der Hund', '#e8b07a', {3: '#b5764a', 4: '#d9965c'}),
  ('baer', 'Der Bär', '#b07a52', {6: '#e6c39a', 4: '#e6c39a', 5: '#e6c39a', 13: '#9a6844'}),
  ('loewe', 'Der Löwe', '#ffc46b', {2: '#d9822b', 12: '#d9822b', 8: '#ffd89a', 21: '#d9822b', 22: '#d9822b', 25: '#d9822b', 5: '#f6b6c4', 11: '#f6b6c4'}),
  ('tiger', 'Der Tiger', '#ff9a3c', {21: '#fff8ee', 17: '#5a4040', 10: '#f6b6c4', 7: '#f6b6c4', 9: '#4a3a32', 11: '#ffe2c4', 12: '#ffe2c4'}),
  ('chinchilla', 'Das Chinchilla', '#b9bec7', {5: '#f6b6c4', 3: '#f6b6c4', 15: '#a3a9b3'}),
  ('katze', 'Die Katze', '#ffb26b', {5: '#f6b6c4', 3: '#f6b6c4', 10: '#f2994a'}),
  ('hase', 'Der Hase', '#ece6f2', {6: '#f6b6c4', 5: '#f6b6c4', 8: '#f6b6c4', 10: '#ffffff'}),
  ('panda', 'Der Panda', '#ffffff', {7: '#3b3b3b', 8: '#3b3b3b', 2: '#3b3b3b', 4: '#3b3b3b', 5: '#3b3b3b', 6: '#3b3b3b', 15: '#3b3b3b', 16: '#3b3b3b', 17: '#3b3b3b', 21: '#3b3b3b'}),
  ('giraffe', 'Die Giraffe', '#ffd166', {8: '#c77d3a', 9: '#c77d3a', 11: '#c77d3a', 12: '#c77d3a', 13: '#c77d3a', 14: '#c77d3a', 16: '#c77d3a', 17: '#c77d3a', 21: '#c77d3a', 22: '#c77d3a', 26: '#c77d3a', 33: '#c77d3a', 35: '#c77d3a', 37: '#c77d3a', 2: '#e0a95f', 3: '#e0a95f', 7: '#f6b6c4'}),
  ('faultier', 'Das Faultier', '#b08968', {4: '#ead2ac', 5: '#7f5539', 6: '#7f5539'}),
  ('koboldmaki', 'Der Koboldmaki', '#c9a27a', {7: '#8a6a4a', 9: '#8a6a4a', 3: '#f6b6c4'}),
]
order = ['hund', 'katze', 'hase', 'panda', 'baer', 'loewe', 'tiger', 'chinchilla', 'giraffe', 'faultier', 'koboldmaki']
PAD, SOLE = '#f6a5b3', '#fde3cf'

def colors(n, fur, over):
    reg = np.load(f'out/{n}_reg.npy'); bg = int(np.load(f'out/{n}_bg.npy')[0])
    line = np.array(Image.open(f'out/{n}.png'))[..., 3] > 110
    dt = ndi.distance_transform_edt(~line)
    out = []
    for r in range(1, reg.max() + 1):
        if r == bg: continue
        m = reg == r
        area = int(m.sum())
        if area < 250: continue
        dd = np.where(m, dt, 0); y, x = np.unravel_index(np.argmax(dd), dd.shape)
        ys = np.nonzero(m)[0]
        c = over.get(r)
        if c is None:
            if ys.min() > H * 0.72 and area < 2600: c = PAD
            elif ys.min() > H * 0.7 and area < 16000: c = SOLE
            else: c = fur
        out.append(dict(x=round(x / 2, 1), y=round(y / 2, 1), c=c))
    return out

entries = []
for n, name, fur, over in sorted(ANIMALS, key=lambda a: order.index(a[0])):
    m = json.load(open(f'out/{n}.json'))
    shutil.copy(f'out/{n}.png', f'{repo}/public/tiere/{n}.png')
    e = dict(id=n, name=name, svg='', art=f'tiere/{n}.png',
             eyes=[{k: round(v, 1) for k, v in ey.items()} for ey in m['eyes']],
             mouth={k: round(v, 1) for k, v in m['mouth'].items()},
             cheeks=[{k: round(v, 1) for k, v in c.items()} for c in m['cheeks']],
             nose={k: round(v, 1) for k, v in m['nose'].items()},
             **({'noseDrawn': True} if m.get('nose_drawn') else {}),
             spots=m['spots'], bump=m['bump'], wraps=m['wraps'], splinter=m['splinter'],
             colors=colors(n, fur, over))
    entries.append(e)

ts = ['// Patienten im Tierarzt-Spiel. Erzeugt von tools/tiere-ki/build.py – nicht von Hand ändern.',
      '// Zeichnungen: eigene KI-Strichbilder (public/tiere/*.png), Augen/Nase/Mund zeichnet das Spiel animiert.',
      'import type { Animal } from "./types";', '', 'export const ANIMALS: Animal[] = ']
ts.append(json.dumps(entries, ensure_ascii=False, indent=1) + ';')
open(f'{repo}/src/art/animals.ts', 'w').write('\n'.join(ts) + '\n')
print('ok', [e['id'] for e in entries])
