"""Geometry helpers + part compositor for the animal line art."""
import math
from shapely.geometry import Polygon, LineString, Point, MultiLineString, MultiPolygon, GeometryCollection
from shapely.ops import unary_union, linemerge, polylabel
from shapely import affinity


def ell(cx, cy, rx, ry, rot=0, n=160):
    pts = [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]
    p = Polygon(pts)
    return affinity.rotate(p, rot, origin=(cx, cy)) if rot else p


def circ(cx, cy, r, n=120):
    return ell(cx, cy, r, r, 0, n)


def sq(cx, cy, rx, ry, p=2.4, rot=0, n=200):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        x = cx + rx * math.copysign(abs(c) ** (2 / p), c)
        y = cy + ry * math.copysign(abs(s) ** (2 / p), s)
        pts.append((x, y))
    poly = Polygon(pts)
    return affinity.rotate(poly, rot, origin=(cx, cy)) if rot else poly


def bez(*segs, n=24):
    """Polyline from a chain of cubic beziers given as flat point list p0,c1,c2,p1,c1,c2,p2..."""
    pts = list(segs)
    out = [pts[0]]
    i = 0
    while i + 3 < len(pts):
        p0, c1, c2, p1 = pts[i:i + 4]
        for k in range(1, n + 1):
            t = k / n
            mt = 1 - t
            x = mt ** 3 * p0[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t ** 3 * p1[0]
            y = mt ** 3 * p0[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t ** 3 * p1[1]
            out.append((x, y))
        i += 3
    return out


def smooth(pts, n=12, closed=False):
    """Catmull-Rom through points."""
    P = list(pts)
    if closed:
        P = [P[-1]] + P + [P[0], P[1]]
    else:
        P = [P[0]] + P + [P[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            out.append((x, y))
    if not closed:
        out.append(P[-2])
    return out


def blob(pts, n=12):
    return Polygon(smooth(pts, n, closed=True)).buffer(0)


def tube(pts, w0, w1=None):
    """Tube along polyline with width tapering w0 -> w1."""
    if w1 is None:
        return LineString(pts).buffer(w0 / 2, resolution=24)
    L = len(pts)
    parts = []
    for i in range(L - 1):
        t = i / max(1, L - 2)
        w = w0 + (w1 - w0) * t
        parts.append(LineString([pts[i], pts[i + 1]]).buffer(w / 2, resolution=24))
    return unary_union(parts)


def rr(geom, r):
    """round corners"""
    return geom.buffer(-r, join_style=1).buffer(r, join_style=1)


def rot(g, a, o):
    return affinity.rotate(g, a, origin=o)


def rotp(p, a, o):
    a = math.radians(a)
    x, y = p[0] - o[0], p[1] - o[1]
    return (o[0] + x * math.cos(a) - y * math.sin(a), o[1] + x * math.sin(a) + y * math.cos(a))


def polys(g):
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, (MultiPolygon, GeometryCollection)):
        out = []
        for x in g.geoms:
            out += polys(x)
        return out
    return []


def lines(g):
    if g.is_empty:
        return []
    if isinstance(g, LineString):
        return [g]
    if isinstance(g, (MultiLineString, GeometryCollection)):
        out = []
        for x in g.geoms:
            out += lines(x)
        return out
    return []


class Part:
    def __init__(self, name, geom, color=None, sw=10, fill=None, tiny=False, nocolor=False):
        self.name = name
        self.geom = geom.buffer(0)
        self.color = color
        self.sw = sw
        self.fill = fill
        self.tiny = tiny
        self.nocolor = nocolor


def path_d(ls, closed):
    cs = [(round(x), round(y)) for x, y in ls.coords]
    # drop consecutive dupes
    dd = [cs[0]]
    for c in cs[1:]:
        if c != dd[-1]:
            dd.append(c)
    if closed and len(dd) > 2 and dd[-1] == dd[0]:
        dd = dd[:-1]
    s = f"M{dd[0][0]} {dd[0][1]}"
    px, py = dd[0]
    seg = []
    for x, y in dd[1:]:
        seg.append(f"{x - px} {y - py}")
        px, py = x, y
    s += "l" + " ".join(seg) if seg else ""
    if closed:
        s += "z"
    return s.replace(" -", "-")


def compose(parts):
    """Returns (svg_inner, colors, report)"""
    out_paths = []
    colors = []
    report = []
    regions = {}
    geoms = [p.geom for p in parts]
    for i, p in enumerate(parts):
        upper = unary_union(geoms[i + 1:]) if i + 1 < len(geoms) else Polygon()
        vis_line = p.geom.boundary.difference(upper) if not upper.is_empty else p.geom.boundary
        ls = lines(linemerge(lines(vis_line)) if lines(vis_line) else vis_line)
        ds = []
        for l in ls:
            if l.length < 3:
                continue
            l2 = l.simplify(0.4)
            closed = l2.is_ring
            ds.append(path_d(l2, closed))
        if ds:
            attrs = ''
            if p.fill:
                attrs += f' fill="{p.fill}"'
            if p.sw != 10:
                attrs += f' stroke-width="{p.sw}"'
            out_paths.append(f'<path{attrs} d="{"".join(ds)}"/>')
        region = p.geom.difference(upper) if not upper.is_empty else p.geom
        regions.setdefault(p.name, []).extend(polys(region))
        if p.fill or p.nocolor:
            continue
        for piece in polys(region):
            if piece.area < 60:
                continue
            c = polylabel(piece, tolerance=0.5)
            d = piece.exterior.distance(c)
            for h in piece.interiors:
                d = min(d, LineString(h.coords).distance(c))
            inner = d - p.sw / 2
            if inner < 1.5:
                continue
            colors.append({"x": round(c.x), "y": round(c.y), "c": p.color, "_part": p.name, "_inner": round(inner, 1)})
            if inner < 11 and not p.tiny:
                report.append(f"sliver? {p.name} at {round(c.x)},{round(c.y)} inner={inner:.1f}")
    svg = '<g fill="none" stroke="#222" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">' + "".join(out_paths) + "</g>"
    return svg, colors, report, regions
