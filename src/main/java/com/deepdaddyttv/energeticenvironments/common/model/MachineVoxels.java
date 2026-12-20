package com.deepdaddyttv.energeticenvironments.common.model;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;
import org.joml.Vector3f;

/**
 * The space a machine model takes up, in quarter blocks, for its hit box. Faces are traced into a grid of quarter-block
 * cells, every pose of the cycle can be added on top, spheres stand in for parts drawn as light, and the space a closed
 * surface wraps round is filled in. The result lists each block the machine touches with the quarter-block cells it
 * fills there.
 *
 * Positions are placed into block space by a fixed transform (where the machine stands and which way it faces), so the
 * quarter-block grid lines up with the world's blocks.
 */
public final class MachineVoxels {
    /** Grid cells along each side of a block. */
    public static final int PER_BLOCK = 4;
    /** Spacing of the points traced over each face, in blocks: under half a grid cell, so no face slips through. */
    private static final float STEP = 0.1F;
    /** Each traced point moves this far inside its face, so a face on a grid line marks the cell behind it, not in front. */
    private static final float INSIDE = 0.002F;

    /** One block the machine touches, relative to the placement's origin, and the quarter-block cells it fills there. */
    public record Cell(int x, int y, int z, long bits) {}

    private final Matrix4f place;
    private final int x0, y0, z0, nx, ny, nz;
    private final boolean[] filled;
    private final Matrix4f joined = new Matrix4f();
    private final Matrix3f normals = new Matrix3f();
    private final Vector3f[] corner = {new Vector3f(), new Vector3f(), new Vector3f(), new Vector3f()};
    private final Vector3f normal = new Vector3f();

    /**
     * @param place     model space to block space
     * @param halfWidth half the machine's footprint, in model units
     * @param height    how tall the machine can be, in model units
     */
    public MachineVoxels(final Matrix4fc place, final float halfWidth, final float height) {
        this.place = new Matrix4f(place);
        final Vector3f min = new Vector3f(Float.MAX_VALUE);
        final Vector3f max = new Vector3f(-Float.MAX_VALUE);
        final Vector3f p = new Vector3f();
        final float w = halfWidth + 1.0F;
        for (int i = 0; i < 8; i++) {
            this.place.transformPosition(p.set((i & 1) == 0 ? -w : w, (i & 2) == 0 ? -1.0F : height + 1.0F, (i & 4) == 0 ? -w : w));
            min.min(p);
            max.max(p);
        }
        x0 = (int) Math.floor(min.x * PER_BLOCK);
        y0 = (int) Math.floor(min.y * PER_BLOCK);
        z0 = (int) Math.floor(min.z * PER_BLOCK);
        nx = (int) Math.ceil(max.x * PER_BLOCK) - x0 + 1;
        ny = (int) Math.ceil(max.y * PER_BLOCK) - y0 + 1;
        nz = (int) Math.ceil(max.z * PER_BLOCK) - z0 + 1;
        filled = new boolean[nx * ny * nz];
    }

    /** Traces a part's faces (laid out as {@link MachineModel} keeps them) in the given pose, which takes them to model space. */
    public void addQuads(final float[] quads, final Matrix4fc pose) {
        place.mul(pose, joined);
        joined.normal(normals);
        for (int q = 0; q < quads.length; q += MachineModel.QUAD_STRIDE) {
            for (int c = 0; c < 4; c++) {
                final int v = q + 4 + c * 5;
                joined.transformPosition(corner[c].set(quads[v], quads[v + 1], quads[v + 2]));
            }
            normals.transform(normal.set(quads[q + 1], quads[q + 2], quads[q + 3]));
            final float length = normal.length();
            if (length > 1.0E-6F) {
                normal.mul(-INSIDE / length);
            } else {
                normal.zero();
            }
            trace();
        }
    }

    private void trace() {
        final Vector3f a = corner[0], b = corner[1], c = corner[2], d = corner[3];
        final float wide = Math.max(a.distance(b), d.distance(c));
        final float long_ = Math.max(a.distance(d), b.distance(c));
        final int across = Math.max(1, (int) Math.ceil(wide / STEP));
        final int along = Math.max(1, (int) Math.ceil(long_ / STEP));
        // the edges are pulled in as well, so an edge on a block boundary stays in the block the face belongs to
        final float s0 = Math.min(0.5F, INSIDE / Math.max(wide, 1.0E-6F));
        final float t0 = Math.min(0.5F, INSIDE / Math.max(long_, 1.0E-6F));
        for (int i = 0; i <= across; i++) {
            final float s = s0 + (1.0F - 2.0F * s0) * i / across;
            for (int j = 0; j <= along; j++) {
                final float t = t0 + (1.0F - 2.0F * t0) * j / along;
                final float wa = (1 - s) * (1 - t), wb = s * (1 - t), wc = s * t, wd = (1 - s) * t;
                mark(a.x * wa + b.x * wb + c.x * wc + d.x * wd + normal.x,
                        a.y * wa + b.y * wb + c.y * wc + d.y * wd + normal.y,
                        a.z * wa + b.z * wb + c.z * wc + d.z * wd + normal.z);
            }
        }
    }

    private void mark(final float x, final float y, final float z) {
        final int i = (int) Math.floor(x * PER_BLOCK) - x0;
        final int j = (int) Math.floor(y * PER_BLOCK) - y0;
        final int k = (int) Math.floor(z * PER_BLOCK) - z0;
        if (i >= 0 && i < nx && j >= 0 && j < ny && k >= 0 && k < nz) {
            filled[(k * ny + j) * nx + i] = true;
        }
    }

    /** Fills a ball, given by its centre in model space and its radius. */
    public void addSphere(final Vector3f centre, final float radius) {
        final Vector3f c = place.transformPosition(new Vector3f(centre));
        final float step = 1.0F / PER_BLOCK;
        for (int k = 0; k < nz; k++) {
            final float z = (z0 + k + 0.5F) * step - c.z;
            for (int j = 0; j < ny; j++) {
                final float y = (y0 + j + 0.5F) * step - c.y;
                for (int i = 0; i < nx; i++) {
                    final float x = (x0 + i + 0.5F) * step - c.x;
                    if (x * x + y * y + z * z <= radius * radius) {
                        filled[(k * ny + j) * nx + i] = true;
                    }
                }
            }
        }
    }

    /** Fills every cell that cannot be reached from outside the grid without crossing a traced face. */
    public void fillEnclosed() {
        final boolean[] outside = new boolean[filled.length];
        final int[] queue = new int[filled.length];
        int head = 0, tail = 0;
        for (int k = 0; k < nz; k++) {
            for (int j = 0; j < ny; j++) {
                for (int i = 0; i < nx; i++) {
                    if (i == 0 || j == 0 || k == 0 || i == nx - 1 || j == ny - 1 || k == nz - 1) {
                        final int at = (k * ny + j) * nx + i;
                        if (!filled[at]) {
                            outside[at] = true;
                            queue[tail++] = at;
                        }
                    }
                }
            }
        }
        final int[] steps = {1, -1, nx, -nx, nx * ny, -nx * ny};
        while (head < tail) {
            final int at = queue[head++];
            final int i = at % nx, j = at / nx % ny, k = at / (nx * ny);
            for (int s = 0; s < 6; s++) {
                if (s == 0 && i == nx - 1 || s == 1 && i == 0 || s == 2 && j == ny - 1 || s == 3 && j == 0 || s == 4 && k == nz - 1 || s == 5 && k == 0) {
                    continue;
                }
                final int next = at + steps[s];
                if (!filled[next] && !outside[next]) {
                    outside[next] = true;
                    queue[tail++] = next;
                }
            }
        }
        for (int at = 0; at < filled.length; at++) {
            filled[at] = !outside[at];
        }
    }

    /** Every block that holds at least one filled cell, lowest layer first. */
    public List<Cell> cells() {
        final Map<Long, long[]> blocks = new HashMap<>();
        for (int k = 0; k < nz; k++) {
            for (int j = 0; j < ny; j++) {
                for (int i = 0; i < nx; i++) {
                    if (filled[(k * ny + j) * nx + i]) {
                        final int x = x0 + i, y = y0 + j, z = z0 + k;
                        final long key = key(Math.floorDiv(x, PER_BLOCK), Math.floorDiv(y, PER_BLOCK), Math.floorDiv(z, PER_BLOCK));
                        blocks.computeIfAbsent(key, unused -> new long[1])[0] |= 1L << bit(Math.floorMod(x, PER_BLOCK), Math.floorMod(y, PER_BLOCK), Math.floorMod(z, PER_BLOCK));
                    }
                }
            }
        }
        final List<Cell> cells = new ArrayList<>(blocks.size());
        for (final Map.Entry<Long, long[]> entry : blocks.entrySet()) {
            final long key = entry.getKey();
            cells.add(new Cell((int) (key >> 42) - OFFSET, (int) (key >> 21 & MASK) - OFFSET, (int) (key & MASK) - OFFSET, entry.getValue()[0]));
        }
        cells.sort(Comparator.comparingInt(Cell::y).thenComparingInt(Cell::z).thenComparingInt(Cell::x));
        return cells;
    }

    /** Which bit of a block's 64 stands for the quarter-block cell at (x, y, z), each from 0 to 3. */
    public static int bit(final int x, final int y, final int z) {
        return x + PER_BLOCK * (y + PER_BLOCK * z);
    }

    private static final int OFFSET = 1 << 20;
    private static final long MASK = (1L << 21) - 1;

    private static long key(final int x, final int y, final int z) {
        return (long) (x + OFFSET) << 42 | (long) (y + OFFSET) << 21 | (z + OFFSET);
    }
}
