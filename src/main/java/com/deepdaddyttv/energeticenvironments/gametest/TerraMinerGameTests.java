package com.deepdaddyttv.energeticenvironments.gametest;

import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerControllerBlock;
import com.deepdaddyttv.energeticenvironments.common.multiblock.MultiblockMatcher;
import com.deepdaddyttv.energeticenvironments.common.multiblock.ResolvedMultiblockDefinition;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerPreview;
import com.deepdaddyttv.energeticenvironments.registry.EEBlocks;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

/**
 * The Terra Miner controller builds each small tier from its blueprint and takes it down again.
 */
public final class TerraMinerGameTests {
    private TerraMinerGameTests() {}

    public static void controllerBuildsAndTakesDown(final GameTestHelper helper) {
        final List<ResolvedMultiblockDefinition> definitions = TerraMinerPreview.definitions(EEBlocks.TERRA_MINER_CONTROLLER.get());
        helper.assertTrue(definitions.size() >= 4, "Expected at least 4 Terra Miner blueprints, got " + definitions.size());

        final Level level = helper.getLevel();
        final BlockPos ground = helper.absolutePos(new BlockPos(4, 12, 4));
        for (final int tier : new int[] {1, 2}) {
            for (final Direction facing : new Direction[] {Direction.NORTH, Direction.EAST}) {
                final ResolvedMultiblockDefinition definition = TerraMinerPreview.definitionFor(EEBlocks.TERRA_MINER_CONTROLLER.get(), tier).orElseThrow();
                final BlockState state = EEBlocks.TERRA_MINER_CONTROLLER.get().defaultBlockState()
                        .setValue(TerraMinerControllerBlock.TIER, tier)
                        .setValue(TerraMinerControllerBlock.FACING, facing);
                level.setBlock(ground, state, 3);

                final TerraMinerPreview.Result built = TerraMinerPreview.use(level, ground, state);
                helper.assertTrue(built.outcome() == TerraMinerPreview.Outcome.BUILT, "Mk " + tier + " " + facing + " did not build: " + built);
                helper.assertTrue(built.count() == definition.totalPlacements(), "Mk " + tier + " placed " + built.count() + " of " + definition.totalPlacements());
                helper.assertTrue(MultiblockMatcher.matches(level, built.pos(), facing, definition), "Mk " + tier + " " + facing + " does not match its blueprint");
                helper.assertTrue(built.pos().getX() == ground.getX() && built.pos().getZ() == ground.getZ(), "Mk " + tier + " controller is not centred");

                final TerraMinerPreview.Result down = TerraMinerPreview.use(level, built.pos(), level.getBlockState(built.pos()));
                helper.assertTrue(down.outcome() == TerraMinerPreview.Outcome.DISMANTLED, "Mk " + tier + " did not come down: " + down);
                helper.assertTrue(down.count() == definition.totalPlacements(), "Mk " + tier + " removed " + down.count());
                helper.assertTrue(level.getBlockState(ground).is(EEBlocks.TERRA_MINER_CONTROLLER.get()), "Mk " + tier + " controller did not return to the ground");
                level.setBlock(ground, Blocks.AIR.defaultBlockState(), 3);
            }
        }
        helper.succeed();
    }
}
