package com.deepdaddyttv.energeticenvironments.common.model;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import org.joml.Matrix4f;
import org.joml.Vector3f;
import org.junit.jupiter.api.Test;

class MachineVoxelsTest {
    @Test
    void aBoxOnTheGridFillsExactlyItsOwnCells() {
        // a box from (0, 0, 0) to (0.5, 0.25, 1) block: 2 x 1 x 4 quarter-block cells, faces on grid lines mark only the inside
        final MachineVoxels voxels = new MachineVoxels(new Matrix4f(), 2.0F, 2.0F);
        voxels.addQuads(box(0.0F, 0.0F, 0.0F, 0.5F, 0.25F, 1.0F), new Matrix4f());
        voxels.fillEnclosed();
        final List<MachineVoxels.Cell> cells = voxels.cells();
        assertEquals(1, cells.size());
        long expected = 0L;
        for (int x = 0; x < 2; x++) {
            for (int z = 0; z < 4; z++) {
                expected |= 1L << MachineVoxels.bit(x, 0, z);
            }
        }
        assertEquals(new MachineVoxels.Cell(0, 0, 0, expected), cells.getFirst());
    }

    @Test
    void aHollowShellIsFilledAndPlacementMovesIt() {
        // a two-block cube, traced as six faces only, moved one block up and turned a quarter: eight full blocks
        final MachineVoxels voxels = new MachineVoxels(new Matrix4f().translate(0.0F, 1.0F, 0.0F).rotateY((float) Math.PI / 2), 2.0F, 3.0F);
        voxels.addQuads(box(-1.0F, 0.0F, -1.0F, 1.0F, 2.0F, 1.0F), new Matrix4f());
        voxels.fillEnclosed();
        final List<MachineVoxels.Cell> cells = voxels.cells();
        assertEquals(8, cells.size());
        for (final MachineVoxels.Cell cell : cells) {
            assertEquals(-1L, cell.bits(), "block " + cell);
            assertEquals(true, cell.y() == 1 || cell.y() == 2, "block " + cell);
        }
    }

    @Test
    void aSphereFillsTheCellsWhoseMiddlesItHolds() {
        final MachineVoxels voxels = new MachineVoxels(new Matrix4f(), 2.0F, 2.0F);
        voxels.addSphere(new Vector3f(0.5F, 0.5F, 0.5F), 0.25F);
        final List<MachineVoxels.Cell> cells = voxels.cells();
        assertEquals(1, cells.size());
        long expected = 0L;
        for (int x = 1; x < 3; x++) {
            for (int y = 1; y < 3; y++) {
                for (int z = 1; z < 3; z++) {
                    expected |= 1L << MachineVoxels.bit(x, y, z);
                }
            }
        }
        assertEquals(expected, cells.getFirst().bits());
    }

    /** Six faces of a box, wound and lit the way the model files keep them. */
    private static float[] box(final float x0, final float y0, final float z0, final float x1, final float y1, final float z1) {
        final float[][][] faces = {
            {{x1, y1, z1}, {x1, y0, z1}, {x1, y0, z0}, {x1, y1, z0}, {1, 0, 0}},
            {{x0, y1, z0}, {x0, y0, z0}, {x0, y0, z1}, {x0, y1, z1}, {-1, 0, 0}},
            {{x0, y1, z0}, {x0, y1, z1}, {x1, y1, z1}, {x1, y1, z0}, {0, 1, 0}},
            {{x0, y0, z1}, {x0, y0, z0}, {x1, y0, z0}, {x1, y0, z1}, {0, -1, 0}},
            {{x0, y1, z1}, {x0, y0, z1}, {x1, y0, z1}, {x1, y1, z1}, {0, 0, 1}},
            {{x1, y1, z0}, {x1, y0, z0}, {x0, y0, z0}, {x0, y1, z0}, {0, 0, -1}},
        };
        final float[] quads = new float[faces.length * MachineModel.QUAD_STRIDE];
        for (int f = 0; f < faces.length; f++) {
            final int at = f * MachineModel.QUAD_STRIDE;
            quads[at + 1] = faces[f][4][0];
            quads[at + 2] = faces[f][4][1];
            quads[at + 3] = faces[f][4][2];
            for (int c = 0; c < 4; c++) {
                System.arraycopy(faces[f][c], 0, quads, at + 4 + c * 5, 3);
            }
        }
        return quads;
    }
}
