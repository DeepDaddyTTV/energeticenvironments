package com.deepdaddyttv.energeticenvironments.gametest;

import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerControllerBlock;
import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerControllerBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.item.TerraMinerControllerItem;
import com.deepdaddyttv.energeticenvironments.common.multiblock.MultiblockMatcher;
import com.deepdaddyttv.energeticenvironments.common.multiblock.ResolvedMultiblockDefinition;
import com.deepdaddyttv.energeticenvironments.common.multiblock.StructureTransform;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerPreview;
import com.deepdaddyttv.energeticenvironments.registry.EEBlocks;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

/**
 * The Terra Miner controller builds each small tier from its blueprint, assembles it into a machine, takes the
 * machine apart again and takes the blocks down.
 */
public final class TerraMinerGameTests {
    private static final int[] SIZES = {5, 7, 15, 19, 25};

    private TerraMinerGameTests() {}

    public static void controllerBuildsAndTakesDown(final GameTestHelper helper) {
        final TerraMinerControllerBlock controller = EEBlocks.TERRA_MINER_CONTROLLER.get();
        final List<ResolvedMultiblockDefinition> definitions = TerraMinerPreview.definitions(controller);
        helper.assertTrue(definitions.size() == SIZES.length, "Expected " + SIZES.length + " Terra Miner blueprints, got " + definitions.size());
        for (final ResolvedMultiblockDefinition definition : definitions) {
            final TerraMinerPreview.Stand stand = TerraMinerPreview.stand(definition, Direction.NORTH);
            final int size = SIZES[definition.tierNumber() - 1];
            helper.assertTrue(stand.footprint() == size, definition.displayName() + " is " + stand.footprint() + " blocks wide, expected " + size);
            helper.assertTrue(stand.x() == 0.5F && stand.z() == 0.5F && stand.y() == 1 - size,
                    definition.displayName() + " does not carry its controller at the top centre: " + stand);
        }

        // every tier has its own controller item, and placing it gives a controller set to that tier
        final Player placer = helper.makeMockPlayer(GameType.CREATIVE);
        final BlockPos shelf = new BlockPos(1, 1, 1);
        helper.setBlock(shelf, Blocks.STONE);
        for (int tier = 1; tier <= SIZES.length; tier++) {
            final ItemStack stack = TerraMinerControllerBlock.stackForTier(tier);
            helper.assertTrue(stack.getItem() instanceof TerraMinerControllerItem item && item.tier() == tier
                    && (tier == 1) == (stack.getItem() == controller.asItem()), "The Mk " + tier + " controller item is " + stack);
            final ItemStack held = stack.copy();
            placer.setItemInHand(InteractionHand.MAIN_HAND, held);
            helper.placeAt(placer, held, shelf, Direction.UP);
            final BlockState placed = helper.getBlockState(shelf.above());
            helper.assertTrue(placed.is(controller) && placed.getValue(TerraMinerControllerBlock.TIER) == tier,
                    "The Mk " + tier + " controller item placed " + placed);
            helper.assertTrue(placed.getCloneItemStack(helper.getLevel(), helper.absolutePos(shelf.above()), false).getItem() == stack.getItem(),
                    "Picking a Mk " + tier + " controller gives another item");
            helper.setBlock(shelf.above(), Blocks.AIR);
        }
        helper.setBlock(shelf, Blocks.AIR);

        final Level level = helper.getLevel();
        final BlockPos ground = helper.absolutePos(new BlockPos(4, 12, 4));
        for (final int tier : new int[] {1, 2}) {
            for (final Direction facing : new Direction[] {Direction.NORTH, Direction.EAST}) {
                final String label = "Mk " + tier + " " + facing;
                final ResolvedMultiblockDefinition definition = TerraMinerPreview.definitionFor(controller, tier).orElseThrow();
                final BlockState state = controller.defaultBlockState()
                        .setValue(TerraMinerControllerBlock.TIER, tier)
                        .setValue(TerraMinerControllerBlock.FACING, facing);
                level.setBlock(ground, state, 3);
                helper.assertFalse(TerraMinerControllerBlock.assemble(level, ground, state), label + " assembled with nothing built");

                final TerraMinerPreview.Result built = TerraMinerPreview.build(level, ground, state);
                helper.assertTrue(built.outcome() == TerraMinerPreview.Outcome.BUILT, label + " did not build: " + built);
                helper.assertTrue(built.count() == definition.totalPlacements(), label + " placed " + built.count() + " of " + definition.totalPlacements());
                final BlockPos top = built.pos();
                helper.assertTrue(MultiblockMatcher.matches(level, top, facing, definition), label + " does not match its blueprint");
                helper.assertTrue(top.getX() == ground.getX() && top.getZ() == ground.getZ(), label + " controller is not centred");

                // the front of a plan is its north side and turns with the controller: seen from the front, Mk I and II
                // carry their energy cores in a line from left to right through the middle, two layers under the controller
                final BlockPos left = top.relative(facing.getClockWise(), 2).below(2);
                final BlockPos behind = top.relative(facing.getOpposite(), 2).below(2);
                helper.assertTrue(level.getBlockState(left).is(Blocks.GOLD_BLOCK) && !level.getBlockState(behind).is(Blocks.GOLD_BLOCK),
                        label + " does not face the way its controller does");

                // an unfinished build is reported and left alone
                final BlockState taken = level.getBlockState(left);
                level.setBlock(left, Blocks.AIR.defaultBlockState(), 3);
                final TerraMinerPreview.Result unfinished = TerraMinerPreview.build(level, top, level.getBlockState(top));
                helper.assertTrue(unfinished.outcome() == TerraMinerPreview.Outcome.UNFINISHED && unfinished.count() == 1
                        && left.equals(unfinished.pos()) && unfinished.tier() == tier, label + " with a block missing: " + unfinished);
                helper.assertTrue(level.getBlockState(left).isAir() && blocksStanding(level, top, facing, definition) == definition.totalPlacements() - 1,
                        label + " was changed although it is unfinished");
                level.setBlock(left, taken, 3);

                // a fresh controller set into the finished build finds its tier, whichever way it was built
                level.setBlock(top, controller.defaultBlockState(), 3);
                final BlockState found = TerraMinerPreview.findComplete(level, top, level.getBlockState(top)).orElse(null);
                helper.assertTrue(found != null && found.getValue(TerraMinerControllerBlock.TIER) == tier
                        && found.getValue(TerraMinerControllerBlock.FACING) == facing,
                        label + " was not recognised by a fresh controller: " + found);
                level.setBlock(top, state, 3);

                // assembled: the building blocks are gone and the controller knows where its machine stands
                helper.assertTrue(TerraMinerControllerBlock.assemble(level, top, level.getBlockState(top)), label + " did not assemble");
                helper.assertTrue(level.getBlockState(top).getValue(TerraMinerControllerBlock.FORMED), label + " is not marked as assembled");
                helper.assertTrue(blocksStanding(level, top, facing, definition) == 0, label + " left building blocks behind when assembled");
                final TerraMinerControllerBlockEntity blockEntity = (TerraMinerControllerBlockEntity) level.getBlockEntity(top);
                helper.assertTrue(blockEntity != null && blockEntity.footprint() == SIZES[tier - 1] && blockEntity.standY() == ground.getY() - top.getY(),
                        label + " machine does not stand on the ground under its controller");

                // removing the controller of an assembled machine gives the building blocks back
                level.setBlock(top, Blocks.AIR.defaultBlockState(), 3);
                helper.assertTrue(blocksStanding(level, top, facing, definition) == definition.totalPlacements(), label + " lost blocks when its controller was removed");
                level.setBlock(top, state, 3);

                helper.assertTrue(TerraMinerControllerBlock.assemble(level, top, state), label + " did not assemble a second time");
                final int back = TerraMinerControllerBlock.disassemble(level, top, level.getBlockState(top));
                helper.assertTrue(back == definition.totalPlacements(), label + " came apart into " + back + " blocks");
                helper.assertTrue(MultiblockMatcher.matches(level, top, facing, definition), label + " does not match its blueprint after coming apart");

                final TerraMinerPreview.Result down = TerraMinerPreview.dismantle(level, top, level.getBlockState(top));
                helper.assertTrue(down.outcome() == TerraMinerPreview.Outcome.DISMANTLED, label + " did not come down: " + down);
                helper.assertTrue(down.count() == definition.totalPlacements(), label + " removed " + down.count());
                helper.assertTrue(level.getBlockState(ground).is(controller), label + " controller did not return to the ground");
                level.setBlock(ground, Blocks.AIR.defaultBlockState(), 3);
            }
        }
        helper.succeed();
    }

    private static int blocksStanding(final Level level, final BlockPos controllerPos, final Direction facing, final ResolvedMultiblockDefinition definition) {
        int standing = 0;
        for (final ResolvedMultiblockDefinition.ResolvedStructureCell cell : definition.cells()) {
            if (!cell.isController() && cell.requirement().matches(level.getBlockState(StructureTransform.toWorld(controllerPos, cell.relativePos(), facing)))) {
                standing++;
            }
        }
        return standing;
    }
}
