package com.deepdaddyttv.energeticenvironments.common.block;

import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerControllerBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerPartBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerShapes;
import java.util.Optional;
import net.minecraft.core.BlockPos;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.EntityBlock;
import net.minecraft.world.level.block.RenderShape;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.material.FluidState;
import net.minecraft.world.level.pathfinder.PathComputationType;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

/**
 * The solid part of an assembled Terra Miner. The controller fills every block its machine model takes up with one of
 * these; each is shaped to the part of the model inside it, in quarter blocks, and is otherwise invisible (the
 * controller draws the machine). Light passes through them.
 *
 * The machine acts as one block: a right-click on any part does what a right-click on the controller does, picking a
 * part gives the controller, and breaking a part takes the whole machine apart again into its building blocks.
 */
public final class TerraMinerPartBlock extends Block implements EntityBlock {
    public TerraMinerPartBlock(final BlockBehaviour.Properties properties) {
        super(properties);
    }

    @Override
    public BlockEntity newBlockEntity(final BlockPos pos, final BlockState state) {
        return new TerraMinerPartBlockEntity(pos, state);
    }

    @Override
    protected RenderShape getRenderShape(final BlockState state) {
        return RenderShape.INVISIBLE;
    }

    @Override
    protected VoxelShape getShape(final BlockState state, final BlockGetter level, final BlockPos pos, final CollisionContext context) {
        return level.getBlockEntity(pos) instanceof TerraMinerPartBlockEntity part ? TerraMinerShapes.shape(part.shape()) : Shapes.block();
    }

    @Override
    protected boolean propagatesSkylightDown(final BlockState state) {
        return true;
    }

    @Override
    protected float getShadeBrightness(final BlockState state, final BlockGetter level, final BlockPos pos) {
        return 1.0F;
    }

    @Override
    protected boolean isPathfindable(final BlockState state, final PathComputationType type) {
        return false;
    }

    @Override
    protected InteractionResult useWithoutItem(final BlockState state, final Level level, final BlockPos pos, final Player player, final BlockHitResult hitResult) {
        final Optional<TerraMinerControllerBlockEntity> controller = controller(level, pos);
        if (controller.isEmpty()) {
            return InteractionResult.PASS;
        }
        final BlockPos at = controller.get().getBlockPos();
        return level.getBlockState(at).useWithoutItem(level, player, hitResult.withPosition(at));
    }

    /** Breaking any part takes the machine apart; the part itself is not removed here, the controller does that. */
    @Override
    public boolean onDestroyedByPlayer(final BlockState state, final Level level, final BlockPos pos, final Player player, final ItemStack toolStack,
                                       final boolean willHarvest, final FluidState fluid) {
        if (level.isClientSide()) {
            return false;
        }
        final Optional<TerraMinerControllerBlockEntity> controller = controller(level, pos);
        if (controller.isPresent() && controller.get().isFormed()) {
            final BlockPos at = controller.get().getBlockPos();
            TerraMinerControllerBlock.disassemble(level, at, level.getBlockState(at));
            return false;
        }
        // a part left behind by a machine that is gone
        return level.removeBlock(pos, false);
    }

    @Override
    protected ItemStack getCloneItemStack(final LevelReader level, final BlockPos pos, final BlockState state, final boolean includeData) {
        return level.getBlockEntity(pos) instanceof TerraMinerPartBlockEntity part && level.getBlockEntity(part.controllerPos()) instanceof TerraMinerControllerBlockEntity controller
                ? TerraMinerControllerBlock.stackForTier(controller.tier())
                : ItemStack.EMPTY;
    }

    private static Optional<TerraMinerControllerBlockEntity> controller(final Level level, final BlockPos pos) {
        return level.getBlockEntity(pos) instanceof TerraMinerPartBlockEntity part ? part.controller() : Optional.empty();
    }
}
