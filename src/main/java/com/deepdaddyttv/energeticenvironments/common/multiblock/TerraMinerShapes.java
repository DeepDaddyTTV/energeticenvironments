package com.deepdaddyttv.energeticenvironments.common.multiblock;

import com.deepdaddyttv.energeticenvironments.EnergeticEnvironments;
import com.deepdaddyttv.energeticenvironments.common.model.MachineModel;
import com.deepdaddyttv.energeticenvironments.common.model.MachineVoxels;
import com.deepdaddyttv.energeticenvironments.common.model.TerraMinerGeometry;
import java.io.IOException;
import java.io.InputStream;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.Util;
import net.minecraft.world.phys.shapes.BooleanOp;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.joml.Matrix4f;
import org.joml.Vector3f;

/**
 * The solid shape of an assembled Terra Miner: which blocks round the controller its model fills, and how much of each
 * in quarter blocks, made from the same model files and poses the machine is drawn with. The shape covers every pose
 * of the cycle, the power socket and item hatch, and the star or singularity a tier carries, so nothing walks into the
 * machine at any point of its motion. Also where the power socket and the item hatch are.
 *
 * The model files are read from the mod's own jar on both sides, so the server and every client agree on the shape
 * whatever resource packs are loaded.
 */
public final class TerraMinerShapes {
    private TerraMinerShapes() {}

    /** Poses sampled over one cycle. */
    private static final int SAMPLES = 60;

    private static final Map<String, Optional<MachineModel>> MODELS = new ConcurrentHashMap<>();
    private static final Map<String, Optional<Layout>> LAYOUTS = new ConcurrentHashMap<>();
    private static final Map<Long, VoxelShape> SHAPES = new ConcurrentHashMap<>();

    /**
     * Everything relative to the controller: each block the machine fills and its 64 quarter-block cells as bits (see
     * {@link MachineVoxels#bit}), the block holding the power socket and the block holding the item hatch.
     */
    public record Layout(Map<BlockPos, Long> cells, BlockPos port, BlockPos hatch) {
        public long bitsAt(final BlockPos relative) {
            return cells.getOrDefault(relative, 0L);
        }
    }

    /** How far the machine model turns about the vertical for a build facing this way; the models face north. */
    public static float yawDegrees(final Direction facing) {
        return switch (facing) {
            case SOUTH -> 180.0F;
            case EAST -> -90.0F;
            case WEST -> 90.0F;
            default -> 0.0F;
        };
    }

    /** The shape of a tier facing one way, standing at (standX, standY, standZ) from the controller's corner. */
    public static Optional<Layout> layout(final int tier, final Direction facing, final float standX, final float standY, final float standZ) {
        final String key = tier + "/" + facing.getSerializedName() + "/" + standX + "/" + standY + "/" + standZ;
        return LAYOUTS.computeIfAbsent(key, unused -> {
            // a machine standing in the middle of a block (every odd footprint) is traced once facing north and turned
            final float x = standX - (float) Math.floor(standX), z = standZ - (float) Math.floor(standZ);
            if (x == 0.5F && z == 0.5F && standY == Math.floor(standY)) {
                return NORTH.computeIfAbsent(tier, t -> build(t, new Matrix4f().translate(0.5F, 0.0F, 0.5F)))
                        .map(north -> turn(north, facing, new BlockPos((int) Math.floor(standX), (int) standY, (int) Math.floor(standZ))));
            }
            return build(tier, placement(facing, standX, standY, standZ));
        });
    }

    /** Model space to block space: where the machine stands, from the controller's corner, and which way it faces. */
    public static Matrix4f placement(final Direction facing, final float standX, final float standY, final float standZ) {
        return new Matrix4f().translate(standX, standY, standZ).rotateY((float) Math.toRadians(yawDegrees(facing)));
    }

    /** Tiers traced facing north, standing in the middle of the block at the origin. */
    private static final Map<Integer, Optional<Layout>> NORTH = new ConcurrentHashMap<>();

    /** A layout traced facing north, turned to face another way about the middle of its origin block, then moved. */
    private static Layout turn(final Layout north, final Direction facing, final BlockPos offset) {
        final double yaw = Math.toRadians(yawDegrees(facing));
        final int cos = (int) Math.round(Math.cos(yaw)), sin = (int) Math.round(Math.sin(yaw));
        final int n = MachineVoxels.PER_BLOCK;
        final int[] moved = new int[n * n * n];
        for (int x = 0; x < n; x++) {
            for (int y = 0; y < n; y++) {
                for (int z = 0; z < n; z++) {
                    // quarter-block cells measured from the middle of the block, in halves so they stay whole numbers
                    final int u = 2 * x - (n - 1), w = 2 * z - (n - 1);
                    final int u2 = u * cos + w * sin, w2 = -u * sin + w * cos;
                    moved[MachineVoxels.bit(x, y, z)] = MachineVoxels.bit((u2 + n - 1) / 2, y, (w2 + n - 1) / 2);
                }
            }
        }
        final Map<BlockPos, Long> cells = new LinkedHashMap<>();
        for (final Map.Entry<BlockPos, Long> cell : north.cells().entrySet()) {
            long bits = 0L;
            final long from = cell.getValue();
            for (int bit = 0; bit < 64; bit++) {
                if ((from >>> bit & 1L) != 0L) {
                    bits |= 1L << moved[bit];
                }
            }
            cells.put(turnBlock(cell.getKey(), cos, sin).offset(offset), bits);
        }
        return new Layout(Map.copyOf(cells), north.port() == null ? null : turnBlock(north.port(), cos, sin).offset(offset),
                north.hatch() == null ? null : turnBlock(north.hatch(), cos, sin).offset(offset));
    }

    private static BlockPos turnBlock(final BlockPos at, final int cos, final int sin) {
        return new BlockPos(at.getX() * cos + at.getZ() * sin, at.getY(), -at.getX() * sin + at.getZ() * cos);
    }

    /** Traces a tier in the background, so the first machine of that tier assembles without a pause. */
    public static void warm(final int tier) {
        if (!NORTH.containsKey(tier)) {
            Util.backgroundExecutor().execute(() -> NORTH.computeIfAbsent(tier, t -> build(t, new Matrix4f().translate(0.5F, 0.0F, 0.5F))));
        }
    }

    /** The shape of one block of a machine, from its quarter-block bits. */
    public static VoxelShape shape(final long bits) {
        if (bits == -1L) {
            return Shapes.block();
        }
        if (bits == 0L) {
            return Shapes.empty();
        }
        return SHAPES.computeIfAbsent(bits, TerraMinerShapes::fromBits);
    }

    private static VoxelShape fromBits(final long bits) {
        final int n = MachineVoxels.PER_BLOCK;
        final double step = 1.0 / n;
        VoxelShape shape = Shapes.empty();
        for (int z = 0; z < n; z++) {
            for (int y = 0; y < n; y++) {
                int x = 0;
                while (x < n) {
                    if ((bits >>> MachineVoxels.bit(x, y, z) & 1L) == 0L) {
                        x++;
                        continue;
                    }
                    final int start = x;
                    while (x < n && (bits >>> MachineVoxels.bit(x, y, z) & 1L) != 0L) {
                        x++;
                    }
                    shape = Shapes.joinUnoptimized(shape, Shapes.box(start * step, y * step, z * step, x * step, (y + 1) * step, (z + 1) * step), BooleanOp.OR);
                }
            }
        }
        return shape.optimize();
    }

    private static Optional<Layout> build(final int tier, final Matrix4f place) {
        final Optional<MachineModel> found = model(TerraMinerGeometry.modelName(tier));
        if (found.isEmpty()) {
            return Optional.empty();
        }
        final MachineModel model = found.get();
        final MachineModel fittings = model(TerraMinerGeometry.fittingsName(tier)).orElse(null);
        final MachineVoxels voxels = new MachineVoxels(place, model.footprint() / 2.0F, model.footprint() + 4.0F);

        final int star = tier == 4 ? model.indexOf(TerraMinerGeometry.STAR_PART) : -1;
        final int body = model.indexOf(TerraMinerGeometry.BODY);
        final Matrix4f[] pose = model.newPose();
        final Matrix4f lifted = new Matrix4f();
        final Matrix4f still = new Matrix4f();
        final Vector3f centre = new Vector3f();
        for (int sample = 0; sample < SAMPLES; sample++) {
            model.pose(sample * model.cycleTicks() / (float) SAMPLES / 20.0F, pose);
            for (int i = 0; i < model.partCount(); i++) {
                final MachineModel.Part part = model.part(i);
                if (part.quadCount() == 0 || star >= 0 && TerraMinerGeometry.STAR_STAND_INS.contains(part.name()) || MachineModel.squashedFlat(pose[i])) {
                    continue;
                }
                voxels.addQuads(part.quads(), pose[i]);
            }
            if (star >= 0) {
                voxels.addSphere(pose[star].transformPosition(centre.zero()), TerraMinerGeometry.STAR_RADIUS * size(pose[star]));
            }
            if (tier == 5 && body >= 0) {
                voxels.addSphere(pose[body].transformPosition(centre.set(0.0F, TerraMinerGeometry.SINGULARITY_HEIGHT, 0.0F)),
                        TerraMinerGeometry.SINGULARITY_RADIUS * size(pose[body]));
            }
            if (fittings != null) {
                lifted.translation(0.0F, model.bodyLift(pose), 0.0F);
                for (int i = 0; i < fittings.partCount(); i++) {
                    final MachineModel.Part part = fittings.part(i);
                    // the parts that stand still are the same in every pose
                    if (TerraMinerGeometry.ridesOnBody(part.name())) {
                        voxels.addQuads(part.quads(), lifted);
                    } else if (sample == 0) {
                        voxels.addQuads(part.quads(), still);
                    }
                }
            }
        }
        voxels.fillEnclosed();

        final Map<BlockPos, Long> cells = new LinkedHashMap<>();
        for (final MachineVoxels.Cell cell : voxels.cells()) {
            cells.put(new BlockPos(cell.x(), cell.y(), cell.z()), cell.bits());
        }
        BlockPos port = null;
        BlockPos hatch = null;
        if (fittings != null) {
            final int terminal = fittings.indexOf(TerraMinerGeometry.PORT_TERMINAL);
            if (terminal >= 0) {
                final float[] box = fittings.bounds(terminal);
                // just under the top face, in the middle
                port = blockAt(place, (box[0] + box[3]) / 2.0F, box[4] - 1.0F / 32.0F, (box[2] + box[5]) / 2.0F);
            }
            final int opening = fittings.indexOf(TerraMinerGeometry.ITEM_HATCH);
            if (opening >= 0) {
                final float[] box = fittings.bounds(opening);
                // inside the hatch, behind its face on the front edge
                hatch = blockAt(place, (box[0] + box[3]) / 2.0F, box[1] + 0.375F, box[2] + 0.375F);
            }
        }
        EnergeticEnvironments.LOGGER.debug("Terra Miner Mk {} fills {} blocks", tier, cells.size());
        return Optional.of(new Layout(Map.copyOf(cells), port, hatch));
    }

    private static BlockPos blockAt(final Matrix4f place, final float x, final float y, final float z) {
        final Vector3f p = place.transformPosition(new Vector3f(x, y, z));
        return BlockPos.containing(p.x, p.y, p.z);
    }

    private static float size(final Matrix4f pose) {
        return (float) Math.cbrt(Math.abs(pose.determinant3x3()));
    }

    /** A model file from the mod's own jar, read once. */
    static Optional<MachineModel> model(final String name) {
        return MODELS.computeIfAbsent(name, file -> {
            try (InputStream stream = TerraMinerShapes.class.getResourceAsStream("/assets/energeticenvironments/machine_models/" + file + ".bin")) {
                if (stream == null) {
                    EnergeticEnvironments.LOGGER.error("Machine model {} is missing from the mod", file);
                    return Optional.empty();
                }
                return Optional.of(MachineModel.read(stream));
            } catch (final IOException exception) {
                EnergeticEnvironments.LOGGER.error("Could not read machine model {}", file, exception);
                return Optional.empty();
            }
        });
    }
}
