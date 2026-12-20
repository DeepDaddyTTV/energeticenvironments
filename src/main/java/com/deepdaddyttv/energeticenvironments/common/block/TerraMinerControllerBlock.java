package com.deepdaddyttv.energeticenvironments.common.block;

import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerControllerBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerPartBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.multiblock.ResolvedMultiblockDefinition;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerPreview;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerShapes;
import com.deepdaddyttv.energeticenvironments.registry.EEBlocks;
import com.deepdaddyttv.energeticenvironments.registry.EEItems;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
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
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.jspecify.annotations.Nullable;

/**
 * Terra Miner controller. For now it is a preview tool, worked with an empty hand:
 * <ul>
 *   <li>right-click builds its tier from placeholder blocks, front towards the way the controller faces,</li>
 *   <li>right-click on a finished build assembles it into the tier's animated machine, and again takes it apart,</li>
 *   <li>sneak + right-click picks the next tier, or takes a finished build's blocks down again.</li>
 * </ul>
 * A controller set into a build made by hand finds out the build's tier and which way it faces by itself.
 * While a machine is assembled its building blocks are out of the world, the controller itself is not drawn, and the
 * space the machine model takes up is filled with solid {@link TerraMinerPartBlock}s shaped to it (the controller takes
 * the shape of its own share).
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

    /** Assembled, the controller is shaped to the part of the machine inside its block, like the machine's other blocks. */
    @Override
    protected VoxelShape getShape(final BlockState state, final BlockGetter level, final BlockPos pos, final CollisionContext context) {
        if (state.getValue(FORMED) && level.getBlockEntity(pos) instanceof TerraMinerControllerBlockEntity controller) {
            return TerraMinerShapes.shape(controller.shape());
        }
        return Shapes.block();
    }

    @Override
    protected VoxelShape getOcclusionShape(final BlockState state) {
        return state.getValue(FORMED) ? Shapes.empty() : Shapes.block();
    }

    @Override
    protected boolean propagatesSkylightDown(final BlockState state) {
        return state.getValue(FORMED);
    }

    @Override
    protected float getShadeBrightness(final BlockState state, final BlockGetter level, final BlockPos pos) {
        return state.getValue(FORMED) ? 1.0F : super.getShadeBrightness(state, level, pos);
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

    /** The controller item that builds one tier, as listed in the creative tab. */
    public static ItemStack stackForTier(final int tier) {
        return new ItemStack(EEItems.terraMinerController(tier));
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
        final TerraMinerShapes.Layout layout = TerraMinerShapes.layout(state.getValue(TIER), state.getValue(FACING), stand.x(), stand.y(), stand.z()).orElse(null);
        if (level.getBlockEntity(pos) instanceof TerraMinerControllerBlockEntity controller) {
            controller.shapedAs(layout);
        }
        level.setBlock(pos, state.setValue(FORMED, true), Block.UPDATE_ALL);
        if (level.getBlockEntity(pos) instanceof TerraMinerControllerBlockEntity controller) {
            controller.standAt(stand);
        }
        if (layout != null) {
            placeParts(level, pos, layout);
            invalidateFittings(level, pos, layout);
        }
        return true;
    }

    /** Turns an assembled machine back into its building blocks. Returns how many blocks came back. */
    public static int disassemble(final Level level, final BlockPos pos, final BlockState state) {
        if (!state.getValue(FORMED)) {
            return 0;
        }
        final BlockState apart = state.setValue(FORMED, false);
        final TerraMinerControllerBlockEntity controller = level.getBlockEntity(pos) instanceof TerraMinerControllerBlockEntity found ? found : null;
        level.setBlock(pos, apart, Block.UPDATE_ALL);
        if (controller != null) {
            removeParts(level, pos, state, controller);
            controller.unshaped();
        }
        return TerraMinerPreview.restore(level, pos, apart);
    }

    /** Changes a block without telling its neighbours or dropping anything, as the building blocks are taken out. */
    private static final int QUIET = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS;

    /** Fills the blocks the machine takes up with solid parts, wherever nothing else stands. */
    private static void placeParts(final Level level, final BlockPos pos, final TerraMinerShapes.Layout layout) {
        final BlockState part = EEBlocks.TERRA_MINER_PART.get().defaultBlockState();
        for (final Map.Entry<BlockPos, Long> cell : layout.cells().entrySet()) {
            if (cell.getKey().equals(BlockPos.ZERO)) {
                continue;
            }
            final BlockPos at = pos.offset(cell.getKey());
            if (!level.isOutsideBuildHeight(at) && level.getBlockState(at).canBeReplaced() && level.setBlock(at, part, QUIET)
                    && level.getBlockEntity(at) instanceof TerraMinerPartBlockEntity placed) {
                placed.belongTo(pos, cell.getValue());
            }
        }
    }

    /**
     * Takes out the solid parts of the machine this controller stood for (given as it was while assembled). Parts of
     * other machines and anything else are left alone.
     */
    public static void removeParts(final Level level, final BlockPos pos, final BlockState formed, final TerraMinerControllerBlockEntity controller) {
        final Optional<TerraMinerShapes.Layout> layout = TerraMinerShapes.layout(formed.getValue(TIER), formed.getValue(FACING),
                controller.standX(), controller.standY(), controller.standZ());
        if (layout.isEmpty()) {
            return;
        }
        for (final BlockPos cell : layout.get().cells().keySet()) {
            final BlockPos at = pos.offset(cell);
            if (level.getBlockEntity(at) instanceof TerraMinerPartBlockEntity part && part.controllerPos().equals(pos)) {
                level.setBlock(at, Blocks.AIR.defaultBlockState(), QUIET);
            }
        }
        invalidateFittings(level, pos, layout.get());
    }

    /** Pipes and cables that were looking at the socket or hatch block look again. */
    private static void invalidateFittings(final Level level, final BlockPos pos, final TerraMinerShapes.Layout layout) {
        level.invalidateCapabilities(pos);
        if (layout.port() != null) {
            level.invalidateCapabilities(pos.offset(layout.port()));
        }
        if (layout.hatch() != null) {
            level.invalidateCapabilities(pos.offset(layout.hatch()));
        }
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
