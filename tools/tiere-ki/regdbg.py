import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
n = sys.argv[1]
reg = np.load(f'out/{n}_reg.npy'); bg = int(np.load(f'out/{n}_bg.npy')[0])
line = np.array(Image.open(f'out/{n}.png'))[..., 3] > 110
rng = np.random.default_rng(3)
cols = rng.integers(140, 255, size=(reg.max() + 1, 3)).astype(np.uint8); cols[bg] = (230, 240, 255)
img = Image.fromarray(cols[reg]); img.paste((30, 30, 30), mask=Image.fromarray((line * 255).astype(np.uint8)))
d = ImageDraw.Draw(img)
dt = ndi.distance_transform_edt(~line)
for r in range(1, reg.max() + 1):
    if r == bg: continue
    m = reg == r
    if m.sum() < 300: continue
    dd = np.where(m, dt, 0); y, x = np.unravel_index(np.argmax(dd), dd.shape)
    d.text((x - 8, y - 8), str(r), fill='black', font_size=34)
img.resize((800, 600)).save(f'out/{n}_reg.png')
