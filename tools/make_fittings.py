#!/usr/bin/env python3
"""Builds the Terra Miner fittings: the power socket on top of each tier and the item hatch at its front.

    make_fittings.py models_dir textures_dir [page_js]

Reads models_dir/terra_miner_mkN.bin to fit the fittings to each model, then writes
models_dir/terra_miner_mkN_fittings.bin (same layout as tools/glb_to_machine_model.py writes),
textures_dir/terra_miner_fittings.png and textures_dir/terra_miner_fittings_glow.png. The glow texture is white:
the game and the concept page tint it with the tier's colour. With page_js, also writes the same geometry and
textures as a script for the concept page.

Each fittings file has three parts:
    port_terminal  the socket a cable connects to. It stands still, its top face flush with a block boundary,
                   so a cable in the block above sits on it.
    port_mast      the rod that carries the socket. It rides on the lifting body (the game and the page move it by
                   the model's body lift) and slides up and down inside the socket.
    item_hatch     the item hatch at the front centre on the ground, its face flush with the front edge, and the sill
                   that ties it to the front feet.
One unit is one block, the origin is the middle of the footprint on the ground, the front is north (-z).
"""
import base64
import io
import json
import math
import struct
import sys

import numpy as np
from PIL import Image

PX = 1 / 16
STRIDE = 24

# Per tier: socket top height (blocks), socket height (px), how far the mast reaches into the socket at rest (px),
# the sill's depth behind the front edge (px). The socket height covers the body's stroke, so the mast never leaves it.
TIERS = {
    1: dict(top=6, socket=7, engage=0, sill=(4, 10)),
    2: dict(top=9, socket=12, engage=0.5, sill=(4, 10)),
    3: dict(top=15, socket=9, engage=0.25, sill=(9, 15)),
    4: dict(top=20, socket=9, engage=0.25, sill=(4, 10)),
    5: dict(top=25, socket=9, engage=0.25, sill=(4, 10), spire=True),
}

# ---------------------------------------------------------------- reading and posing the models
def quat(x, y, z, w):
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


class Model:
    def __init__(self, path):
        d = open(path, 'rb').read()
        self.o = 0

        def rd(fmt):
            v = struct.unpack_from('>' + fmt, d, self.o)
            self.o += struct.calcsize('>' + fmt)
            return v
        assert rd('i')[0] == 0x45454D31
        self.footprint, self.lens = rd('ff')
        self.cycle, self.ps, self.pe = rd('iii')
        self.clip = rd('f')[0]
        self.parts = []
        for _ in range(rd('i')[0]):
            n = rd('H')[0]
            name = d[self.o:self.o + n].decode()
            self.o += n
            parent = rd('i')[0]
            rest = list(rd('10f'))
            q = np.zeros((rd('i')[0], STRIDE), np.float64)
            for k in range(len(q)):
                q[k, 0] = d[self.o]
                self.o += 1
                q[k, 1:] = rd('23f')
            self.parts.append(dict(name=name, parent=parent, rest=rest, quads=q))
        self.channels = []
        for _ in range(rd('i')[0]):
            part = rd('i')[0]
            path = d[self.o]
            self.o += 1
            keys = rd('i')[0]
            width = 4 if path == 1 else 3
            times = np.array(rd('%df' % keys))
            values = np.array(rd('%df' % (keys * width))).reshape(keys, width)
            self.channels.append((part, path, times, values))
        self.index = {p['name']: i for i, p in enumerate(self.parts)}

    def pose(self, t):
        t = min(max(t, 0.0), self.clip) if self.clip > 0 else 0.0
        local = [None] * len(self.parts)
        for part, path, times, values in self.channels:
            if local[part] is None:
                local[part] = list(self.parts[part]['rest'])
            hi = int(np.searchsorted(times, t, side='right'))
            lo = max(hi - 1, 0)
            hi = min(hi, len(times) - 1)
            span = times[hi] - times[lo]
            k = 0.0 if hi == lo or span <= 0 else (t - times[lo]) / span
            a, b = values[lo], values[hi]
            if path == 1:
                if np.dot(a, b) < 0:
                    b = -b
                v = a + (b - a) * k
                local[part][3:7] = list(v / np.linalg.norm(v))
            else:
                off = 0 if path == 0 else 7
                local[part][off:off + 3] = list(a + (b - a) * k)
        out = []
        for i, p in enumerate(self.parts):
            v = local[i] if local[i] is not None else p['rest']
            m = np.eye(4)
            m[:3, :3] = quat(*v[3:7]) * np.array(v[7:10])
            m[:3, 3] = v[0:3]
            out.append(out[p['parent']] @ m if p['parent'] >= 0 else m)
        return out

    def corners(self, i, m):
        q = self.parts[i]['quads']
        c = np.stack([q[:, 4 + k * 5:7 + k * 5] for k in range(4)], 1)
        return c @ m[:3, :3].T + m[:3, 3]

    def lift(self, pose):
        body = self.index['moving_body']
        return pose[body][1, 3] - self.pose(0.0)[body][1, 3]


def triangles(model, pose):
    out = []
    for i, p in enumerate(model.parts):
        if len(p['quads']) and abs(np.linalg.det(pose[i][:3, :3])) > 1e-9:
            c = model.corners(i, pose[i])
            out += [c[:, [0, 1, 2]], c[:, [0, 2, 3]]]
    return np.concatenate(out)


def ray(orig, d, tris):
    """Distance along d to the nearest triangle, or None."""
    v0, e1, e2 = tris[:, 0], tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]
    p = np.cross(d, e2)
    det = (e1 * p).sum(1)
    ok = np.abs(det) > 1e-12
    inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
    s = orig - v0
    u = (s * p).sum(1) * inv
    q = np.cross(s, e1)
    v = (q * d).sum(1) * inv
    t = (e2 * q).sum(1) * inv
    hit = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-9)
    return float(t[hit].min()) if hit.any() else None


# ---------------------------------------------------------------- textures: 4 x 2 tiles of 16 px
TILE = {'socket_top': (0, 0), 'cap_side': (1, 0), 'hatch_front': (2, 0), 'steel': (3, 0),
        'hatch_top': (0, 1), 'mast': (1, 1), 'socket_side': (2, 1), 'socket_under': (3, 1)}
STEEL, DARK, DEEP, EDGE, SHADE, BRIGHT = (52, 56, 62), (32, 35, 40), (16, 17, 20), (138, 145, 154), (40, 43, 48), (200, 205, 212)


def paint_textures():
    paint = np.zeros((32, 64, 4), np.uint8)
    glow = np.zeros((32, 64, 4), np.uint8)
    rng = np.random.default_rng(7)

    def put(img, tile, x, y, colour, alpha=255):
        tx, ty = TILE[tile]
        img[ty * 16 + y, tx * 16 + x] = (*colour, alpha)

    def fill(tile, colour, noise=4):
        tx, ty = TILE[tile]
        n = rng.integers(-noise, noise + 1, (16, 16, 1))
        paint[ty * 16:ty * 16 + 16, tx * 16:tx * 16 + 16, :3] = np.clip(np.array(colour) + n, 0, 255)
        paint[ty * 16:ty * 16 + 16, tx * 16:tx * 16 + 16, 3] = 255

    def lit(tile, x, y, value=255):
        put(glow, tile, x, y, (value, value, value))
        put(paint, tile, x, y, (90, 96, 104))

    for t in TILE:
        fill(t, STEEL)
    # socket top, drawn in the middle 10 x 10 (px 3..12): bright rim, dark gap, lit ring, dark well, contact
    for x in range(3, 13):
        for y in range(3, 13):
            ring = min(x - 3, 12 - x, y - 3, 12 - y)
            colour = [EDGE, DEEP, None, DEEP, DEEP][min(ring, 4)]
            if ring == 2:
                lit('socket_top', x, y)
            else:
                put(paint, 'socket_top', x, y, colour)
    for x in (7, 8):
        for y in (7, 8):
            put(paint, 'socket_top', x, y, BRIGHT)
    # cap side: rim, lit band, shade
    for x in range(16):
        put(paint, 'cap_side', x, 0, EDGE)
        lit('cap_side', x, 1)
        put(paint, 'cap_side', x, 2, SHADE)
    # socket body side: dark panel with a lit slit
    fill('socket_side', DARK, 3)
    for y in range(16):
        put(paint, 'socket_side', 0, y, SHADE)
        put(paint, 'socket_side', 15, y, SHADE)
    for y in range(2, 6):
        lit('socket_side', 7, y, 230)
        lit('socket_side', 8, y, 230)
    # underside: dark with the mast opening
    fill('socket_under', DARK, 2)
    for x in range(5, 11):
        for y in range(5, 11):
            put(paint, 'socket_under', x, y, DEEP)
    # mast: polished rod with a highlight
    fill('mast', (120, 126, 134), 2)
    for y in range(16):
        for x, c in ((0, (84, 89, 96)), (1, (150, 156, 164)), (2, (176, 182, 190))):
            put(paint, 'mast', x, y, c)
    # hatch front (14 x 12 window at px 1..14, 4..15): frame, lit strip, dark opening with grate bars, bolts
    for x in range(1, 15):
        put(paint, 'hatch_front', x, 4, EDGE)
        put(paint, 'hatch_front', x, 15, SHADE)
    for x in range(4, 12):
        lit('hatch_front', x, 6)
        for y in range(8, 14):
            put(paint, 'hatch_front', x, y, DEEP if y not in (10, 12) else (70, 75, 82))
    for x, y in ((2, 6), (13, 6), (2, 13), (13, 13)):
        put(paint, 'hatch_front', x, y, BRIGHT)
    # hatch top: plate with a lit edge along the front and a seam
    for x in range(16):
        lit('hatch_top', x, 1, 220)
        put(paint, 'hatch_top', x, 0, EDGE)
        put(paint, 'hatch_top', x, 9, SHADE)
    # steel: panel seams
    for x in range(16):
        put(paint, 'steel', x, 7, SHADE)
    for y in range(16):
        put(paint, 'steel', 7, y, SHADE)
    return Image.fromarray(paint, 'RGBA'), Image.fromarray(glow, 'RGBA')


# ---------------------------------------------------------------- boxes to quads
class Mesh:
    def __init__(self, glow):
        self.quads = []
        self.glow = np.asarray(glow)

    def face(self, centre, right, up, w, h, tile, window=None):
        """One face seen from outside: right x up points out of it. window = (u, v, width, height) in tile px."""
        right, up = np.asarray(right, float), np.asarray(up, float)
        normal = np.cross(right, up)
        c = np.asarray(centre, float)
        tl = c - right * w / 2 + up * h / 2
        bl = c - right * w / 2 - up * h / 2
        br = c + right * w / 2 - up * h / 2
        tr = c + right * w / 2 + up * h / 2
        tx, ty = TILE[tile]
        u, v, ww, hh = window or (0, 0, min(16, max(1, round(w * 16))), min(16, max(1, round(h * 16))))
        u0, v0 = (tx * 16 + u) / 64, (ty * 16 + v) / 32
        u1, v1 = (tx * 16 + u + ww) / 64, (ty * 16 + v + hh) / 32
        g = self.glow[ty * 16 + v:ty * 16 + v + hh, tx * 16 + u:tx * 16 + u + ww, 3]
        self.quads.append((bool(g.size and g.max() > 0), normal / np.linalg.norm(normal),
                           [(tl, (u0, v0)), (bl, (u0, v1)), (br, (u1, v1)), (tr, (u1, v0))]))

    def box(self, lo, hi, tiles, windows=None, skip=()):
        """Axis-aligned box from lo to hi (blocks). tiles: dict side -> tile, with 'side' as the default."""
        lo, hi = np.asarray(lo, float), np.asarray(hi, float)
        c, s = (lo + hi) / 2, hi - lo
        windows = windows or {}
        X, Y, Z = np.eye(3)
        sides = {
            'north': (c - Z * s[2] / 2, -X, Y, s[0], s[1]), 'south': (c + Z * s[2] / 2, X, Y, s[0], s[1]),
            'east': (c + X * s[0] / 2, -Z, Y, s[2], s[1]), 'west': (c - X * s[0] / 2, Z, Y, s[2], s[1]),
            'up': (c + Y * s[1] / 2, X, -Z, s[0], s[2]), 'down': (c - Y * s[1] / 2, X, Z, s[0], s[2]),
        }
        for side, (centre, right, up, w, h) in sides.items():
            if side not in skip:
                self.face(centre, right, up, w, h, tiles.get(side, tiles['side']), windows.get(side))

    def beam(self, a, b, half, tile):
        """A square beam from point a to point b with half width `half`."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        axis = (b - a) / np.linalg.norm(b - a)
        side = np.cross(axis, [0, 1, 0]) if abs(axis[1]) < 0.99 else np.array([1.0, 0, 0])
        side /= np.linalg.norm(side)
        other = np.cross(side, axis)
        length = np.linalg.norm(b - a)
        mid = (a + b) / 2
        for n in (side, other, -side, -other):
            # the long faces: up along the beam, right across it
            self.face(mid + n * half, np.cross(axis, n), axis, 2 * half, length, tile, (0, 0, 3, 16))
        for end, n in ((b, axis), (a, -axis)):
            r = side if n @ axis > 0 else -side
            up = np.cross(n, r)
            self.face(end, r, up, 2 * half, 2 * half, tile, (0, 0, 3, 3))


# ---------------------------------------------------------------- fitting each tier
def build(tier, model, glow):
    spec = TIERS[tier]
    F = model.footprint
    top = spec['top']
    socket = spec['socket'] * PX
    rest = model.pose(0.0)
    tris = triangles(model, rest)
    stroke = max(model.lift(model.pose(t / 20)) for t in range(model.cycle))

    terminal, mast, hatch = Mesh(glow), Mesh(glow), Mesh(glow)
    # the socket: a 10 px cap 3 px deep on an 8 px body
    terminal.box((-5 * PX, top - 3 * PX, -5 * PX), (5 * PX, top, 5 * PX),
                 {'side': 'cap_side', 'up': 'socket_top', 'down': 'socket_under'},
                 {'up': (3, 3, 10, 10), 'down': (3, 3, 10, 10)})
    terminal.box((-4 * PX, top - socket, -4 * PX), (4 * PX, top - 3 * PX, 4 * PX),
                 {'side': 'socket_side', 'down': 'socket_under'}, {'down': (4, 4, 8, 8)}, skip=('up',))
    reach = top - socket + spec['engage'] * PX            # mast top at rest; its top face is never drawn, it is always inside the socket
    assert reach + stroke <= top - 0.05 * PX, f'Mk {tier}: the mast would come out of the top of its socket'

    if spec.get('spire'):
        # Mk V: four posts round the polar jet, carried by struts from the top ring of the spire
        crown = model.index['crown']
        ring_top = model.corners(crown, rest[crown])[..., 1].max()
        foot_y = ring_top - 1 * PX
        base_y = top - socket - 1.25
        for sx in (-1, 1):
            for sz in (-1, 1):
                post = np.array([sx * 2.5 * PX, 0, sz * 2.5 * PX])
                mast.box(post + (-0.75 * PX, base_y - 0.75 * PX, -0.75 * PX), post + (0.75 * PX, reach, 0.75 * PX), {'side': 'mast'}, skip=('up',))
                mast.beam((sx * 1.0, foot_y, sz * 1.0), (post[0], base_y, post[2]), 1 * PX, 'steel')
        base = foot_y
    else:
        # the top of the model at the axis at rest; the mast stands a pixel into it
        hits = [ray(np.array([x, top + 1.0, z]), np.array([0, -1.0, 0]), tris) for x in (-1.5 * PX, 1.5 * PX) for z in (-1.5 * PX, 1.5 * PX)]
        base = top + 1.0 - min(h for h in hits if h is not None)
        mast.box((-2 * PX, base - 1 * PX, -2 * PX), (2 * PX, reach, 2 * PX), {'side': 'mast'}, skip=('up', 'down'))
        mast.box((-3 * PX, base - 1 * PX, -3 * PX), (3 * PX, base + 1.5 * PX, 3 * PX), {'side': 'steel'}, skip=('down',))

    # the hatch: 14 px wide, 12 px tall and deep, front face on the front edge
    edge = -F / 2
    hatch.box((-7 * PX, 0, edge), (7 * PX, 12 * PX, edge + 12 * PX),
              {'side': 'steel', 'north': 'hatch_front', 'up': 'hatch_top'}, {'north': (1, 4, 14, 12), 'up': (1, 0, 14, 12)}, skip=('down',))
    # the sill from the hatch to each front foot, 4 px tall
    z0, z1 = edge + spec['sill'][0] * PX, edge + spec['sill'][1] * PX
    far = []
    for y in np.arange(0.5, 4, 1) * PX:
        for z in np.arange(z0 + 0.5 * PX, z1, PX):
            d = ray(np.array([7 * PX, y, z]), np.array([1.0, 0, 0]), tris)
            if d is not None:
                far.append(7 * PX + d)
    assert far, f'Mk {tier}: the sill finds no front foot'
    end = max(far) + 1.5 * PX
    for sx in (-1, 1):
        lo, hi = sorted((sx * 7 * PX, sx * end))
        hatch.box((lo, 0, z0), (hi, 4 * PX, z1), {'side': 'steel'}, skip=('down',))

    # the socket must clear the model through the whole cycle
    for t in range(model.cycle):
        pose = model.pose(t / 20)
        for i, p in enumerate(model.parts):
            if not len(p['quads']) or abs(np.linalg.det(pose[i][:3, :3])) < 1e-9:
                continue
            c = model.corners(i, pose[i]).reshape(-1, 3)
            inside = (np.abs(c[:, 0]) < 5 * PX) & (np.abs(c[:, 2]) < 5 * PX) & (c[:, 1] > top - socket) & (c[:, 1] < top)
            assert not inside.any(), f'Mk {tier}: {p["name"]} reaches into the socket at tick {t}'
    print(f'Mk {tier}: socket top {top}, socket {spec["socket"]} px, stroke {stroke:.3f}, mast from {base:.3f} to {reach:.3f}, '
          f'sill to {end:.3f}, {len(terminal.quads)} + {len(mast.quads)} + {len(hatch.quads)} quads')
    return F, [('port_terminal', terminal), ('port_mast', mast), ('item_hatch', hatch)]


def write_bin(path, footprint, parts):
    b = io.BytesIO()
    w = lambda fmt, *v: b.write(struct.pack('>' + fmt, *v))
    b.write(b'EEM1')
    w('f', footprint)
    w('f', 0.0)
    w('iii', 1, 0, 0)
    w('f', 0.0)
    w('i', len(parts))
    for name, mesh in parts:
        label = name.encode()
        w('H', len(label))
        b.write(label)
        w('i', -1)
        w('3f', 0, 0, 0)
        w('4f', 0, 0, 0, 1)
        w('3f', 1, 1, 1)
        w('i', len(mesh.quads))
        for lit, normal, corners in mesh.quads:
            w('b', 1 if lit else 0)
            w('3f', *normal)
            for pos, uv in corners:
                w('3f', *pos)
                w('2f', *uv)
    w('i', 0)
    open(path, 'wb').write(b.getvalue())


def main(models_dir, textures_dir, page_js=None):
    paint, glow = paint_textures()
    paint.save(f'{textures_dir}/terra_miner_fittings.png')
    glow.save(f'{textures_dir}/terra_miner_fittings_glow.png')
    page = {}
    for tier in TIERS:
        model = Model(f'{models_dir}/terra_miner_mk{tier}.bin')
        footprint, parts = build(tier, model, glow)
        write_bin(f'{models_dir}/terra_miner_mk{tier}_fittings.bin', footprint, parts)
        page[tier] = {name: {
            'position': [round(float(v), 5) for _, _, corners in mesh.quads for pos, _ in corners for v in pos],
            'uv': [round(float(v), 5) for _, _, corners in mesh.quads for _, uv in corners for v in uv],
            'normal': [round(float(v), 4) for _, n, corners in mesh.quads for _ in corners for v in n],
            'lit': [1 if lit else 0 for lit, _, _ in mesh.quads],
        } for name, mesh in parts}
    if page_js:
        def data_url(img):
            out = io.BytesIO()
            img.save(out, 'PNG')
            return 'data:image/png;base64,' + base64.b64encode(out.getvalue()).decode()
        with open(page_js, 'w') as f:
            f.write('// Power socket and item hatch of each Terra Miner tier, written by tools/make_fittings.py\n')
            f.write('export const FITTINGS = ' + json.dumps(page, separators=(',', ':')) + ';\n')
            f.write(f'export const FITTINGS_TEXTURE = "{data_url(paint)}";\n')
            f.write(f'export const FITTINGS_GLOW = "{data_url(glow)}";\n')


if __name__ == '__main__':
    main(*sys.argv[1:])
