package com.deepdaddyttv.energeticenvironments.common.multiblock;

import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerControllerBlock;
import java.util.List;
import java.util.Optional;
import javax.annotation.Nullable;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

/**
 * Builds and takes down a Terra Miner from its controller, for previewing the multiblock in game.
 * The structure is placed with its bottom layer on the controller's level, centred on it, and the controller
 * moves up to its own cell in the structure. Taking it down reverses that.
 *
 * A finished build can also be assembled into its machine model: {@link #clear} takes the building blocks out of
 * the world without disturbing anything around them and {@link #restore} puts them back.
 */
public final class TerraMinerPreview {
    private TerraMinerPreview() {}

    /** Changes a block without telling its neighbours or dropping anything. */
    private static final int QUIET = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS;

    public enum Outcome { BUILT, COMPLETED, DISMANTLED, OBSTRUCTED, NO_DEFINITION }

    public record Result(Outcome outcome, int count, @Nullable BlockPos pos) {}

    public static List<ResolvedMultiblockDefinition> definitions(final Block controller) {
        return MultiblockDefinitionManager.definitionsForController(controller);
    }

    public static Optional<ResolvedMultiblockDefinition> definitionFor(final Block controller, final int tier) {
        return definitions(controller).stream().filter(definition -> definition.tierNumber() == tier).findFirst();
    }

    public static boolean isComplete(final Level level, final BlockPos controllerPos, final BlockState state) {
        return definitionFor(state.getBlock(), state.getValue(TerraMinerControllerBlock.TIER))
                .map(definition -> MultiblockMatcher.matches(level, controllerPos, state.getValue(TerraMinerControllerBlock.FACING), definition))
                .orElse(false);
    }

    /**
     * Looks for a finished build around the controller, whichever tier it is and whichever way it was built, so a
     * controller set into a build made by hand finds it. Returns the controller state that fits the build: the
     * given one when that already fits, otherwise the same block with the build's tier and facing.
     */
    public static Optional<BlockState> findComplete(final Level level, final BlockPos controllerPos, final BlockState state) {
        if (isComplete(level, controllerPos, state)) {
            return Optional.of(state);
        }
        final int own = state.getValue(TerraMinerControllerBlock.TIER);
        final List<ResolvedMultiblockDefinition> ordered = new java.util.ArrayList<>(definitions(state.getBlock()));
        ordered.sort(java.util.Comparator.comparingInt(definition -> definition.tierNumber() == own ? 0 : 1));
        for (final ResolvedMultiblockDefinition definition : ordered) {
            if (definition.tierNumber() < 1 || definition.tierNumber() > 5) {
                continue;
            }
            for (final Direction facing : Direction.Plane.HORIZONTAL) {
                if (MultiblockMatcher.matches(level, controllerPos, facing, definition)) {
                    return Optional.of(state.setValue(TerraMinerControllerBlock.TIER, definition.tierNumber())
                            .setValue(TerraMinerControllerBlock.FACING, facing));
                }
            }
        }
        return Optional.empty();
    }

    /**
     * Builds the controller's tier from the ground up, or finishes a build that is already mostly standing around it.
     * The result carries where the controller ended up.
     */
    public static Result build(final Level level, final BlockPos clicked, final BlockState state) {
        final Optional<ResolvedMultiblockDefinition> found = definitionFor(state.getBlock(), state.getValue(TerraMinerControllerBlock.TIER));
        if (found.isEmpty()) {
            return new Result(Outcome.NO_DEFINITION, 0, null);
        }
        final ResolvedMultiblockDefinition definition = found.get();
        final Direction facing = state.getValue(TerraMinerControllerBlock.FACING);

        int alreadyPlaced = 0;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
            if (!cell.isController() && cell.requirement().matches(level.getBlockState(StructureTransform.toWorld(clicked, cell.relativePos(), facing)))) {
                alreadyPlaced++;
            }
        }
        // A mostly built structure around this controller gets finished in place; otherwise build from the ground up.
        final boolean inPlace = alreadyPlaced * 4 >= definition.totalPlacements();
        final BlockPos origin = inPlace ? clicked : clicked.subtract(bottomCentre(definition, facing));

        int obstructions = 0;
        BlockPos firstObstruction = null;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
            final BlockPos worldPos = StructureTransform.toWorld(origin, cell.relativePos(), facing);
            if (worldPos.equals(clicked) && !inPlace) {
                continue;
            }
            final BlockState current = level.getBlockState(worldPos);
            final boolean blocked = level.isOutsideBuildHeight(worldPos)
                    || (!cell.requirement().matches(current) && !current.canBeReplaced())
                    || (cell.isController() && !inPlace && !current.canBeReplaced());
            if (blocked) {
                obstructions++;
                if (firstObstruction == null) {
                    firstObstruction = worldPos;
                }
            }
        }
        if (obstructions > 0) {
            return new Result(Outcome.OBSTRUCTED, obstructions, firstObstruction);
        }

        if (!inPlace) {
            level.setBlock(clicked, Blocks.AIR.defaultBlockState(), Block.UPDATE_ALL);
            level.setBlock(origin, state, Block.UPDATE_ALL);
        }
        int placed = 0;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
            if (cell.isController()) {
                continue;
            }
            final BlockPos worldPos = StructureTransform.toWorld(origin, cell.relativePos(), facing);
            if (cell.requirement().matches(level.getBlockState(worldPos))) {
                continue;
            }
            final BlockState placeholder = placeholderFor(cell.requirement());
            if (placeholder != null) {
                level.setBlock(worldPos, placeholder, Block.UPDATE_ALL);
                placed++;
            }
        }
        return new Result(inPlace ? Outcome.COMPLETED : Outcome.BUILT, placed, origin);
    }

    /** Removes the build's blocks and sets the controller back down where the build stood. */
    public static Result dismantle(final Level level, final BlockPos controllerPos, final BlockState state) {
        final Optional<ResolvedMultiblockDefinition> found = definitionFor(state.getBlock(), state.getValue(TerraMinerControllerBlock.TIER));
        if (found.isEmpty()) {
            return new Result(Outcome.NO_DEFINITION, 0, null);
        }
        final ResolvedMultiblockDefinition definition = found.get();
        final Direction facing = state.getValue(TerraMinerControllerBlock.FACING);
        int removed = 0;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
            if (cell.isController()) {
                continue;
            }
            final BlockPos worldPos = StructureTransform.toWorld(controllerPos, cell.relativePos(), facing);
            if (cell.requirement().matches(level.getBlockState(worldPos))) {
                level.setBlock(worldPos, Blocks.AIR.defaultBlockState(), Block.UPDATE_ALL);
                removed++;
            }
        }
        final BlockPos ground = controllerPos.offset(bottomCentre(definition, facing));
        if (!ground.equals(controllerPos) && level.getBlockState(ground).canBeReplaced()) {
            level.setBlock(controllerPos, Blocks.AIR.defaultBlockState(), Block.UPDATE_ALL);
            level.setBlock(ground, state, Block.UPDATE_ALL);
            return new Result(Outcome.DISMANTLED, removed, ground);
        }
        return new Result(Outcome.DISMANTLED, removed, controllerPos);
    }

    /**
     * Takes every building block of the controller's tier out of the world, leaving the controller. Nothing drops and
     * the neighbours are not told, so thousands of blocks can go at once. Returns how many were removed.
     */
    public static int clear(final Level level, final BlockPos controllerPos, final BlockState state) {
        final Optional<ResolvedMultiblockDefinition> found = definitionFor(state.getBlock(), state.getValue(TerraMinerControllerBlock.TIER));
        if (found.isEmpty()) {
            return 0;
        }
        final Direction facing = state.getValue(TerraMinerControllerBlock.FACING);
        int removed = 0;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : found.get().cells()) {
            if (cell.isController()) {
                continue;
            }
            final BlockPos worldPos = StructureTransform.toWorld(controllerPos, cell.relativePos(), facing);
            if (cell.requirement().matches(level.getBlockState(worldPos)) && level.setBlock(worldPos, Blocks.AIR.defaultBlockState(), QUIET)) {
                removed++;
            }
        }
        return removed;
    }

    /** Puts the building blocks of the controller's tier back wherever there is room. Returns how many came back. */
    public static int restore(final Level level, final BlockPos controllerPos, final BlockState state) {
        final Optional<ResolvedMultiblockDefinition> found = definitionFor(state.getBlock(), state.getValue(TerraMinerControllerBlock.TIER));
        if (found.isEmpty()) {
            return 0;
        }
        final Direction facing = state.getValue(TerraMinerControllerBlock.FACING);
        int restored = 0;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : found.get().cells()) {
            if (cell.isController()) {
                continue;
            }
            final BlockPos worldPos = StructureTransform.toWorld(controllerPos, cell.relativePos(), facing);
            final BlockState placeholder = placeholderFor(cell.requirement());
            if (placeholder != null && level.getBlockState(worldPos).canBeReplaced() && level.setBlock(worldPos, placeholder, QUIET)) {
                restored++;
            }
        }
        return restored;
    }

    /**
     * Where the machine stands, measured from the controller block's lower north-west corner: the middle of the
     * build's footprint at its lowest layer, and how many blocks wide that footprint is.
     */
    public static Stand stand(final ResolvedMultiblockDefinition definition, final Direction facing) {
        int minX = Integer.MAX_VALUE, maxX = Integer.MIN_VALUE, minY = Integer.MAX_VALUE, minZ = Integer.MAX_VALUE, maxZ = Integer.MIN_VALUE;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
            final BlockPos rotated = StructureTransform.rotate(cell.relativePos(), facing);
            minX = Math.min(minX, rotated.getX());
            maxX = Math.max(maxX, rotated.getX());
            minY = Math.min(minY, rotated.getY());
            minZ = Math.min(minZ, rotated.getZ());
            maxZ = Math.max(maxZ, rotated.getZ());
        }
        return new Stand((minX + maxX + 1) / 2.0F, minY, (minZ + maxZ + 1) / 2.0F, Math.max(maxX - minX, maxZ - minZ) + 1);
    }

    public record Stand(float x, float y, float z, int footprint) {}

    /** The bottom-centre cell of the rotated structure, relative to the controller. */
    static BlockPos bottomCentre(final ResolvedMultiblockDefinition definition, final Direction facing) {
        int minX = Integer.MAX_VALUE, maxX = Integer.MIN_VALUE, minY = Integer.MAX_VALUE, minZ = Integer.MAX_VALUE, maxZ = Integer.MIN_VALUE;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
            final BlockPos rotated = StructureTransform.rotate(cell.relativePos(), facing);
            minX = Math.min(minX, rotated.getX());
            maxX = Math.max(maxX, rotated.getX());
            minY = Math.min(minY, rotated.getY());
            minZ = Math.min(minZ, rotated.getZ());
            maxZ = Math.max(maxZ, rotated.getZ());
        }
        return new BlockPos(Math.floorDiv(minX + maxX, 2), minY, Math.floorDiv(minZ + maxZ, 2));
    }

    @Nullable
    private static BlockState placeholderFor(final BlockRequirement requirement) {
        if (requirement.block().isEmpty()) {
            return null;
        }
        final Block block = BuiltInRegistries.BLOCK.getValue(requirement.block().get());
        return block == null || block == Blocks.AIR ? null : block.defaultBlockState();
    }
}
