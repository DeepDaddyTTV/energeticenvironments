package com.deepdaddyttv.energeticenvironments.common.multiblock;

import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerControllerBlock;
import java.util.ArrayList;
import java.util.Comparator;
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
 * The structure is placed with its bottom layer on the controller's level, centred on it, its front (the north side
 * of the plan) towards the way the controller faces, and the controller moves up to its own cell in the structure.
 * Taking it down reverses that.
 *
 * A finished build can also be assembled into its machine model: {@link #clear} takes the building blocks out of
 * the world without disturbing anything around them and {@link #restore} puts them back.
 */
public final class TerraMinerPreview {
    private TerraMinerPreview() {}

    /** Changes a block without telling its neighbours or dropping anything. */
    private static final int QUIET = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS;

    public enum Outcome { BUILT, UNFINISHED, DISMANTLED, OBSTRUCTED, NO_DEFINITION }

    /**
     * What a build or take-down did. {@code count} is the number of blocks placed, removed, missing or in the way,
     * {@code pos} is where the controller ended up, or the first block that is missing or in the way, and
     * {@code tier} is the tier it is about.
     */
    public record Result(Outcome outcome, int count, @Nullable BlockPos pos, int tier) {}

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
     *
     * A plan's front is its north side and the controller faces the way the front does. The plans look the same from
     * the front and the back, so of the two ways such a build fits, the one nearer to the controller's own facing
     * wins: the front ends up towards whoever placed the controller.
     */
    public static Optional<BlockState> findComplete(final Level level, final BlockPos controllerPos, final BlockState state) {
        if (isComplete(level, controllerPos, state)) {
            return Optional.of(state);
        }
        for (final Candidate candidate : candidates(state)) {
            if (MultiblockMatcher.matches(level, controllerPos, candidate.facing(), candidate.definition())) {
                return Optional.of(candidate.fit(state));
            }
        }
        return Optional.empty();
    }

    /**
     * Builds the controller's tier from the ground up, front towards the way the controller faces. The result
     * carries where the controller ended up.
     *
     * Blocks already standing around the controller that look like part of a build are somebody's work in progress:
     * nothing is placed then, and the result says which tier it resembles and what is still missing.
     */
    public static Result build(final Level level, final BlockPos clicked, final BlockState state) {
        final int tier = state.getValue(TerraMinerControllerBlock.TIER);
        final Optional<ResolvedMultiblockDefinition> found = definitionFor(state.getBlock(), tier);
        if (found.isEmpty()) {
            return new Result(Outcome.NO_DEFINITION, 0, null, tier);
        }
        final Result unfinished = unfinishedBuild(level, clicked, state);
        if (unfinished != null) {
            return unfinished;
        }
        final ResolvedMultiblockDefinition definition = found.get();
        final Direction facing = state.getValue(TerraMinerControllerBlock.FACING);
        final BlockPos origin = clicked.subtract(bottomCentre(definition, facing));

        int obstructions = 0;
        BlockPos firstObstruction = null;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
            final BlockPos worldPos = StructureTransform.toWorld(origin, cell.relativePos(), facing);
            if (worldPos.equals(clicked)) {
                continue;
            }
            final BlockState current = level.getBlockState(worldPos);
            if (level.isOutsideBuildHeight(worldPos) || !current.canBeReplaced()) {
                obstructions++;
                if (firstObstruction == null) {
                    firstObstruction = worldPos;
                }
            }
        }
        if (obstructions > 0) {
            return new Result(Outcome.OBSTRUCTED, obstructions, firstObstruction, tier);
        }

        level.setBlock(clicked, Blocks.AIR.defaultBlockState(), Block.UPDATE_ALL);
        level.setBlock(origin, state, Block.UPDATE_ALL);
        int placed = 0;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
            if (cell.isController()) {
                continue;
            }
            final BlockState placeholder = placeholderFor(cell.requirement());
            if (placeholder != null) {
                level.setBlock(StructureTransform.toWorld(origin, cell.relativePos(), facing), placeholder, Block.UPDATE_ALL);
                placed++;
            }
        }
        return new Result(Outcome.BUILT, placed, origin, tier);
    }

    /**
     * The tier and turn that the blocks around the controller come closest to, when at least a quarter of that
     * plan's blocks are in place: how many blocks are missing or different, and where the first of them is.
     */
    @Nullable
    private static Result unfinishedBuild(final Level level, final BlockPos controllerPos, final BlockState state) {
        Result closest = null;
        int most = 0;
        for (final Candidate candidate : candidates(state)) {
            final ResolvedMultiblockDefinition definition = candidate.definition();
            int inPlace = 0;
            BlockPos firstMissing = null;
            for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
                if (cell.isController()) {
                    continue;
                }
                final BlockPos worldPos = StructureTransform.toWorld(controllerPos, cell.relativePos(), candidate.facing());
                if (cell.requirement().matches(level.getBlockState(worldPos))) {
                    inPlace++;
                } else if (firstMissing == null) {
                    firstMissing = worldPos;
                }
            }
            if (inPlace * 4 >= definition.totalPlacements() && inPlace > most) {
                most = inPlace;
                closest = new Result(Outcome.UNFINISHED, definition.totalPlacements() - inPlace, firstMissing, definition.tierNumber());
            }
        }
        return closest;
    }

    /** Every tier and turn a build around the controller could have, the controller's own tier and facing first. */
    private static List<Candidate> candidates(final BlockState state) {
        final int ownTier = state.getValue(TerraMinerControllerBlock.TIER);
        final Direction own = state.getValue(TerraMinerControllerBlock.FACING);
        final List<Direction> facings = List.of(own, own.getClockWise(), own.getCounterClockWise(), own.getOpposite());
        final List<ResolvedMultiblockDefinition> ordered = new ArrayList<>(definitions(state.getBlock()));
        ordered.removeIf(definition -> definition.tierNumber() < 1 || definition.tierNumber() > 5);
        ordered.sort(Comparator.comparingInt(definition -> definition.tierNumber() == ownTier ? 0 : 1));
        final List<Candidate> candidates = new ArrayList<>();
        for (final ResolvedMultiblockDefinition definition : ordered) {
            for (final Direction facing : facings) {
                candidates.add(new Candidate(definition, facing));
            }
        }
        return candidates;
    }

    private record Candidate(ResolvedMultiblockDefinition definition, Direction facing) {
        BlockState fit(final BlockState state) {
            return state.setValue(TerraMinerControllerBlock.TIER, definition.tierNumber()).setValue(TerraMinerControllerBlock.FACING, facing);
        }
    }

    /** Removes the build's blocks and sets the controller back down where the build stood. */
    public static Result dismantle(final Level level, final BlockPos controllerPos, final BlockState state) {
        final Optional<ResolvedMultiblockDefinition> found = definitionFor(state.getBlock(), state.getValue(TerraMinerControllerBlock.TIER));
        if (found.isEmpty()) {
            return new Result(Outcome.NO_DEFINITION, 0, null, state.getValue(TerraMinerControllerBlock.TIER));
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
            return new Result(Outcome.DISMANTLED, removed, ground, definition.tierNumber());
        }
        return new Result(Outcome.DISMANTLED, removed, controllerPos, definition.tierNumber());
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
