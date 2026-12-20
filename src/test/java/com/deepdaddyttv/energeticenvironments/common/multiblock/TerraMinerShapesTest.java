package com.deepdaddyttv.energeticenvironments.common.multiblock;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.deepdaddyttv.energeticenvironments.common.model.MachineVoxels;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import org.junit.jupiter.api.Test;

class TerraMinerShapesTest {
    private static final int[] SIZES = {5, 7, 15, 19, 25};
    /** Height of each tier's power socket top above the ground: a cable sits on it in the block above. */
    private static final int[] SOCKET_TOPS = {6, 9, 15, 20, 25};

    @Test
    void everyTierFillsItsFootprintWithASocketOnTopAndAHatchAtTheFront() {
        for (int tier = 1; tier <= SIZES.length; tier++) {
            final int size = SIZES[tier - 1];
            final int half = size / 2;
            // as the controller stands: at the top centre of its build, the machine on the ground under it
            final float ground = 1 - size;
            for (final Direction facing : new Direction[] {Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST}) {
                final String label = "Mk " + tier + " " + facing;
                final TerraMinerShapes.Layout layout = TerraMinerShapes.layout(tier, facing, 0.5F, ground, 0.5F).orElseThrow();
                final Map<BlockPos, Long> cells = layout.cells();
                assertTrue(cells.size() > size * size, label + " fills only " + cells.size() + " blocks");
                int onGround = 0;
                for (final Map.Entry<BlockPos, Long> cell : cells.entrySet()) {
                    final BlockPos at = cell.getKey();
                    assertTrue(Math.abs(at.getX()) <= half && Math.abs(at.getZ()) <= half && at.getY() >= ground && at.getY() < ground + size + 3,
                            label + " reaches outside its space at " + at);
                    assertNotEquals(0L, cell.getValue(), label + " lists an empty block at " + at);
                    if (at.getY() == ground) {
                        onGround++;
                    }
                }
                assertTrue(onGround >= 4, label + " stands on " + onGround + " blocks");

                // the socket: over the middle, its top flush with the top of its block, nothing above it
                final BlockPos port = layout.port();
                assertEquals(new BlockPos(0, (int) ground + SOCKET_TOPS[tier - 1] - 1, 0), port, label + " socket");
                final long socket = layout.bitsAt(port);
                for (int x = 1; x <= 2; x++) {
                    for (int z = 1; z <= 2; z++) {
                        assertTrue((socket >>> MachineVoxels.bit(x, 3, z) & 1L) != 0L, label + " socket top is not at the top of its block");
                    }
                }
                assertEquals(0L, layout.bitsAt(port.above()), label + " has something over its socket");

                // the hatch: on the ground at the middle of the front edge, its face on the edge, the block in front free
                final BlockPos hatch = layout.hatch();
                assertEquals(new BlockPos(facing.getStepX() * half, (int) ground, facing.getStepZ() * half), hatch, label + " hatch");
                assertEquals(0L, layout.bitsAt(hatch.relative(facing)), label + " has something in front of its hatch");
                final long face = layout.bitsAt(hatch);
                int onFace = 0;
                for (int a = 0; a < 4; a++) {
                    for (int y = 0; y < 3; y++) {
                        final int x = facing.getAxis() == Direction.Axis.Z ? a : facing.getStepX() > 0 ? 3 : 0;
                        final int z = facing.getAxis() == Direction.Axis.X ? a : facing.getStepZ() > 0 ? 3 : 0;
                        onFace += (int) (face >>> MachineVoxels.bit(x, y, z) & 1L);
                    }
                }
                assertTrue(onFace >= 6, label + " hatch face is not on the front edge (" + onFace + " of 12 cells)");
            }
        }
    }

    @Test
    void theShapeTurnsWithTheBuild() {
        for (int tier = 1; tier <= SIZES.length; tier++) {
            final float ground = 1 - SIZES[tier - 1];
            final Map<BlockPos, Long> north = TerraMinerShapes.layout(tier, Direction.NORTH, 0.5F, ground, 0.5F).orElseThrow().cells();
            final Map<BlockPos, Long> south = TerraMinerShapes.layout(tier, Direction.SOUTH, 0.5F, ground, 0.5F).orElseThrow().cells();
            int matched = 0;
            for (final BlockPos at : north.keySet()) {
                if (south.containsKey(new BlockPos(-at.getX(), at.getY(), -at.getZ()))) {
                    matched++;
                }
            }
            assertEquals(north.size(), south.size(), "Mk " + tier + " turned round fills a different number of blocks");
            assertEquals(north.size(), matched, "Mk " + tier + " turned round fills other blocks");
        }
    }
}
