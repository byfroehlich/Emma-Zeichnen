import json, math, sys
from geom import *
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union, nearest_points
from shapely import affinity

BEAN = "#f6a5b3"
BRANCH = "#8d6e63"
LEAF = "#7cc576"


def mir(g):
    return affinity.scale(g, -1, 1, origin=(400, 0))


def mirp(p):
    return (800 - p[0], p[1])


# ---------------------------------------------------------------- body pieces

def front_paws(col, beans=True, dx=0, top=385, arm_w=74, paw=(345, 545, 58, 38), bean_col=BEAN, prefix="arm"):
    px, py, prx, pry = paw
    arm = tube([(290 + dx, top), (px - 9, py - 15)], arm_w).union(ell(px, py, prx, pry))
    parts = []
    for side in (0, 1):
        g = arm if side == 0 else mir(arm)
        parts.append(Part(f"{prefix}{'LR'[side]}", g, col))
        if beans:
            bs = [ell(px, py + 17, 20, 12)] + [circ(px + ox, py + oy, 11.5) for ox, oy in ((-27, -8), (0, -16), (27, -8))]
            for b in bs:
                parts.append(Part("bean", b if side == 0 else mir(b), bean_col, sw=6, tiny=True))
    return parts


def hind_feet(col, beans=True, c=(250, 543), rx=52, ry=42, rotd=-12, bean_col=BEAN):
    cx, cy = c
    foot = ell(cx, cy, rx, ry, rotd)
    parts = []
    for side in (0, 1):
        parts.append(Part(f"foot{'LR'[side]}", foot if side == 0 else mir(foot), col))
    if beans:
        for side in (0, 1):
            bs = [ell(cx, cy + 13, 19, 11)] + [circ(cx + ox, cy + oy, 10.5) for ox, oy in ((-25, -7), (0, -15), (25, -7))]
            for b in bs:
                b = rot(b, rotd, (cx, cy))
                parts.append(Part("bean", b if side == 0 else mir(b), bean_col, sw=6, tiny=True))
    return parts


def body_core(col, belly=None, haunch=False, body=None, haunch_col=None, belly_geom=None):
    body = body or sq(400, 442, 130, 112, 2.3)
    parts = [Part("body", body, col)]
    if haunch:
        h = circ(298, 500, 80).intersection(body)
        parts += [Part("haunchL", h, haunch_col or col), Part("haunchR", mir(h), haunch_col or col)]
    if belly:
        bg = belly_geom or ell(400, 440, 64, 92)
        parts.append(Part("belly", bg.intersection(body), belly))
    return parts


def rings(tail, cuts, width):
    """stripes across a tube: cuts = list of ((x,y), angle_deg)"""
    out = []
    for (x, y), a in cuts:
        band = rot(box(x - width / 2, y - 32, x + width / 2, y + 32), a, (x, y))
        out.append(band.intersection(tail))
    return out


def branch(x0=205, x1=600, y=505, th=36, leaves=True):
    b = rr(box(x0, y - th / 2, x1, y + th / 2), th / 2 - 1)
    parts = [Part("branch", b, BRANCH)]
    if leaves:
        l1 = blob([(x0 + 15, y - 10), (x0 - 20, y - 60), (x0 - 5, y - 110), (x0 + 40, y - 70)])
        l2 = blob([(x1 - 15, y + 5), (x1 + 50, y - 10), (x1 + 85, y - 50), (x1 + 30, y - 55)])
        parts = [Part("leaf", l1, LEAF), Part("leaf", l2, LEAF)] + parts
    return parts


# ---------------------------------------------------------------- head pieces

def tri_ear(p1, tip, p2, r=16):
    return rr(Polygon([p1, tip, p2]).buffer(0), r)


def nose_tri(cx, cy, w=24, h=17):
    return Polygon([(cx - w, cy - h * 0.55), (cx + w, cy - h * 0.55), (cx, cy + h * 0.6)]).buffer(0).buffer(7, join_style=1)


def scallop_ring(cx, cy, rx, ry, n, r, rot0=0):
    cs = []
    for i in range(n):
        t = 2 * math.pi * i / n + rot0
        cs.append(circ(cx + rx * math.cos(t), cy + ry * math.sin(t), r))
    return unary_union(cs + [ell(cx, cy, rx, ry)])


# ---------------------------------------------------------------- assembly

def build(spec):
    """spec: dict with body parts (global), head parts (local), head rotation etc."""
    o = spec["hrot_o"]
    a = spec["hrot"]
    head_parts = []
    for p in spec["head"]:
        p.geom = rot(p.geom, a, o)
        head_parts.append(p)
    parts = spec["body"] + head_parts + spec.get("front", [])
    svg, colors, rep, regions = compose(parts)
    R = lambda p: rotp(p, a, o)
    e = [R(p[:2]) + (p[2],) for p in spec["eyes"]]
    m = R(spec["mouth"][:2])
    ch = [R(p) for p in spec["cheeks"]]
    nz = R(spec["nose"])
    mw = spec["mouth"][2]
    avoid = [(Point(x, y), rr_ + 4) for x, y, rr_ in e]
    eyebox = box(min(e[0][0], e[1][0]), min(e[0][1], e[1][1]) - 40, max(e[0][0], e[1][0]), max(e[0][1], e[1][1]) + 40)
    avoid += [(Point(*c), 22) for c in ch]
    mouth_box = box(m[0] - mw - 10, m[1] - 20, m[0] + mw + 10, m[1] + 40)
    try:
        miss = json.load(open("missing.json")).get(spec["id"], [])
    except Exception:
        miss = []
    for mx, my in miss:
        pt = Point(mx, my)
        best = None
        for p in parts:
            for pc in regions.get(p.name, []):
                d = pc.distance(pt)
                if best is None or d < best[0]:
                    best = (d, p.color)
        if best and best[1] and not any(abs(c["x"] - mx) < 2 and abs(c["y"] - my) < 2 for c in colors):
            colors.append({"x": mx, "y": my, "c": best[1], "_part": "auto"})
    # bump: top of head outline at given local x
    bx = spec["bump"][0]
    bp = R((bx, spec["bump"][1]))
    tgt = [p for p in parts if p.name == spec.get("bump_on", "head")][0].geom
    col = LineString([(bp[0], -50), (bp[0], 650)]).intersection(tgt)
    ys = [c[1] for l in lines(col) for c in l.coords] if not col.is_empty else [bp[1]]
    by = min(ys)
    avoid.append((Point(bp[0], by), spec["bump"][2]))
    spots = []
    for opts in spec["spots"]:
        if isinstance(opts, tuple):
            opts = [opts]
        done = False
        for nm, r, hint in opts:
            cands = []
            for piece in regions.get(nm, []):
                core = piece.buffer(-(r + 12.5))
                for (pt, rad) in avoid:
                    core = core.difference(pt.buffer(rad + r + 2))
                core = core.difference(mouth_box.buffer(r + 2)).difference(eyebox)
                for sp_ in spots:
                    core = core.difference(Point(sp_["x"], sp_["y"]).buffer(2 * max(r, sp_["r"]) + 2))
                if not core.is_empty:
                    cands.append(core)
            if cands:
                q = nearest_points(unary_union(cands), Point(hint))[0]
                spots.append({"x": round(q.x), "y": round(q.y), "r": r, "_in": nm})
                done = True
                break
        if not done:
            rep.append(f"NO SPOT for {opts}")
    wraps = [{"a": {"x": round(w[0][0]), "y": round(w[0][1])}, "b": {"x": round(w[1][0]), "y": round(w[1][1])}} for w in spec["wraps"]]
    sp = spec["splinter"]
    return {
        "id": spec["id"], "name": spec["name"], "svg": svg,
        "eyes": [{"x": round(x), "y": round(y), "r": r} for x, y, r in e],
        "mouth": {"x": round(m[0]), "y": round(m[1]), "w": spec["mouth"][2]},
        "cheeks": [{"x": round(x), "y": round(y)} for x, y in ch],
        "nose": {"x": round(nz[0]), "y": round(nz[1])},
        "spots": spots,
        "bump": {"x": round(bp[0]), "y": round(by), "r": spec["bump"][2]},
        "wraps": wraps,
        "splinter": {"x": sp[0], "y": sp[1], "angle": sp[2]},
        "colors": colors,
        "_report": rep,
    }


HO = (400, 200)
STD_EYES = [(328, 176, 38), (472, 176, 38)]


def std_face(nose_y=240, mouth_y=284, eyes=STD_EYES, cheeks=((306, 268), (494, 268)), w=30):
    return dict(eyes=eyes, mouth=(400, mouth_y, w), cheeks=list(cheeks), nose=(400, nose_y + 13))


# ================================================================ animals

def hund():
    C, M, E = "#e8b07a", "#fff1dc", "#b5764a"
    tail = tube(smooth([(520, 500), (585, 492), (628, 452), (640, 400), (625, 368)], 10), 46, 34)
    body = [Part("tail", tail, C)] + body_core(C, belly=M) + hind_feet(C) + front_paws(C)
    head = sq(400, 195, 172, 146, 2.2)
    earL = blob([(300, 70), (245, 62), (196, 104), (176, 190), (190, 270), (230, 300), (262, 268), (262, 190), (284, 120)])
    muz = ell(400, 282, 84, 64)
    hp = [Part("head", head, C), Part("earL", earL, E), Part("earR", mir(earL), E),
          Part("muzzle", muz, M), Part("nose", nose_tri(400, 240), fill="#222", sw=8, nocolor=True)]
    f = std_face()
    return dict(id="hund", name="Der Hund", body=body, head=hp, hrot=-6, hrot_o=HO, **f,
                spots=[("head", 32, (400, 95)), ("belly", 32, (400, 380)), [("earL", 30, (215, 200)), ("earR", 30, (585, 200))]],
                bump=(400, 0, 32), wraps=[((300, 440), (500, 440)), ((295, 398), (332, 515)), ((330, 345), (470, 345))],
                splinter=(490, 552, -40))


def katze():
    C, S, W, P = "#ffb26b", "#e8893a", "#fff1dc", "#f6b6c4"
    tl = tube(smooth([(525, 515), (610, 520), (665, 470), (668, 395), (640, 350), (604, 360)], 12), 42)
    cuts = [((600, 520), 80), ((650, 490), 50), ((668, 425), 10), ((648, 362), -40)]
    body = [Part("tail", tl, C)] + [Part("ring", r, S) for r in rings(tl, cuts, 30)]
    body += body_core(C, belly=W) + hind_feet(C) + front_paws(C)
    head = sq(400, 198, 170, 142, 2.3)
    earL = tri_ear((236, 160), (250, 28), (352, 82), 18)
    inL = tri_ear((256, 150), (261, 50), (340, 92), 12)
    hp = [Part("earL", earL, C), Part("inL", inL, P), Part("earR", mir(earL), C), Part("inR", mir(inL), P),
          Part("head", head, C), Part("nose", nose_tri(400, 238, 20, 15), fill="#222", sw=8, nocolor=True)]
    f = std_face(nose_y=238, mouth_y=280)
    return dict(id="katze", name="Die Katze", body=body, head=hp, hrot=5, hrot_o=HO, **f,
                spots=[("head", 32, (400, 100)), ("belly", 32, (400, 380)), [("belly", 30, (400, 470)), ("head", 30, (255, 225)), ("head", 30, (545, 225)), ("belly", 30, (400, 470)), ("body", 30, (400, 470))]],
                bump=(400, 0, 32), wraps=[((300, 445), (500, 445)), ((505, 398), (468, 515)), ((330, 345), (470, 345))],
                splinter=(310, 552, -140))


def hase():
    C, P, W = "#ece6f2", "#f6b6c4", "#ffffff"
    tail = circ(604, 466, 54)
    body = [Part("tail", tail, W)] + body_core(C, belly=W, body=sq(400, 470, 140, 112, 2.3)) + hind_feet(C) + front_paws(C)
    head = sq(400, 255, 165, 128, 2.2)
    earL = rot(ell(330, 95, 46, 100), -16, (330, 95))
    inL = rot(ell(330, 105, 24, 72), -16, (330, 105))
    hp = [Part("earL", earL, C), Part("inL", inL, P), Part("earR", mir(earL), C), Part("inR", mir(inL), P),
          Part("head", head, C), Part("nose", ell(400, 290, 17, 12), fill="#222", sw=8, nocolor=True)]
    eyes = [(330, 240, 36), (470, 240, 36)]
    f = dict(eyes=eyes, mouth=(400, 326, 26), cheeks=[(305, 312), (495, 312)], nose=(400, 304))
    return dict(id="hase", name="Der Hase", body=body, head=hp, hrot=-5, hrot_o=(400, 250), **f,
                spots=[("belly", 32, (400, 380)), ("tail", 30, (610, 466)), [("head", 30, (255, 225)), ("head", 30, (545, 225)), ("belly", 30, (400, 470)), ("body", 30, (400, 470))]],
                bump=(400, 0, 30), wraps=[((300, 450), (500, 450)), ((295, 398), (332, 515)), ((330, 345), (470, 345))],
                splinter=(492, 552, -40))


def panda():
    W, K = "#ffffff", "#3b3b3b"
    tail = circ(578, 500, 48)
    body = [Part("tail", tail, W)] + body_core(W, haunch=False, haunch_col=K) + hind_feet(K) + front_paws(K)
    head = sq(400, 196, 172, 150, 2.2)
    earL, earR = circ(262, 82, 54), circ(538, 82, 54)
    pL = rot(ell(322, 186, 56, 64), 28, (322, 186))
    hp = [Part("earL", earL, K), Part("earR", earR, K), Part("head", head, W),
          Part("patchL", pL, K), Part("patchR", mir(pL), K),
          Part("nose", nose_tri(400, 246, 20, 14), fill="#222", sw=8, nocolor=True)]
    f = dict(eyes=[(326, 182, 36), (474, 182, 36)], mouth=(400, 290, 28), cheeks=[(300, 275), (500, 275)], nose=(400, 258))
    return dict(id="panda", name="Der Panda", body=body, head=hp, hrot=-6, hrot_o=HO, **f,
                spots=[("head", 30, (400, 92)), ("body", 32, (400, 380)), [("tail", 30, (590, 500)), ("head", 30, (255, 225)), ("head", 30, (545, 225)), ("belly", 30, (400, 470)), ("body", 30, (400, 470))]],
                bump=(400, 0, 32), wraps=[((300, 445), (500, 445)), ((505, 398), (468, 515)), ((330, 345), (470, 345))],
                splinter=(490, 552, -40))


def baer():
    C, L = "#b07a52", "#e6c39a"
    tail = circ(552, 500, 36)
    body = [Part("tail", tail, C)] + body_core(C, belly=L, belly_geom=ell(400, 445, 66, 86)) + hind_feet(C) + front_paws(C)
    head = sq(400, 200, 172, 144, 2.2)
    earL = circ(268, 84, 56)
    inL = circ(268, 84, 30)
    hp = [Part("earL", earL, C), Part("inL", inL, L), Part("earR", mir(earL), C), Part("inR", mir(inL), L),
          Part("head", head, C), Part("muzzle", ell(400, 280, 84, 66), L),
          Part("nose", ell(400, 242, 24, 15), fill="#222", sw=8, nocolor=True)]
    f = std_face(nose_y=241, mouth_y=286)
    return dict(id="baer", name="Der Bär", body=body, head=hp, hrot=4, hrot_o=HO, **f,
                spots=[("head", 32, (400, 100)), ("belly", 32, (400, 380)), [("belly", 30, (400, 470)), ("head", 30, (255, 225)), ("head", 30, (545, 225)), ("belly", 30, (400, 470)), ("body", 30, (400, 470))]],
                bump=(400, 0, 32), wraps=[((290, 445), (510, 445)), ((295, 398), (332, 515)), ((330, 345), (470, 345))],
                splinter=(490, 552, -40))


def loewe():
    C, MA, L = "#ffc46b", "#d9822b", "#fff1dc"
    tl = tube(smooth([(525, 520), (600, 525), (650, 480), (655, 420)], 10), 26)
    tuft = blob([(655, 430), (622, 410), (618, 360), (650, 325), (690, 355), (690, 405)])
    body = [Part("tail", tl, C), Part("tuft", tuft, MA)] + body_core(C) + hind_feet(C) + front_paws(C)
    mane = scallop_ring(400, 215, 210, 150, 16, 40)
    head = sq(400, 222, 148, 128, 2.2)
    earL = circ(290, 112, 40)
    inL = circ(290, 112, 20)
    hp = [Part("mane", mane, MA), Part("earL", earL, C), Part("inL", inL, L), Part("earR", mir(earL), C), Part("inR", mir(inL), L),
          Part("head", head, C), Part("muzzle", ell(400, 308, 84, 62), L),
          Part("nose", nose_tri(400, 270, 21, 13), fill="#222", sw=8, nocolor=True)]
    f = dict(eyes=[(338, 200, 34), (462, 200, 34)], mouth=(400, 310, 28), cheeks=[(300, 290), (500, 290)], nose=(400, 283))
    return dict(id="loewe", name="Der Löwe", body=body, head=hp, hrot=-5, hrot_o=HO, **f,
                spots=[[("mane", 30, (205, 260)), ("mane", 30, (595, 260))], ("body", 30, (400, 450)), [("head", 30, (400, 140))], [("head", 30, (255, 225)), ("head", 30, (545, 225)), ("belly", 30, (400, 470)), ("body", 30, (400, 470))]],
                bump=(470, 0, 32), bump_on="mane", wraps=[((300, 455), (500, 455)), ((505, 398), (468, 515))],
                splinter=(310, 552, -140))


def tiger():
    C, S, W = "#ff9a3c", "#4a3a32", "#ffffff"
    tl = tube(smooth([(525, 515), (610, 520), (660, 470), (665, 395), (640, 352)], 12), 40)
    cuts = [((598, 521), 80), ((650, 488), 45), ((666, 420), 5), ((650, 368), -30)]
    body = [Part("tail", tl, C)] + [Part("ring", r, S) for r in rings(tl, cuts, 30)]
    core = body_core(C, belly=W)
    bodyg = core[0].geom
    hL = core[1].geom
    stripes = []
    for tri in ([(250, 395), (250, 430), (300, 410)], [(254, 455), (252, 490), (310, 470)]):
        stripes.append(Polygon(tri).buffer(6).intersection(bodyg))
    hst = [Polygon([(230, 520), (238, 548), (285, 520)]).buffer(6).intersection(hL)]
    body += core + [Part("stripe", s, S) for s in stripes] + [Part("stripe", mir(s), S) for s in stripes]
    body += [Part("stripe", s, S) for s in hst] + [Part("stripe", mir(s), S) for s in hst]
    body += hind_feet(C) + front_paws(C)
    head = sq(400, 198, 172, 144, 2.2)
    earL = circ(258, 88, 50)
    inL = circ(258, 88, 26)
    fh = [Polygon([(316, 58), (346, 46), (340, 102)]), Polygon([(484, 58), (454, 46), (460, 102)])]
    ck = [Polygon([(222, 196), (226, 226), (270, 214)]), Polygon([(232, 244), (240, 272), (280, 252)])]
    muz = unary_union([circ(370, 285, 56), circ(430, 285, 56)])
    hp = [Part("earL", earL, C), Part("inL", inL, W), Part("earR", mir(earL), C), Part("inR", mir(inL), W),
          Part("head", head, C)]
    hp += [Part("stripe", g.buffer(5).intersection(head), S) for g in fh]
    hp += [Part("stripe", g.buffer(8).intersection(head), S) for g in ck] + [Part("stripe", mir(g.buffer(8)).intersection(head), S) for g in ck]
    hp += [Part("muzzle", muz, W), Part("nose", nose_tri(400, 240, 22, 15), fill="#222", sw=8, nocolor=True)]
    f = std_face(nose_y=240, mouth_y=286, eyes=[(326, 172, 38), (474, 172, 38)])
    return dict(id="tiger", name="Der Tiger", body=body, head=hp, hrot=5, hrot_o=HO, **f,
                spots=[("belly", 32, (400, 380)), [("head", 30, (400, 108)), ("head", 30, (470, 120)), ("head", 30, (330, 120)), ("head", 30, (262, 125)), ("head", 30, (538, 125)), ("head", 30, (290, 300))], [("head", 30, (255, 225)), ("head", 30, (545, 225)), ("belly", 30, (400, 470)), ("body", 30, (400, 470))]],
                bump=(310, 0, 30), wraps=[((300, 445), (500, 445)), ((295, 398), (332, 515)), ((330, 345), (470, 345))],
                splinter=(490, 552, -40))


def chinchilla():
    C, L, P = "#b9bec7", "#eef0f3", "#f6b6c4"
    tl = unary_union([circ(x, y, r) for x, y, r in [(560, 500, 50), (605, 470, 52), (632, 420, 50), (635, 365, 46), (612, 322, 40)]])
    bodyg = unary_union([sq(400, 460, 145, 120, 2.3)] + [circ(400 + 150 * math.cos(t), 460 + 118 * math.sin(t), 22) for t in [math.pi * (0.95 + 0.1 * i) for i in range(4)] + [math.pi * (0.05 - 0.1 * i) for i in range(4)]])
    body = [Part("tail", tl, C)] + body_core(C, belly=L, body=bodyg) + hind_feet(C) + front_paws(C)
    head = unary_union([sq(400, 215, 168, 136, 2.2)] + [circ(400 + 166 * math.cos(t), 215 + 132 * math.sin(t), 22) for t in [math.pi * (0.15 + 0.12 * i) for i in range(7)]])
    earL = rot(ell(270, 110, 82, 92), -22, (270, 110))
    inL = rot(ell(272, 108, 52, 62), -22, (272, 108))
    hp = [Part("earL", earL, C), Part("inL", inL, P), Part("earR", mir(earL), C), Part("inR", mir(inL), P),
          Part("head", head, C), Part("nose", ell(400, 258, 17, 12), fill="#222", sw=8, nocolor=True)]
    f = dict(eyes=[(330, 205, 40), (470, 205, 40)], mouth=(400, 296, 26), cheeks=[(298, 285), (502, 285)], nose=(400, 271))
    return dict(id="chinchilla", name="Das Chinchilla", body=body, head=hp, hrot=-6, hrot_o=(400, 215), **f,
                spots=[[("inL", 30, (262, 115)), ("inR", 30, (538, 115))], ("belly", 32, (400, 380)), ("tail", 32, (620, 420)), [("head", 30, (400, 130))]],
                bump=(400, 0, 32), wraps=[((300, 450), (500, 450)), ((505, 398), (468, 515)), ((570, 495), (630, 360))],
                splinter=(310, 552, -140))


def giraffe():
    C, S, L, K = "#ffd166", "#c77d3a", "#ffe9b8", "#8d5a3a"
    tl = tube(smooth([(530, 510), (590, 505), (622, 470)], 10), 26)
    tuft = blob([(612, 480), (600, 445), (628, 425), (650, 450), (640, 478)])
    bodyg = sq(400, 470, 140, 112, 2.3)
    neck = rr(box(338, 300, 462, 445), 30)
    core = body_core(C, body=bodyg)
    sp_body = [blob([(268, 410), (292, 395), (312, 415), (300, 440), (272, 438)])]
    sp_neck = [blob([(330, 380), (352, 368), (372, 385), (360, 408), (334, 404)]).intersection(rr(box(338, 300, 462, 445), 30))]
    hoofL = front_paws(C, beans=False, paw=(345, 548, 52, 36))
    paws = []
    for p in hoofL:
        paws.append(p)
    hoofs = [Part("hoof", ell(345, 548, 52, 36).intersection(box(0, 552, 800, 700)), K), Part("hoof", mir(ell(345, 548, 52, 36).intersection(box(0, 552, 800, 700))), K)]
    feet = hind_feet(C, beans=False)
    hfoot = ell(250, 548, 50, 38, -12)
    hh = [Part("hoof", rot(box(180, 552, 330, 620), -12, (250, 548)).intersection(hfoot), K)]
    hh.append(Part("hoof", mir(hh[0].geom), K))
    body = [Part("tail", tl, C), Part("tuft", tuft, K)] + core + [Part("spot", s.intersection(bodyg), S) for s in sp_body] + [Part("spot", mir(s).intersection(bodyg), S) for s in sp_body]
    body += [Part("neck", neck, C)]
    asp = [blob([(292, 425), (312, 416), (326, 436), (314, 458), (294, 452)])]
    csp = blob([(380, 392), (402, 380), (424, 394), (416, 418), (388, 416)])
    body += feet + hh + paws + hoofs + [Part("spot", s, S) for s in asp] + [Part("spot", mir(s), S) for s in asp] + [Part("spot", csp, S)]
    head = sq(400, 205, 158, 136, 2.3)
    ossL = tube([(362, 90), (344, 44)], 34)
    knobL = circ(342, 38, 25)
    earL = rot(ell(220, 136, 64, 36), 18, (220, 136))
    inL = rot(ell(222, 136, 38, 17), 18, (222, 136))
    muz = ell(400, 296, 122, 64)
    hsp = [blob([(276, 96), (298, 84), (316, 100), (306, 122), (282, 120)])]
    hp = [Part("ossL", ossL, C), Part("knobL", knobL, K), Part("ossR", mir(ossL), C), Part("knobR", mir(knobL), K),
          Part("earL", earL, C), Part("inL", inL, "#f6b6c4"), Part("earR", mir(earL), C), Part("inR", mir(inL), "#f6b6c4"),
          Part("head", head, C)] + [Part("spot", s, S) for s in hsp] + [Part("spot", mir(s), S) for s in hsp] + [
          Part("muzzle", muz, L),
          Part("nose", unary_union([ell(372, 268, 10, 8), ell(428, 268, 10, 8)]), fill="#222", sw=6, nocolor=True)]
    f = dict(eyes=[(330, 180, 38), (470, 180, 38)], mouth=(400, 306, 30), cheeks=[(282, 250), (518, 250)], nose=(400, 282))
    return dict(id="giraffe", name="Die Giraffe", body=body, head=hp, hrot=-6, hrot_o=HO, **f,
                spots=[("head", 30, (400, 110)), [("neck", 30, (400, 395)), ("body", 30, (400, 420))], [("head", 30, (255, 225)), ("head", 30, (545, 225)), ("belly", 30, (400, 470)), ("body", 30, (400, 470))], [("muzzle", 30, (320, 305))], [("muzzle", 30, (480, 305))]],
                bump=(300, 0, 30), wraps=[((300, 470), (500, 470)), ((330, 385), (470, 385)), ((505, 398), (468, 515))],
                splinter=(305, 538, -140))


def faultier():
    C, M, F, CL = "#b08968", "#7f5539", "#ead2ac", "#f3e7d3"
    body = body_core(C, belly=F, haunch=False, belly_geom=ell(400, 425, 66, 88))
    feet = hind_feet(C, beans=False, c=(252, 552), rx=50, ry=32, rotd=-10)
    fclaws = []
    for side in (0, 1):
        for ox in (-22, 0, 22):
            cl = tube(smooth([(252 + ox, 570), (252 + ox * 1.2, 590)], 6), 15, 9)
            fclaws.append(Part("claw", cl if side == 0 else mir(cl), CL, sw=6, tiny=True))
    br = branch(y=500)
    arm = tube([(282, 372), (330, 462)], 90).union(ell(338, 478, 54, 38))
    arms = [Part("armL", arm, C), Part("armR", mir(arm), C)]
    claws = []
    for side in (0, 1):
        for ox in (-26, 0, 26):
            cl = tube(smooth([(340 + ox, 500), (342 + ox, 530), (330 + ox, 546)], 6), 17, 9)
            claws.append(Part("claw", cl if side == 0 else mir(cl), CL, sw=6, tiny=True))
    body = body + feet + fclaws + br + arms + claws
    head = sq(400, 200, 170, 146, 2.2)
    face = ell(400, 222, 140, 128)
    mk = blob([(262, 170), (305, 142), (358, 150), (380, 196), (360, 236), (300, 240), (236, 232), (222, 204)])
    hp = [Part("head", head, C), Part("face", face, F), Part("maskL", mk, M), Part("maskR", mir(mk), M),
          Part("nose", ell(400, 244, 26, 16), fill="#222", sw=8, nocolor=True)]
    f = dict(eyes=[(324, 190, 34), (476, 190, 34)], mouth=(400, 290, 30), cheeks=[(306, 270), (494, 270)], nose=(400, 262))
    return dict(id="faultier", name="Das Faultier", body=body, head=hp, hrot=-7, hrot_o=HO, **f,
                spots=[("armL", 30, (305, 400)), ("armR", 30, (495, 400)), [("belly", 30, (400, 405)), ("face", 30, (400, 120))], [("head", 30, (255, 225)), ("head", 30, (545, 225)), ("belly", 30, (400, 470)), ("body", 30, (400, 470))]],
                bump=(470, 0, 30), wraps=[((290, 430), (510, 430)), ((330, 345), (470, 345))],
                splinter=(472, 482, -40))


def koboldmaki():
    C, L, P = "#c9a27a", "#ead2ac", "#f6b6c4"
    tl = tube(smooth([(528, 520), (610, 520), (665, 480), (690, 420), (690, 360), (665, 330)], 12), 22)
    tuft = blob([(668, 340), (640, 330), (628, 290), (660, 270), (690, 300)])
    body = [Part("tail", tl, C), Part("tuft", tuft, C)] + body_core(C, belly=L, body=sq(400, 470, 128, 110, 2.3), belly_geom=ell(400, 450, 55, 70))
    feet = hind_feet(C, beans=False, c=(268, 556), rx=46, ry=28, rotd=-8)
    br = branch(y=505)
    hands = []
    for side in (0, 1):
        arm = tube([(318, 390), (344, 478)], 50)
        palm = ell(346, 485, 36, 28)
        fingers = [tube(smooth([(346 + ox, 490), (346 + ox * 1.3, 520), (346 + ox * 1.4, 538)], 6), 20) for ox in (-24, 0, 24)]
        g = unary_union([arm, palm] + fingers)
        pads = [circ(346 + ox * 1.4, 538, 11.5) for ox in (-24, 0, 24)]
        hands.append(Part("hand", g if side == 0 else mir(g), C))
        for pd in pads:
            hands.append(Part("pad", pd if side == 0 else mir(pd), P, sw=6, tiny=True))
    body = body + feet + br + hands
    head = sq(400, 202, 188, 150, 2.2)
    earL = rot(ell(228, 92, 62, 72), -28, (228, 92))
    inL = rot(ell(230, 94, 38, 48), -28, (230, 94))
    hp = [Part("earL", earL, C), Part("inL", inL, P), Part("earR", mir(earL), C), Part("inR", mir(inL), P),
          Part("head", head, C), Part("nose", ell(400, 264, 13, 9), fill="#222", sw=6, nocolor=True)]
    f = dict(eyes=[(341, 190, 54), (459, 190, 54)], mouth=(400, 302, 24), cheeks=[(270, 284), (530, 284)], nose=(400, 273))
    return dict(id="koboldmaki", name="Der Koboldmaki", body=body, head=hp, hrot=-6, hrot_o=HO, **f,
                spots=[("belly", 30, (400, 430)), [("head", 30, (400, 95))], [("earL", 30, (220, 90)), ("earR", 30, (580, 90))], [("head", 30, (255, 225)), ("head", 30, (545, 225)), ("belly", 30, (400, 470)), ("body", 30, (400, 470))]],
                bump=(400, 0, 30), wraps=[((300, 450), (500, 450)), ((330, 345), (470, 345))],
                splinter=(478, 478, -40))


ALL = [hund, katze, hase, panda, baer, loewe, tiger, chinchilla, giraffe, faultier, koboldmaki]

if __name__ == "__main__":
    out = []
    for fn in ALL:
        a = build(fn())
        for r in a["_report"]:
            print(a["id"], r)
        out.append(a)
    json.dump(out, open("animals.json", "w"), indent=1)
    # TS
    lines_ = ['// Patienten für das Tierarzt-Spiel (viewBox 0 0 800 600). Eigene Zeichnungen, aus einem Generator erzeugt.',
              '// Augen, Mund und Verletzungen zeichnet das Spiel an den Ankerpunkten darüber.',
              'import type { Animal } from "./types";', '', 'export const ANIMALS: Animal[] = [']
    for a in out:
        cols = ", ".join(f'{{ x: {c["x"]}, y: {c["y"]}, c: "{c["c"]}" }}' for c in a["colors"])
        P = lambda p: f'{{ x: {p["x"]}, y: {p["y"]} }}'
        S = lambda p: f'{{ x: {p["x"]}, y: {p["y"]}, r: {p["r"]} }}'
        lines_ += ['  {', f'    id: "{a["id"]}",', f'    name: "{a["name"]}",', f'    svg: `{a["svg"]}`,',
                   f'    eyes: [{S(a["eyes"][0])}, {S(a["eyes"][1])}],',
                   f'    mouth: {{ x: {a["mouth"]["x"]}, y: {a["mouth"]["y"]}, w: {a["mouth"]["w"]} }},',
                   f'    cheeks: [{P(a["cheeks"][0])}, {P(a["cheeks"][1])}],',
                   f'    nose: {P(a["nose"])},',
                   f'    spots: [{", ".join(S(s) for s in a["spots"])}],',
                   f'    bump: {S(a["bump"])},',
                   f'    wraps: [{", ".join("{ a: " + P(w["a"]) + ", b: " + P(w["b"]) + " }" for w in a["wraps"])}],',
                   f'    splinter: {{ x: {a["splinter"]["x"]}, y: {a["splinter"]["y"]}, angle: {a["splinter"]["angle"]} }},',
                   f'    colors: [{cols}],', '  },']
    lines_ += ['];', '']
    open("animals.ts", "w").write("\n".join(lines_))
    print("ok", sum(len(a["svg"]) for a in out))
