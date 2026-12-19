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
 */
public final class TerraMinerPreview {
    private TerraMinerPreview() {}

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

    public static Result use(final Level level, final BlockPos clicked, final BlockState state) {
        final Optional<ResolvedMultiblockDefinition> found = definitionFor(state.getBlock(), state.getValue(TerraMinerControllerBlock.TIER));
        if (found.isEmpty()) {
            return new Result(Outcome.NO_DEFINITION, 0, null);
        }
        final ResolvedMultiblockDefinition definition = found.get();
        final Direction facing = state.getValue(TerraMinerControllerBlock.FACING);

        if (MultiblockMatcher.matches(level, clicked, facing, definition)) {
            return dismantle(level, clicked, state, definition, facing);
        }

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

    private static Result dismantle(final Level level, final BlockPos controllerPos, final BlockState state,
                                    final ResolvedMultiblockDefinition definition, final Direction facing) {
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
