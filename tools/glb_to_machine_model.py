#!/usr/bin/env python3
"""Converts an animated machine model (.glb) into the compact files the mod reads.

    glb_to_machine_model.py model.glb out_dir name

Writes out_dir/name.bin (geometry, rig and animation), out_dir/name.png (painted texture) and
out_dir/name_glow.png (the parts that light up). One model unit is one block.

Layout of the .bin file, all values big-endian:
    4 bytes  "EEM1"
    float    footprint in blocks
    float    height of the laser lens above the ground at rest, in blocks
    int      ticks per cycle, int first tick of the pulse, int last tick of the pulse
    float    clip length in seconds
    int      node count, then per node (parents always before children):
                 UTF name, int parent (-1 for none), 3 floats translation, 4 floats rotation (x y z w), 3 floats scale,
                 int quad count, then per quad: byte lit (1 when the quad shows on the glow texture), 3 floats normal,
                 4 x (3 floats position, 2 floats uv)
    int      channel count, then per channel: int node, byte path (0 translation, 1 rotation, 2 scale),
                 int key count, key count floats of time in seconds, key count x (3 or 4) floats of values
"""
import io
import json
import struct
import sys

import numpy as np
from PIL import Image

COMPONENT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
NORMALISED = {5121: 255.0, 5123: 65535.0, 5120: 127.0, 5122: 32767.0}


def read_glb(path):
    data = open(path, 'rb').read()
    assert data[:4] == b'glTF', 'not a .glb file'
    n = struct.unpack('<I', data[12:16])[0]
    doc = json.loads(data[20:20 + n])
    start = 20 + n
    m = struct.unpack('<I', data[start:start + 4])[0]
    return doc, data[start + 8:start + 8 + m]


def accessor(doc, blob, index):
    a = doc['accessors'][index]
    view = doc['bufferViews'][a['bufferView']]
    dtype, width = np.dtype(COMPONENT[a['componentType']]), WIDTH[a['type']]
    offset = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = view.get('byteStride') or dtype.itemsize * width
    rows = np.empty((a['count'], width), dtype=dtype)
    for i in range(a['count']):
        rows[i] = np.frombuffer(blob, dtype=dtype, count=width, offset=offset + i * stride)
    out = rows.astype(np.float64) if dtype.kind == 'f' else rows
    if a.get('normalized'):
        out = rows.astype(np.float64) / NORMALISED[a['componentType']]
    return out


def image(doc, blob, index):
    view = doc['bufferViews'][doc['images'][index]['bufferView']]
    start = view.get('byteOffset', 0)
    return Image.open(io.BytesIO(blob[start:start + view['byteLength']])).convert('RGBA')


def quads_of(doc, blob, mesh, glow):
    quads = []
    for prim in doc['meshes'][mesh]['primitives']:
        pos = accessor(doc, blob, prim['attributes']['POSITION'])
        nor = accessor(doc, blob, prim['attributes']['NORMAL'])
        uv = accessor(doc, blob, prim['attributes']['TEXCOORD_0'])
        idx = accessor(doc, blob, prim['indices']).ravel().astype(int)
        assert len(idx) % 6 == 0, 'faces must be quads made of two triangles'
        for k in range(0, len(idx), 6):
            a, b, c, d, e, f = idx[k:k + 6]
            corners = [a, b, c]
            extra = [v for v in (d, e, f) if v not in corners]
            assert len(extra) == 1, 'two triangles that do not form a quad'
            # the fourth corner goes between the two corners the second triangle shares with the first
            shared = [v for v in (d, e, f) if v in corners]
            i, j = sorted(corners.index(v) for v in shared)
            order = corners[:j] + extra + corners[j:] if (i, j) != (0, 2) else corners + extra
            lit = lit_on(glow, uv[order])
            quads.append((lit, nor[order[0]], [(pos[v], uv[v]) for v in order]))
    return quads


def lit_on(glow, uvs):
    w, h = glow.size
    px = np.asarray(glow)
    x0, x1 = int(np.floor(uvs[:, 0].min() * w)), int(np.ceil(uvs[:, 0].max() * w))
    y0, y1 = int(np.floor(uvs[:, 1].min() * h)), int(np.ceil(uvs[:, 1].max() * h))
    part = px[max(y0, 0):max(y1, y0 + 1), max(x0, 0):max(x1, x0 + 1), :3]
    return bool(part.size and part.max() > 8)


def main(src, out_dir, name):
    doc, blob = read_glb(src)
    material = doc['materials'][0]
    paint = image(doc, blob, doc['textures'][material['pbrMetallicRoughness']['baseColorTexture']['index']]['source'])
    glow = image(doc, blob, doc['textures'][material['emissiveTexture']['index']]['source'])
    # the glow texture is drawn on top of the painted one: keep only what is lit, as opaque pixels
    g = np.asarray(glow).copy()
    lit = g[:, :, :3].max(axis=2) > 8
    p = np.asarray(paint)
    out = np.zeros_like(g)
    out[lit, :3] = np.clip(p[lit, :3].astype(int) * 0.35 + g[lit, :3].astype(int), 0, 255).astype(np.uint8)
    out[lit, 3] = 255
    paint.save(f'{out_dir}/{name}.png')
    Image.fromarray(out, 'RGBA').save(f'{out_dir}/{name}_glow.png')

    nodes = doc['nodes']
    parent = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
    order, seen = [], set()

    def visit(i):
        if i in seen:
            return
        if i in parent:
            visit(parent[i])
        seen.add(i)
        order.append(i)

    for i in range(len(nodes)):
        visit(i)
    place = {old: new for new, old in enumerate(order)}

    extras = doc['scenes'][0].get('extras') or doc.get('extras') or {}
    clip = doc['animations'][0]
    channels, length = [], 0.0
    for ch in clip['channels']:
        s = clip['samplers'][ch['sampler']]
        assert s.get('interpolation', 'LINEAR') == 'LINEAR'
        times = accessor(doc, blob, s['input']).ravel()
        values = accessor(doc, blob, s['output'])
        length = max(length, float(times[-1]))
        channels.append((place[ch['target']['node']], {'translation': 0, 'rotation': 1, 'scale': 2}[ch['target']['path']], times, values))
    ticks = int(extras.get('cycleTicks') or round(length * extras.get('ticksPerSecond', 20)))
    pulse = extras.get('pulseTicks', [0, 0])

    b = io.BytesIO()
    w = lambda fmt, *v: b.write(struct.pack('>' + fmt, *v))
    b.write(b'EEM1')
    w('f', float(extras.get('footprintBlocks', 0)))
    w('f', float(extras.get('emitterAtRest', 0)))
    w('iii', ticks, int(pulse[0]), int(pulse[1]))
    w('f', length)
    w('i', len(order))
    total = 0
    for old in order:
        n = nodes[old]
        label = n.get('name', f'node_{old}').encode('utf-8')
        w('H', len(label)); b.write(label)
        w('i', place[parent[old]] if old in parent else -1)
        w('3f', *n.get('translation', [0, 0, 0]))
        w('4f', *n.get('rotation', [0, 0, 0, 1]))
        w('3f', *n.get('scale', [1, 1, 1]))
        quads = quads_of(doc, blob, n['mesh'], glow) if 'mesh' in n else []
        total += len(quads)
        w('i', len(quads))
        for lit_flag, normal, corners in quads:
            w('b', 1 if lit_flag else 0)
            w('3f', *normal)
            for pos, uv in corners:
                w('3f', *pos); w('2f', *uv)
    w('i', len(channels))
    for node, path, times, values in channels:
        w('i', node); w('b', path); w('i', len(times))
        w(f'{len(times)}f', *times)
        w(f'{values.size}f', *values.ravel())
    open(f'{out_dir}/{name}.bin', 'wb').write(b.getvalue())
    print(f'{name}: {len(order)} nodes, {total} quads, {len(channels)} channels, {length:.2f} s, {ticks} ticks, pulse {pulse}, '
          f'texture {paint.size}, {len(b.getvalue())} bytes')


if __name__ == '__main__':
    main(*sys.argv[1:4])
