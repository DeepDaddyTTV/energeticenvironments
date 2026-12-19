#!/usr/bin/env python3
"""Paints the tiling textures the Terra Miner's star and singularity are drawn with.

    make_effect_textures.py out_dir

Writes out_dir/star_surface.png, the mottled surface of the Mk IV star, out_dir/star_cells.png, bright granules on
black that are added on top of it in drifting layers, out_dir/singularity_stars.png, the specks seen in the
Mk V singularity, one texel each, and out_dir/white.png, a blank sheet for shapes that are coloured as they are
drawn. All tile in every direction and are the same on every run.
"""
import sys

import numpy as np
from PIL import Image

SIZE = 64
# deep orange through the machine's own orange to pale yellow, the colours of the model's painted star
SURFACE = ['#d9470f', '#ee6414', '#ff8a22', '#ffa32b', '#ffc136', '#ffd941', '#fff0a8']
SURFACE_STEPS = [0.16, 0.33, 0.54, 0.70, 0.83, 0.93]
CELLS = ['#000000', '#3a1602', '#7a3a06', '#c9820f', '#ffd966', '#fffbe0']
CELL_STEPS = [0.60, 0.70, 0.79, 0.87, 0.94]
STARS = 128
# the greens of an end portal, with a few specks of purple and of near white
TEAL, GREEN, PURPLE, PALE = (0.08, 0.55, 0.50), (0.26, 0.92, 0.68), (0.42, 0.32, 0.92), (0.88, 1.0, 0.94)


def rgb(colour):
    return [int(colour[i:i + 2], 16) for i in (1, 3, 5)]


def lattice(rng, cells, smooth):
    """Noise that repeats over the tile: a grid of random values, stepped or blended up to the tile's size."""
    grid = rng.random((cells, cells))
    at = np.arange(SIZE) * cells / SIZE
    if not smooth:
        whole = at.astype(int)
        return grid[np.ix_(whole, whole)]
    low = np.floor(at).astype(int)
    part = at - low
    part = part * part * (3 - 2 * part)
    high = (low + 1) % cells
    rows = grid[low] * (1 - part)[:, None] + grid[high] * part[:, None]
    return rows[:, low] * (1 - part)[None, :] + rows[:, high] * part[None, :]


def stretch(values):
    return (values - values.min()) / (values.max() - values.min())


def paint(values, steps, palette):
    picked = np.searchsorted(np.array(steps), values, side='right')
    return np.array([rgb(c) for c in palette], dtype=np.uint8)[picked]


def main(out_dir):
    rng = np.random.default_rng(4)
    # broad hot and cool regions, then granules a few texels wide, then single-texel grit
    surface = stretch(lattice(rng, 4, True) * 0.9 + lattice(rng, 8, True) * 0.8 + lattice(rng, 16, True) * 0.7
                      + lattice(rng, 32, False) * 0.55 + lattice(rng, 64, False) * 0.35)
    # rank the texels so each colour takes the share of the surface its step gives it
    surface = surface.ravel().argsort().argsort().reshape(surface.shape) / (SIZE * SIZE - 1)
    Image.fromarray(paint(surface, SURFACE_STEPS, SURFACE), 'RGB').save(f'{out_dir}/star_surface.png')

    cells = stretch(lattice(rng, 8, True) * 1.0 + lattice(rng, 16, True) * 0.8 + lattice(rng, 32, False) * 0.5)
    cells = cells.ravel().argsort().argsort().reshape(cells.shape) / (SIZE * SIZE - 1)
    Image.fromarray(paint(cells, CELL_STEPS, CELLS), 'RGB').save(f'{out_dir}/star_cells.png')

    # about one texel in seventeen holds a speck; the rest stay black
    lit = rng.random((STARS, STARS)) >= 0.94
    blend = rng.random((STARS, STARS, 1))
    colour = np.array(TEAL) * (1 - blend) + np.array(GREEN) * blend
    colour = np.where(rng.random((STARS, STARS, 1)) >= 0.82, np.array(PURPLE), colour)
    colour = np.where(rng.random((STARS, STARS, 1)) >= 0.955, np.array(PALE), colour)
    colour = colour * (0.6 + 0.4 * rng.random((STARS, STARS, 1))) * lit[..., None]
    Image.fromarray(np.rint(colour * 255).astype(np.uint8), 'RGB').save(f'{out_dir}/singularity_stars.png')

    Image.new('RGB', (4, 4), '#ffffff').save(f'{out_dir}/white.png')


if __name__ == '__main__':
    main(sys.argv[1])
