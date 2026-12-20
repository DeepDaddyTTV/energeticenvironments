#!/usr/bin/env python3
"""Builds the Terra Miner fittings: the power intake on top of each tier, the item output at its front and the lip the
laser comes out of.

    make_fittings.py models_dir textures_dir [page_js]

Reads models_dir/terra_miner_mkN.bin to fit the fittings to each model, then writes
models_dir/terra_miner_mkN_fittings.bin (same layout as tools/glb_to_machine_model.py writes) and, painted in each
tier's colours, textures_dir/terra_miner_mkN_fittings.png and textures_dir/terra_miner_mkN_fittings_glow.png. The glow
texture is white: the game and the concept page tint it with the tier's colour. With page_js, also writes the same
geometry and textures as a script for the concept page.

Each fittings file has these parts:
    port_terminal   the power intake a cable connects to: a stepped cup that narrows down into the machine. It stands
                    still, its rim flush with a block boundary, so a cable in the block above sits on it.
    port_flow_0..2  the intake's lit sides, top to bottom. They light in turn, so light runs down into the machine.
    port_mast       the rod that carries the intake. It rides on the lifting body (the game and the page move it by
                    the model's body lift) and slides up and down inside the intake.
    item_hatch      the item hatch at the front centre on the ground, its face flush with the front edge.
    item_pipe       the small module round the spot where the laser meets the ground, and the pipe from it to the back
                    of the hatch.
    item_flow_0..2  the pipe's couplings, from the module outwards. They light in turn, so light runs out along the
                    pipe to the hatch.
    laser_lip       a short eight-sided nozzle under the lens that the laser comes out of, with a lit rim round its
                    mouth. It rides on the lifting body, its top sunk into the underside of the emitter.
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

# Per tier: intake rim height (blocks), intake depth (px), how far the mast reaches into the intake at rest (px), the
# scale of the item module and pipe, the depth of the well in the intake's top (px, 2 if not given) and the mast's half
# width (px, 3 if not given). The intake is deep enough that the mast stays under the well's floor through the body's
# whole stroke.
TIERS = {
    1: dict(top=6, socket=8, engage=0, scale=1, well=1, mast=2),
    2: dict(top=9, socket=14, engage=0.5, scale=1),
    3: dict(top=15, socket=10, engage=0, scale=1.5, well=1),
    4: dict(top=20, socket=11, engage=0.25, scale=1.5),
    5: dict(top=25, socket=11, engage=0.25, scale=2, spire=True),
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


def ray(orig, d, tris, facing=False):
    """Distance along d to the nearest triangle, or None. With facing, also whether that triangle faces back along d
    (its corners run against the clock seen from orig), as the outside of a closed part does."""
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
    if not facing:
        return float(t[hit].min()) if hit.any() else None
    if not hit.any():
        return None, None
    i = np.flatnonzero(hit)[t[hit].argmin()]
    return float(t[i]), bool(det[i] > 0)


# ---------------------------------------------------------------- textures: 8 x 3 tiles of 16 px, painted per tier
ATLAS = (128, 48)
TILE = {'intake_top': (0, 0), 'rim_side': (1, 0), 'arrow_shaft': (2, 0), 'arrow_head': (3, 0),
        'socket_under': (4, 0), 'mast': (5, 0), 'steel': (6, 0), 'well': (7, 0),
        'hatch_front': (0, 1), 'hatch_top': (1, 1), 'pipe_side': (2, 1), 'pipe_top': (3, 1),
        'plate': (4, 1), 'flange_band': (5, 1), 'collector_inner': (6, 1), 'well_wall': (7, 1),
        'flange_face': (0, 2), 'module_side': (1, 2), 'clamp': (2, 2), 'nozzle_side': (3, 2), 'nozzle_rim': (4, 2),
        'nozzle_inner': (5, 2), 'nozzle_under': (6, 2)}
# Per tier, picked to sit with the tier's own feet and frame: steel, dark, deep, edge, shade, bright, armour plate
PALETTES = {
    1: dict(steel=(54, 50, 66), dark=(36, 33, 46), deep=(18, 17, 24), edge=(128, 122, 146), shade=(42, 39, 52), bright=(210, 206, 224), plate=(188, 190, 200)),
    2: dict(steel=(46, 52, 60), dark=(30, 34, 40), deep=(16, 18, 21), edge=(132, 142, 152), shade=(38, 42, 48), bright=(205, 212, 220), plate=(176, 182, 188)),
    3: dict(steel=(44, 50, 66), dark=(26, 29, 44), deep=(13, 14, 24), edge=(118, 130, 152), shade=(34, 38, 54), bright=(200, 210, 228), plate=(196, 202, 212)),
    4: dict(steel=(52, 48, 54), dark=(28, 27, 38), deep=(14, 13, 20), edge=(142, 128, 122), shade=(40, 37, 44), bright=(222, 210, 200), plate=(78, 70, 70)),
    5: dict(steel=(46, 41, 60), dark=(25, 24, 38), deep=(12, 11, 20), edge=(122, 108, 146), shade=(35, 32, 48), bright=(210, 198, 228), plate=(64, 56, 82)),
}


def paint_textures(tier):
    P = PALETTES[tier]
    paint = np.zeros((ATLAS[1], ATLAS[0], 4), np.uint8)
    glow = np.zeros((ATLAS[1], ATLAS[0], 4), np.uint8)
    rng = np.random.default_rng(7 + tier)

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
        fill(t, P['steel'])
    # intake top, the 12 x 12 rim round the 8 x 8 well (px 2..13): bright outer edge, a lit line round the opening
    for x in range(2, 14):
        for y in range(2, 14):
            ring = min(x - 2, 13 - x, y - 2, 13 - y)
            if ring == 0:
                put(paint, 'intake_top', x, y, P['edge'])
            elif ring == 1:
                lit('intake_top', x, y)
    # the well floor: dark, with two plug slots
    fill('well', P['dark'], 2)
    for y in range(4, 12):
        for x in range(4, 12):
            if x in (4, 11) or y in (4, 11):
                put(paint, 'well', x, y, P['shade'])
    for x in (6, 9):
        for y in range(6, 10):
            put(paint, 'well', x, y, P['deep'])
    fill('well_wall', P['dark'], 2)
    for x in range(16):
        put(paint, 'well_wall', x, 0, P['shade'])
    # intake rim side: edge, lit band, shade
    for x in range(16):
        put(paint, 'rim_side', x, 0, P['edge'])
        lit('rim_side', x, 1)
        put(paint, 'rim_side', x, 2, P['shade'])
    # intake body sides: dark, with a lit arrow pointing down into the machine, its shaft on the step and its head on
    # the narrow part below, tip on the bottom edge
    for tile in ('arrow_shaft', 'arrow_head'):
        fill(tile, P['dark'], 3)
        for y in range(16):
            put(paint, tile, 3, y, P['shade'])
            put(paint, tile, 12, y, P['shade'])
            put(paint, tile, 4, y, P['shade'])
            put(paint, tile, 11, y, P['shade'])
    for y in range(16):
        for x in (7, 8):
            lit('arrow_shaft', x, y, 235)
        head = {15: (7, 8), 14: range(6, 10), 13: range(5, 11), 12: range(4, 12)}.get(y, (7, 8))
        for x in head:
            lit('arrow_head', x, y, 235)
    fill('socket_under', P['dark'], 2)
    for x in range(5, 11):
        for y in range(5, 11):
            put(paint, 'socket_under', x, y, P['deep'])
    # mast: polished rod with a highlight
    fill('mast', (120, 126, 134), 2)
    for y in range(16):
        for x, c in ((0, (84, 89, 96)), (1, (150, 156, 164)), (2, (176, 182, 190))):
            put(paint, 'mast', x, y, c)
    # steel: panel seams
    for x in range(16):
        put(paint, 'steel', x, 7, P['shade'])
    for y in range(16):
        put(paint, 'steel', 7, y, P['shade'])
    # armour plate like the legs: bright top edge, shaded bottom edge, a seam
    fill('plate', P['plate'], 3)
    for x in range(16):
        put(paint, 'plate', x, 0, P['bright'])
        put(paint, 'plate', x, 15, tuple(int(c * 0.62) for c in P['plate']))
        put(paint, 'plate', x, 8, tuple(int(c * 0.8) for c in P['plate']))
    # hatch front (14 x 12 window at px 1..14, 4..15): frame, a lit border round a dark opening with grate bars, bolts
    for x in range(1, 15):
        put(paint, 'hatch_front', x, 4, P['edge'])
        put(paint, 'hatch_front', x, 15, P['shade'])
    for x in range(3, 13):
        for y in range(6, 14):
            if x in (3, 12) or y in (6, 13):
                lit('hatch_front', x, y)
            else:
                put(paint, 'hatch_front', x, y, P['deep'] if y not in (8, 10, 12) else (70, 75, 82))
    for x, y in ((1, 5), (14, 5), (1, 14), (14, 14)):
        put(paint, 'hatch_front', x, y, P['bright'])
    # hatch top: armour plate with lit chevrons pointing out to the front (v = 0 is the front edge)
    fill('hatch_top', P['plate'], 3)
    for x in range(16):
        put(paint, 'hatch_top', x, 0, P['bright'])
        put(paint, 'hatch_top', x, 11, tuple(int(c * 0.62) for c in P['plate']))
    for base in (2, 6):
        for dy, xs in enumerate(((7, 8), range(6, 10), range(5, 11))):
            for x in xs:
                lit('hatch_top', x, base + dy)
    # the pipe: polished metal like the mast, its grain along the pipe. Faces squeeze the whole tile across the pipe, so
    # the shading is in bands of four pixels.
    chrome = [(176, 182, 190), (150, 156, 164), (120, 126, 134), (84, 89, 96)]
    fill('pipe_side', chrome[1], 2)
    fill('pipe_top', chrome[1], 2)
    for y in range(16):
        for x in range(16):
            put(paint, 'pipe_side', x, y, chrome[y // 4])
            put(paint, 'pipe_top', x, y, (chrome[2], chrome[1], chrome[0], chrome[1])[x // 4])
    for k in range(0, 16, 8):
        for y in range(16):
            put(paint, 'pipe_side', k, y, tuple(c - 18 for c in chrome[y // 4]))
        for x in range(16):
            put(paint, 'pipe_top', x, k, tuple(c - 18 for c in (chrome[2], chrome[1], chrome[0], chrome[1])[x // 4]))
    # the couplings: a steel face with bolts at the corners of each coupling size, and a lit band round the pipe
    fill('flange_face', P['steel'], 3)
    for start, size in ((5, 6), (3, 10), (2, 12)):
        end = start + size - 1
        for x, y in ((start, start), (end, start), (start, end), (end, end)):
            put(paint, 'flange_face', x, y, P['bright'])
    for y in range(16):
        for x in range(16):
            if y == 0:
                put(paint, 'flange_band', x, y, P['edge'])
            else:
                lit('flange_band', x, y, 235)
    # the collector module's outer walls: armour plate with a dark slot of small lights, like the hatch
    fill('module_side', P['plate'], 3)
    for x in range(16):
        put(paint, 'module_side', x, 0, P['bright'])
        for y in (4, 5, 6):
            put(paint, 'module_side', x, y, P['deep'])
        put(paint, 'module_side', x, 11, tuple(int(c * 0.8) for c in P['plate']))
        put(paint, 'module_side', x, 15, tuple(int(c * 0.62) for c in P['plate']))
    for x in (2, 6, 10, 14):
        lit('module_side', x, 5)
    # the module's corner clamps: dark steel with bolts
    fill('clamp', P['dark'], 3)
    for x in range(16):
        put(paint, 'clamp', x, 0, P['edge'])
    for x, y in ((1, 2), (14, 2), (1, 13), (14, 13), (1, 7), (14, 7)):
        put(paint, 'clamp', x, y, P['bright'])
    # collector inner walls, facing the beam: edge and a lit band
    for x in range(16):
        put(paint, 'collector_inner', x, 0, P['edge'])
        lit('collector_inner', x, 1)
        lit('collector_inner', x, 2, 160)
    # the laser's lip. Its tiles are read from the bottom up, at the mouth. Outer wall: dark steel with grooves and a
    # bright edge just over the rim
    fill('nozzle_side', P['dark'], 3)
    for y in range(16):
        for x in (0, 4, 8, 12):
            put(paint, 'nozzle_side', x, y, P['deep'])
    for x in range(16):
        put(paint, 'nozzle_side', x, 15, P['edge'])
        put(paint, 'nozzle_side', x, 14, P['shade'])
    for x in (2, 10):
        put(paint, 'nozzle_side', x, 12, P['bright'])
    # the rim round the mouth: lit, with a dark bottom edge
    fill('nozzle_rim', P['steel'], 3)
    for x in range(16):
        put(paint, 'nozzle_rim', x, 15, P['deep'])
        for y in range(9, 15):
            lit('nozzle_rim', x, y, 235)
        put(paint, 'nozzle_rim', x, 8, P['edge'])
    # the bore: deep steel, lit low down where the beam leaves it
    fill('nozzle_inner', P['deep'], 2)
    for x in range(16):
        put(paint, 'nozzle_inner', x, 15, P['edge'])
        lit('nozzle_inner', x, 14)
        lit('nozzle_inner', x, 13, 150)
        lit('nozzle_inner', x, 12, 70)
    # underneath, round the mouth
    fill('nozzle_under', P['steel'], 3)
    return Image.fromarray(paint, 'RGBA'), Image.fromarray(glow, 'RGBA')


# ---------------------------------------------------------------- boxes to quads
X, Y, Z = np.eye(3)


class Mesh:
    def __init__(self, glow):
        self.quads = []
        self.glow = np.asarray(glow)

    def face(self, centre, right, up, w, h, tile, window=None, low=False):
        """One face seen from outside: right x up points out of it. window = (u, v, width, height) in tile px.
        Without a window, a face bigger than a block is cut into pieces of at most a block, each showing the tile, from
        its top left (from its bottom left with low)."""
        right, up = np.asarray(right, float), np.asarray(up, float)
        c = np.asarray(centre, float)
        if window is None and (w > 1.0001 or h > 1.0001):
            nw, nh = math.ceil(w - 1e-4), math.ceil(h - 1e-4)
            for i in range(nw):
                for j in range(nh):
                    pw, ph = w / nw, h / nh
                    pc = c + right * (-w / 2 + pw * (i + 0.5)) + up * (h / 2 - ph * (j + 0.5))
                    self.face(pc, right, up, pw, ph, tile, low=low)
            return
        normal = np.cross(right, up)
        tl = c - right * w / 2 + up * h / 2
        bl = c - right * w / 2 - up * h / 2
        br = c + right * w / 2 - up * h / 2
        tr = c + right * w / 2 + up * h / 2
        tx, ty = TILE[tile]
        if window is None:
            ww, hh = min(16, max(1, round(w * 16))), min(16, max(1, round(h * 16)))
            window = (0, 16 - hh if low else 0, ww, hh)
        self.quad([tl, bl, br, tr], normal, tile, window)

    def quad(self, corners, normal, tile, window):
        """Any flat four-cornered face, corners from its top left round against the clock as seen from outside,
        showing a window of a tile stretched over it."""
        normal = np.asarray(normal, float)
        tx, ty = TILE[tile]
        u, v, ww, hh = window
        u0, v0 = (tx * 16 + u) / ATLAS[0], (ty * 16 + v) / ATLAS[1]
        u1, v1 = (tx * 16 + u + ww) / ATLAS[0], (ty * 16 + v + hh) / ATLAS[1]
        g = self.glow[ty * 16 + v:ty * 16 + v + hh, tx * 16 + u:tx * 16 + u + ww, 3]
        tl, bl, br, tr = (np.asarray(c, float) for c in corners)
        self.quads.append((bool(g.size and g.max() > 0), normal / np.linalg.norm(normal),
                           [(tl, (u0, v0)), (bl, (u0, v1)), (br, (u1, v1)), (tr, (u1, v0))]))

    def box(self, lo, hi, tiles, windows=None, skip=()):
        """Axis-aligned box from lo to hi (blocks). tiles: dict side -> tile, with 'side' as the default."""
        lo, hi = np.asarray(lo, float), np.asarray(hi, float)
        c, s = (lo + hi) / 2, hi - lo
        windows = windows or {}
        sides = {
            'north': (c - Z * s[2] / 2, -X, Y, s[0], s[1]), 'south': (c + Z * s[2] / 2, X, Y, s[0], s[1]),
            'east': (c + X * s[0] / 2, -Z, Y, s[2], s[1]), 'west': (c - X * s[0] / 2, Z, Y, s[2], s[1]),
            'up': (c + Y * s[1] / 2, X, -Z, s[0], s[2]), 'down': (c - Y * s[1] / 2, X, Z, s[0], s[2]),
        }
        for side, (centre, right, up, w, h) in sides.items():
            if side not in skip:
                self.face(centre, right, up, w, h, tiles.get(side, tiles['side']), windows.get(side, windows.get('side')))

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
            self.face(mid + n * half, np.cross(axis, n), axis, 2 * half, length, tile, (0, 0, 3, 16))
        for end, n in ((b, axis), (a, -axis)):
            r = side if n @ axis > 0 else -side
            up = np.cross(n, r)
            self.face(end, r, up, 2 * half, 2 * half, tile, (0, 0, 3, 3))


def overlaps(tris, lo, hi):
    """Which triangles cross the open box from lo to hi (separating axis test)."""
    c, e = (np.asarray(lo) + np.asarray(hi)) / 2, (np.asarray(hi) - np.asarray(lo)) / 2
    v = tris - c
    hit = np.ones(len(tris), bool)
    for k in range(3):
        hit &= (v[:, :, k].min(1) < e[k]) & (v[:, :, k].max(1) > -e[k])
    edges = [v[:, 1] - v[:, 0], v[:, 2] - v[:, 1], v[:, 0] - v[:, 2]]
    n = np.cross(edges[0], edges[1])
    r = np.abs(n) @ e
    d = (n * v[:, 0]).sum(1)
    hit &= np.abs(d) < r - 1e-9
    for f in edges:
        for a in np.eye(3):
            axis = np.cross(a, f)
            p = (v * axis[:, None, :]).sum(2)
            r = (np.abs(axis) * e).sum(1)
            hit &= (p.min(1) < r - 1e-9) & (p.max(1) > -r + 1e-9)
    return hit


# ---------------------------------------------------------------- fitting each tier
FLOWS = 3


def build(tier, model, glow):
    spec = TIERS[tier]
    F = model.footprint
    top = spec['top']
    socket = spec['socket'] * PX
    rest = model.pose(0.0)
    tris = triangles(model, rest)
    stroke = max(model.lift(model.pose(t / 20)) for t in range(model.cycle))
    mesh = lambda: Mesh(glow)

    # ---- the power intake: a stepped cup that narrows down into the machine, its rim flush with the top of a block.
    # A cable in the block above sits on the rim; the lit chevrons on its sides point down, and light runs down them.
    terminal, flows_in, mast = mesh(), [mesh() for _ in range(FLOWS)], mesh()
    rim, well = 3, spec.get('well', 2)
    step = max(2, (spec['socket'] - rim) // 2)
    low = spec['socket'] - rim - step
    y_rim, y_step, y_low = top - rim * PX, top - (rim + step) * PX, top - socket
    for x0, x1, z0, z1 in ((-6, 6, -6, -4), (-6, 6, 4, 6), (-6, -4, -4, 4), (4, 6, -4, 4)):
        terminal.face(((x0 + x1) / 2 * PX, top, (z0 + z1) / 2 * PX), X, -Z, (x1 - x0) * PX, (z1 - z0) * PX, 'intake_top', (x0 + 8, z0 + 8, x1 - x0, z1 - z0))
    floor = top - well * PX
    terminal.face((0, floor, 0), X, -Z, 8 * PX, 8 * PX, 'well', (4, 4, 8, 8))
    for centre, right in (((0, 0, -4), X), ((0, 0, 4), -X), ((-4, 0, 0), -Z), ((4, 0, 0), Z)):
        p = np.array(centre, float) * PX + (0, top - well * PX / 2, 0)
        terminal.face(p, right, Y, 8 * PX, well * PX, 'well_wall', (4, 0, 8, well))
    for half, y in ((6, y_rim), (5, y_step), (4, y_low)):
        terminal.face((0, y, 0), X, Z, 2 * half * PX, 2 * half * PX, 'socket_under', (8 - half, 8 - half, 2 * half, 2 * half))
    flows_in[0].box((-6 * PX, y_rim, -6 * PX), (6 * PX, top, 6 * PX), {'side': 'rim_side'}, {'side': (2, 0, 12, rim)}, skip=('up', 'down'))
    flows_in[1].box((-5 * PX, y_step, -5 * PX), (5 * PX, y_rim, 5 * PX), {'side': 'arrow_shaft'}, {'side': (3, 0, 10, step)}, skip=('up', 'down'))
    flows_in[2].box((-4 * PX, y_low, -4 * PX), (4 * PX, y_step, 4 * PX), {'side': 'arrow_head'}, {'side': (4, 16 - low, 8, low)}, skip=('up', 'down'))
    reach = top - socket + spec['engage'] * PX            # mast top at rest; it stays below the well floor, inside the cup
    assert reach + stroke <= floor - 0.05 * PX, f'Mk {tier}: the mast would come up through the floor of the intake'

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
        hits = [ray(np.array([x, top + 1.0, z]), np.array([0, -1.0, 0]), tris) for x in (-1.5 * PX, 1.5 * PX) for z in (-1.5 * PX, 1.5 * PX)]
        base = top + 1.0 - min(h for h in hits if h is not None)
        # a power line as thick as the intake allows on the bigger tiers, so it reads as a feed and not an aerial
        r = spec.get('mast', 3) * PX
        mast.box((-r, base - 1 * PX, -r), (r, reach, r), {'side': 'mast'}, skip=('up', 'down'))
        mast.box((-r - PX, base - 1 * PX, -r - PX), (r + PX, base + 1.5 * PX, r + PX), {'side': 'steel'}, skip=('down',))

    # ---- items: a small module round the spot where the laser meets the ground, and a pipe from it to the hatch at
    # the front edge. The pipe's couplings light in turn, so light runs out along it to the hatch. Nothing touches the legs.
    hatch, pipe, flows_out = mesh(), mesh(), [mesh() for _ in range(FLOWS)]
    scale = spec['scale']
    size = lambda v: max(1, round(v * scale))           # a size in pixels at this tier's scale
    unit = F / 80                                        # the laser's own unit (MachineEffects.laser)
    inner = max(4, math.ceil(3.6 * unit * 16))           # clear of the beam and its glow
    outer = inner + size(4)
    ri, ro, h = inner * PX, outer * PX, size(7) * PX
    edge = -F / 2
    back = edge + 12 * PX
    hatch.box((-7 * PX, 0, edge), (7 * PX, 12 * PX, back),
              {'side': 'plate', 'north': 'hatch_front', 'up': 'hatch_top'}, {'north': (1, 4, 14, 12), 'up': (1, 0, 14, 12)}, skip=('down',))
    # the module: a square ring of armour plate, lit on the inside where the beam comes down, with a clamp on each
    # corner a pixel proud of the walls and two pixels higher
    pipe.box((-ro, 0, -ro), (ro, h, ro), {'side': 'module_side'}, skip=('up', 'down'))
    for x0, x1, z0, z1 in ((-ro, ro, -ro, -ri), (-ro, ro, ri, ro), (-ro, -ri, -ri, ri), (ri, ro, -ri, ri)):
        pipe.face(((x0 + x1) / 2, h, (z0 + z1) / 2), X, -Z, x1 - x0, z1 - z0, 'steel')
    for centre, right in (((0, -ri), X), ((0, ri), -X), ((-ri, 0), -Z), ((ri, 0), Z)):
        pipe.face((centre[0], h / 2, centre[1]), right, Y, 2 * ri, h, 'collector_inner')
    clamp, clamp_top = size(4) * PX, h + size(2) * PX
    for sx in (-1, 1):
        for sz in (-1, 1):
            x0, x1 = sorted((sx * (ro + PX), sx * (ro + PX - clamp)))
            z0, z1 = sorted((sz * (ro + PX), sz * (ro + PX - clamp)))
            pipe.box((x0, 0, z0), (x1, clamp_top, z1), {'side': 'clamp', 'up': 'steel'}, skip=('down',))
    # the pipe, from the module's front wall to the back of the hatch: couplings at both ends and between, little feet
    # under the ones between, and polished lengths of pipe from coupling to coupling
    bore = size(4)
    rim = max(1, round(scale))
    flange, collar = bore + 2 * rim, size(2)
    middle = min(size(5), 12 - bore // 2 - 2)            # the pipe's middle, in pixels above the ground, inside the hatch
    run = -ro - back
    assert run > 2 * collar * PX, f'Mk {tier}: no room for the pipe'
    count = max(2, round(run / 0.75) + 1)
    centres = [-ro - collar * PX / 2 - i * (run - collar * PX) / (count - 1) for i in range(count)]
    bottom, top_y = (middle - flange / 2) * PX, (middle + flange / 2) * PX
    for i, z in enumerate(centres):
        lo, hi = (-flange / 2 * PX, bottom, z - collar * PX / 2), (flange / 2 * PX, top_y, z + collar * PX / 2)
        face = (8 - flange // 2, 8 - flange // 2, flange, flange)
        flows_out[i % FLOWS].box(lo, hi, {'side': 'flange_band', 'north': 'flange_face', 'south': 'flange_face'},
                                 {'north': face, 'south': face, 'side': (0, 0, collar, flange), 'up': (0, 0, flange, collar),
                                  'down': (0, 0, flange, collar)}, skip=('down',) if bottom <= 0 else ())
        if 0 < i < count - 1 and bottom > 0:
            pipe.box((-(flange / 2 - 1) * PX, 0, lo[2]), ((flange / 2 - 1) * PX, bottom, hi[2]), {'side': 'clamp'}, skip=('up', 'down'))
    for near, far in zip(centres, centres[1:]):
        z0, z1 = far + collar * PX / 2, near - collar * PX / 2
        length = round((z1 - z0) * 16)
        pipe.box((-bore / 2 * PX, (middle - bore / 2) * PX, z0), (bore / 2 * PX, (middle + bore / 2) * PX, z1),
                 {'side': 'pipe_side', 'up': 'pipe_top', 'down': 'pipe_top'},
                 {'side': (0, 0, min(16, length), 16), 'up': (0, 0, 16, min(16, length)), 'down': (0, 0, 16, min(16, length))},
                 skip=('north', 'south'))

    # ---- the laser's lip: a short eight-sided nozzle under the lens that the beam comes out of, riding on the body.
    # Its bore is as wide as the beam's core and its two bright shells, so it fits on the flat of the emitter. Its walls
    # rise into the underside of the emitter as high as the emitter is low anywhere over them, so no gap shows over
    # them; a lit rim rounds its mouth.
    lip = mesh()
    lens = model.lens
    bore_px = max(4, math.ceil(2.6 * unit * 16))
    wall, drop, rim_w, rim_h = size(2), size(4), max(1, round(scale)), size(2)
    bore_r, wall_r, rim_r = bore_px * PX, (bore_px + wall) * PX, (bore_px + wall + rim_w) * PX
    mouth, rim_top = lens - drop * PX, lens - (drop - rim_h) * PX
    spoke = 1 / math.cos(math.pi / 8)                    # centre to corner, per unit of centre to side
    reach_out = wall_r * spoke + PX
    near = tris[(tris[:, :, 0].min(1) < reach_out) & (tris[:, :, 0].max(1) > -reach_out)
                & (tris[:, :, 2].min(1) < reach_out) & (tris[:, :, 2].max(1) > -reach_out)]
    grid = np.arange(-reach_out, reach_out + 1e-9, PX / 4)
    gx, gz = np.meshgrid(grid, grid)
    side = np.maximum(np.maximum(np.abs(gx), np.abs(gz)), (np.abs(gx) + np.abs(gz)) / math.sqrt(2))
    ring = [(x, z) for x, z, d in zip(gx.ravel(), gz.ravel(), side.ravel()) if bore_r <= d <= wall_r]
    start = mouth - 0.25
    under = []
    for x, z in ring:
        first = ray(np.array([x, start, z]), np.array([0, 1.0, 0]), near)
        assert first is not None, f'Mk {tier}: nothing over the lip at {x:.3f}, {z:.3f}'
        under.append(start + first)
    under = np.array(under)
    assert under.min() >= lens - PX / 4, f'Mk {tier}: the model comes down past the lens round the beam'
    lip_top = float(under.max()) + 1e-3                  # a hair over the highest of them
    # and the emitter over it must move with the body, so no gap opens over the lip and nothing comes down into it
    # (the lit lens grows over the lens during a pulse, inside the lip's walls)
    for t in range(0, model.cycle, max(1, model.cycle // 12)):
        pose = model.pose(t / 20)
        lifted, moved = model.lift(pose), triangles(model, pose)
        moved = moved[(moved[:, :, 0].min(1) < reach_out) & (moved[:, :, 0].max(1) > -reach_out)
                      & (moved[:, :, 2].min(1) < reach_out) & (moved[:, :, 2].max(1) > -reach_out)]
        for (x, z), low_y in zip(ring[::11], under[::11]):
            first = ray(np.array([x, start + lifted, z]), np.array([0, 1.0, 0]), moved)
            assert first is not None and lens - PX / 4 <= start + first <= low_y + 1e-3, f'Mk {tier}: the emitter over the lip does not move with the body (tick {t}, {x:.3f}, {z:.3f}: {low_y:.4f} at rest, {None if first is None else start + first})'
    assert lip_top - mouth < 1.0, f'Mk {tier}: the lip is too tall'
    for k8 in range(8):
        a = k8 * math.pi / 4
        n, along = np.array([math.cos(a), 0, math.sin(a)]), np.array([math.sin(a), 0, -math.cos(a)])
        lip.face(n * wall_r + (0, (rim_top + lip_top) / 2, 0), along, Y, 2 * wall_r * math.tan(math.pi / 8), lip_top - rim_top, 'nozzle_side', low=True)
        lip.face(n * rim_r + (0, (mouth + rim_top) / 2, 0), along, Y, 2 * rim_r * math.tan(math.pi / 8), rim_h * PX, 'nozzle_rim', low=True)
        lip.face(n * bore_r + (0, (mouth + lip_top) / 2, 0), -along, Y, 2 * bore_r * math.tan(math.pi / 8), lip_top - mouth, 'nozzle_inner', low=True)
        for a_in, a_out, y, up, tile in ((wall_r, rim_r, rim_top, 1.0, 'nozzle_under'), (bore_r, rim_r, mouth, -1.0, 'nozzle_under')):
            pts = [np.array([math.cos(a + s * math.pi / 8) * r * spoke, y, math.sin(a + s * math.pi / 8) * r * spoke])
                   for r, s in ((a_out, -1), (a_out, 1), (a_in, 1), (a_in, -1))]
            normal = np.array([0, up, 0])
            if np.cross(pts[1] - pts[0], pts[2] - pts[1]) @ normal < 0:
                pts = [pts[0], pts[3], pts[2], pts[1]]
            lip.quad(pts, normal, tile, (0, 0, min(16, max(1, round((a_out - a_in) * 16))),
                                         min(16, max(1, round(2 * a_out * math.tan(math.pi / 8) * 16)))))

    # ---- nothing of the model may reach into the intake, and the hatch, pipe and module must stay clear of it
    clear = [('intake', (-6 * PX, y_low, -6 * PX), (6 * PX, top, 6 * PX)),
             ('hatch', (-7 * PX, 0, edge), (7 * PX, 12 * PX, back)),
             ('pipe', (-flange / 2 * PX, bottom, back), (flange / 2 * PX, top_y, -ro)),
             ('module', (-ro - PX, 0, -ro - PX), (ro + PX, clamp_top, ro + PX))]
    for t in range(0, model.cycle, 1 if model.cycle <= 60 else 4):
        moved = triangles(model, model.pose(t / 20))
        for name, lo, hi in clear:
            # a quarter of a pixel of touching is let through: it never shows
            lo, hi = np.asarray(lo) + PX / 4, np.asarray(hi) - PX / 4
            assert not overlaps(moved, lo, hi).any(), f'Mk {tier}: the model reaches into the {name} at tick {t}'
        lifted = model.lift(model.pose(t / 20))
        lo, hi = np.array([-wall_r, mouth + lifted, -wall_r]) + PX / 4, np.array([wall_r, lens + lifted, wall_r]) - PX / 4
        assert not overlaps(moved, lo, hi).any(), f'Mk {tier}: the model reaches into the laser lip at tick {t}'
        assert mouth + lifted > clamp_top + PX, f'Mk {tier}: the laser lip comes down onto the module at tick {t}'
    print(f'Mk {tier}: intake top {top}, {spec["socket"]} px deep, stroke {stroke:.3f}, mast {base:.3f} to {reach:.3f}, '
          f'module {inner}..{outer} px, {h * 16:.0f} px tall, pipe {bore} px with {count} couplings, '
          f'lip {bore_px}..{bore_px + wall + rim_w} px from {(mouth - lens) * 16:.1f} to {(lip_top - lens) * 16:.1f} px about the lens')
    parts = [('port_terminal', terminal)] + [(f'port_flow_{k}', m) for k, m in enumerate(flows_in)] + [('port_mast', mast),
             ('item_hatch', hatch), ('item_pipe', pipe)] + [(f'item_flow_{k}', m) for k, m in enumerate(flows_out)] + [('laser_lip', lip)]
    return F, parts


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
    page, textures, glows = {}, {}, {}
    for tier in TIERS:
        paint, glow = paint_textures(tier)
        name = f'terra_miner_mk{tier}_fittings'
        paint.save(f'{textures_dir}/{name}.png')
        glow.save(f'{textures_dir}/{name}_glow.png')
        model = Model(f'{models_dir}/terra_miner_mk{tier}.bin')
        footprint, parts = build(tier, model, glow)
        write_bin(f'{models_dir}/{name}.bin', footprint, parts)
        page[tier] = {part: {
            'position': [round(float(v), 5) for _, _, corners in mesh.quads for pos, _ in corners for v in pos],
            'uv': [round(float(v), 5) for _, _, corners in mesh.quads for _, uv in corners for v in uv],
            'normal': [round(float(v), 4) for _, n, corners in mesh.quads for _ in corners for v in n],
            'lit': [1 if lit else 0 for lit, _, _ in mesh.quads],
        } for part, mesh in parts}
        textures[tier], glows[tier] = paint, glow
    if page_js:
        def data_url(img):
            out = io.BytesIO()
            img.save(out, 'PNG')
            return 'data:image/png;base64,' + base64.b64encode(out.getvalue()).decode()
        with open(page_js, 'w') as f:
            f.write('// Power intake and item output of each Terra Miner tier, written by tools/make_fittings.py\n')
            f.write('export const FITTINGS = ' + json.dumps(page, separators=(',', ':')) + ';\n')
            f.write('export const FITTINGS_TEXTURES = ' + json.dumps({t: data_url(i) for t, i in textures.items()}) + ';\n')
            f.write('export const FITTINGS_GLOWS = ' + json.dumps({t: data_url(i) for t, i in glows.items()}) + ';\n')


if __name__ == '__main__':
    main(*sys.argv[1:])
