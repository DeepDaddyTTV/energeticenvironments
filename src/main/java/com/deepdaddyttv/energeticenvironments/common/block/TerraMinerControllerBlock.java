package com.deepdaddyttv.energeticenvironments.common.block;

import com.deepdaddyttv.energeticenvironments.common.multiblock.ResolvedMultiblockDefinition;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerPreview;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.EnumProperty;
import net.minecraft.world.level.block.state.properties.IntegerProperty;
import net.minecraft.world.phys.BlockHitResult;

/**
 * Terra Miner controller. For now it is a preview tool: right-click with an empty hand builds the selected tier
 * from placeholder blocks (or takes a finished one down again), sneak + right-click picks the next tier.
 */
public final class TerraMinerControllerBlock extends Block {
    public static final EnumProperty<Direction> FACING = BlockStateProperties.HORIZONTAL_FACING;
    public static final IntegerProperty TIER = IntegerProperty.create("tier", 1, 5);
    private static final String[] ROMAN = {"I", "II", "III", "IV", "V"};

    public TerraMinerControllerBlock(final BlockBehaviour.Properties properties) {
        super(properties);
        registerDefaultState(stateDefinition.any().setValue(FACING, Direction.NORTH).setValue(TIER, 1));
    }

    @Override
    protected void createBlockStateDefinition(final StateDefinition.Builder<Block, BlockState> builder) {
        builder.add(FACING, TIER);
    }

    @Override
    public BlockState getStateForPlacement(final BlockPlaceContext context) {
        return defaultBlockState().setValue(FACING, context.getHorizontalDirection().getOpposite());
    }

    @Override
    protected BlockState rotate(final BlockState state, final Rotation rotation) {
        return state.setValue(FACING, rotation.rotate(state.getValue(FACING)));
    }

    @Override
    protected BlockState mirror(final BlockState state, final Mirror mirror) {
        return state.rotate(mirror.getRotation(state.getValue(FACING)));
    }

    @Override
    protected InteractionResult useWithoutItem(final BlockState state, final Level level, final BlockPos pos, final Player player, final BlockHitResult hitResult) {
        if (!player.getMainHandItem().isEmpty()) {
            return InteractionResult.PASS;
        }
        if (level.isClientSide()) {
            return InteractionResult.SUCCESS;
        }
        final String name = "Mk " + ROMAN[state.getValue(TIER) - 1];
        if (player.isSecondaryUseActive()) {
            cycleTier(state, level, pos, player, name);
            return InteractionResult.SUCCESS;
        }

        final TerraMinerPreview.Result result = TerraMinerPreview.use(level, pos, state);
        final Component message = switch (result.outcome()) {
            case BUILT -> Component.translatable("ui.energeticenvironments.terra_miner.built", name, result.count());
            case COMPLETED -> Component.translatable("ui.energeticenvironments.terra_miner.completed", name, result.count());
            case DISMANTLED -> Component.translatable("ui.energeticenvironments.terra_miner.dismantled", name, result.count());
            case OBSTRUCTED -> Component.translatable("ui.energeticenvironments.terra_miner.obstructed", name, result.count(),
                    result.pos().getX(), result.pos().getY(), result.pos().getZ());
            case NO_DEFINITION -> Component.translatable("ui.energeticenvironments.terra_miner.no_definition", name);
        };
        player.sendOverlayMessage(message);
        return InteractionResult.SUCCESS;
    }

    private void cycleTier(final BlockState state, final Level level, final BlockPos pos, final Player player, final String name) {
        if (TerraMinerPreview.isComplete(level, pos, state)) {
            player.sendOverlayMessage(Component.translatable("ui.energeticenvironments.terra_miner.take_down_first", name));
            return;
        }
        final List<ResolvedMultiblockDefinition> definitions = TerraMinerPreview.definitions(this);
        if (definitions.isEmpty()) {
            player.sendOverlayMessage(Component.translatable("ui.energeticenvironments.terra_miner.no_definition", name));
            return;
        }
        final int current = state.getValue(TIER);
        ResolvedMultiblockDefinition next = definitions.getFirst();
        for (final ResolvedMultiblockDefinition definition : definitions) {
            if (definition.tierNumber() > current && definition.tierNumber() <= 5) {
                next = definition;
                break;
            }
        }
        level.setBlock(pos, state.setValue(TIER, Math.clamp(next.tierNumber(), 1, 5)), Block.UPDATE_ALL);
        player.sendOverlayMessage(Component.translatable("ui.energeticenvironments.terra_miner.selected", next.displayName()));
    }
}
