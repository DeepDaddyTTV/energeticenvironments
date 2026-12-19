package com.deepdaddyttv.energeticenvironments.common.block;

import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerControllerBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.multiblock.ResolvedMultiblockDefinition;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerPreview;
import com.deepdaddyttv.energeticenvironments.registry.EEBlocks;
import java.util.List;
import java.util.Optional;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.BlockItemStateProperties;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.EntityBlock;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.RenderShape;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.level.block.state.properties.EnumProperty;
import net.minecraft.world.level.block.state.properties.IntegerProperty;
import net.minecraft.world.phys.BlockHitResult;
import org.jspecify.annotations.Nullable;

/**
 * Terra Miner controller. For now it is a preview tool, worked with an empty hand:
 * <ul>
 *   <li>right-click builds its tier from placeholder blocks, front towards the way the controller faces,</li>
 *   <li>right-click on a finished build assembles it into the tier's animated machine, and again takes it apart,</li>
 *   <li>sneak + right-click picks the next tier, or takes a finished build's blocks down again.</li>
 * </ul>
 * A controller set into a build made by hand finds out the build's tier and which way it faces by itself.
 * While a machine is assembled its building blocks are out of the world and the controller itself is not drawn.
 */
public final class TerraMinerControllerBlock extends Block implements EntityBlock {
    public static final EnumProperty<Direction> FACING = BlockStateProperties.HORIZONTAL_FACING;
    public static final IntegerProperty TIER = IntegerProperty.create("tier", 1, 5);
    public static final BooleanProperty FORMED = BooleanProperty.create("formed");
    private static final String[] ROMAN = {"I", "II", "III", "IV", "V"};

    public TerraMinerControllerBlock(final BlockBehaviour.Properties properties) {
        super(properties);
        registerDefaultState(stateDefinition.any().setValue(FACING, Direction.NORTH).setValue(TIER, 1).setValue(FORMED, false));
    }

    @Override
    protected void createBlockStateDefinition(final StateDefinition.Builder<Block, BlockState> builder) {
        builder.add(FACING, TIER, FORMED);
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
    public BlockEntity newBlockEntity(final BlockPos pos, final BlockState state) {
        return new TerraMinerControllerBlockEntity(pos, state);
    }

    @Override
    protected RenderShape getRenderShape(final BlockState state) {
        return state.getValue(FORMED) ? RenderShape.INVISIBLE : RenderShape.MODEL;
    }

    @Override
    protected InteractionResult useWithoutItem(final BlockState state, final Level level, final BlockPos pos, final Player player, final BlockHitResult hitResult) {
        if (!player.getMainHandItem().isEmpty()) {
            return InteractionResult.PASS;
        }
        if (level.isClientSide()) {
            return InteractionResult.SUCCESS;
        }
        if (state.getValue(FORMED)) {
            player.sendOverlayMessage(Component.translatable("ui.energeticenvironments.terra_miner.disassembled", name(state), disassemble(level, pos, state)));
            return InteractionResult.SUCCESS;
        }

        // a finished build around the controller counts whatever tier it is and whichever way it faces
        final Optional<BlockState> standing = TerraMinerPreview.findComplete(level, pos, state);
        if (standing.isPresent()) {
            final BlockState fitted = standing.get();
            if (fitted != state) {
                level.setBlock(pos, fitted, Block.UPDATE_ALL);
            }
            if (player.isSecondaryUseActive()) {
                player.sendOverlayMessage(Component.translatable("ui.energeticenvironments.terra_miner.dismantled", name(fitted),
                        TerraMinerPreview.dismantle(level, pos, fitted).count()));
            } else {
                assemble(level, pos, fitted);
                player.sendOverlayMessage(Component.translatable("ui.energeticenvironments.terra_miner.assembled", name(fitted)));
            }
            return InteractionResult.SUCCESS;
        }
        final String name = name(state);
        if (player.isSecondaryUseActive()) {
            cycleTier(state, level, pos, player, name);
            return InteractionResult.SUCCESS;
        }

        final TerraMinerPreview.Result result = TerraMinerPreview.build(level, pos, state);
        final String about = name(result.tier());
        final Component message = switch (result.outcome()) {
            case BUILT -> Component.translatable("ui.energeticenvironments.terra_miner.built", about, result.count());
            case UNFINISHED -> Component.translatable("ui.energeticenvironments.terra_miner.unfinished", about, result.count(),
                    result.pos().getX(), result.pos().getY(), result.pos().getZ());
            case DISMANTLED -> Component.translatable("ui.energeticenvironments.terra_miner.dismantled", about, result.count());
            case OBSTRUCTED -> Component.translatable("ui.energeticenvironments.terra_miner.obstructed", about, result.count(),
                    result.pos().getX(), result.pos().getY(), result.pos().getZ());
            case NO_DEFINITION -> Component.translatable("ui.energeticenvironments.terra_miner.no_definition", about);
        };
        player.sendOverlayMessage(message);
        return InteractionResult.SUCCESS;
    }

    /**
     * A controller set into a finished build takes on that build's tier and facing straight away, and whoever placed
     * it is told what a right-click will do.
     */
    @Override
    public void setPlacedBy(final Level level, final BlockPos pos, final BlockState state, final @Nullable LivingEntity placer, final ItemStack stack) {
        super.setPlacedBy(level, pos, state, placer, stack);
        if (level.isClientSide()) {
            return;
        }
        final Optional<BlockState> standing = TerraMinerPreview.findComplete(level, pos, state);
        if (standing.isPresent() && standing.get() != state) {
            level.setBlock(pos, standing.get(), Block.UPDATE_ALL);
        }
        if (placer instanceof Player player) {
            player.sendOverlayMessage(standing.isPresent()
                    ? Component.translatable("ui.energeticenvironments.terra_miner.found", name(standing.get()))
                    : Component.translatable("ui.energeticenvironments.terra_miner.placed", name(state)));
        }
    }

    /** The controller item set to build one tier, as listed in the creative tab. */
    public static ItemStack stackForTier(final int tier) {
        final ItemStack stack = new ItemStack(EEBlocks.TERRA_MINER_CONTROLLER.get());
        stack.set(DataComponents.BLOCK_STATE, BlockItemStateProperties.EMPTY.with(TIER, tier));
        stack.set(DataComponents.ITEM_NAME, Component.translatable("block.energeticenvironments.terra_miner_controller.tier", name(tier)));
        return stack;
    }

    @Override
    protected ItemStack getCloneItemStack(final LevelReader level, final BlockPos pos, final BlockState state, final boolean includeData) {
        return stackForTier(state.getValue(TIER));
    }

    private static String name(final BlockState state) {
        return name(state.getValue(TIER));
    }

    private static String name(final int tier) {
        return "Mk " + ROMAN[Math.clamp(tier, 1, ROMAN.length) - 1];
    }

    /**
     * Turns a finished build into its machine: the building blocks leave the world and the controller remembers where
     * the machine stands. Returns false, changing nothing, when the build around the controller is not finished.
     */
    public static boolean assemble(final Level level, final BlockPos pos, final BlockState state) {
        if (state.getValue(FORMED) || !TerraMinerPreview.isComplete(level, pos, state)) {
            return false;
        }
        final Optional<ResolvedMultiblockDefinition> definition = TerraMinerPreview.definitionFor(state.getBlock(), state.getValue(TIER));
        if (definition.isEmpty()) {
            return false;
        }
        final TerraMinerPreview.Stand stand = TerraMinerPreview.stand(definition.get(), state.getValue(FACING));
        TerraMinerPreview.clear(level, pos, state);
        level.setBlock(pos, state.setValue(FORMED, true), Block.UPDATE_ALL);
        if (level.getBlockEntity(pos) instanceof TerraMinerControllerBlockEntity controller) {
            controller.standAt(stand);
        }
        return true;
    }

    /** Turns an assembled machine back into its building blocks. Returns how many blocks came back. */
    public static int disassemble(final Level level, final BlockPos pos, final BlockState state) {
        if (!state.getValue(FORMED)) {
            return 0;
        }
        final BlockState apart = state.setValue(FORMED, false);
        level.setBlock(pos, apart, Block.UPDATE_ALL);
        return TerraMinerPreview.restore(level, pos, apart);
    }

    private void cycleTier(final BlockState state, final Level level, final BlockPos pos, final Player player, final String name) {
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
