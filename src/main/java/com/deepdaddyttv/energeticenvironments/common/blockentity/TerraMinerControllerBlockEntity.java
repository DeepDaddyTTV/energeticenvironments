package com.deepdaddyttv.energeticenvironments.common.blockentity;

import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerControllerBlock;
import com.deepdaddyttv.energeticenvironments.common.energy.NotifyingEnergyHandler;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerPreview;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerShapes;
import com.deepdaddyttv.energeticenvironments.registry.EEBlockEntities;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundBlockEntityDataPacket;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.neoforged.neoforge.transfer.ResourceHandler;
import net.neoforged.neoforge.transfer.energy.EnergyHandler;
import net.neoforged.neoforge.transfer.item.ItemResource;
import net.neoforged.neoforge.transfer.item.ItemStacksResourceHandler;
import org.jspecify.annotations.Nullable;

/**
 * Remembers where an assembled Terra Miner stands relative to its controller, so the machine can be drawn there.
 * The tier, the facing and whether a machine is assembled are kept on the block itself.
 *
 * While a machine is assembled its building blocks are out of the world and solid machine parts fill the space its
 * model takes up. The building blocks come back when it is taken apart, and also when the controller is removed.
 *
 * An assembled machine takes power at the socket on its top and hands out items at the hatch at its front. For now the
 * machine stores what it is given and mines nothing, so the hatch has nothing to give yet; nothing can be put in
 * through it.
 */
public final class TerraMinerControllerBlockEntity extends BlockEntity {
    /** Middle of the machine's footprint on the ground, measured from the controller block's lower north-west corner. */
    private float standX = 0.5F;
    private float standY;
    private float standZ = 0.5F;
    private int footprint = 1;
    /** How much of its own block the machine fills, in quarter blocks; all of it until the machine is assembled. */
    private long shape = -1L;
    /** From the controller to the block with the power socket and to the block with the item hatch, while assembled. */
    private @Nullable BlockPos port;
    private @Nullable BlockPos hatch;

    /** Placeholder sizes: power stored by a Mk I, four times as much each tier up, and taken in at a fiftieth of that a tick. */
    private static final int BASE_CAPACITY = 250_000;
    private static final int OUTPUT_SLOTS = 27;
    private final NotifyingEnergyHandler energy = new NotifyingEnergyHandler(BASE_CAPACITY, BASE_CAPACITY / 50, 0, this::setChanged);
    private final ItemStacksResourceHandler output = new ItemStacksResourceHandler(OUTPUT_SLOTS) {
        @Override
        public boolean isValid(final int index, final ItemResource resource) {
            return false;   // out only
        }

        @Override
        protected void onContentsChanged(final int index, final ItemStack previousContents) {
            setChanged();
        }
    };

    public TerraMinerControllerBlockEntity(final BlockPos pos, final BlockState blockState) {
        super(EEBlockEntities.TERRA_MINER_CONTROLLER.get(), pos, blockState);
    }

    public boolean isFormed() {
        return getBlockState().getValue(TerraMinerControllerBlock.FORMED);
    }

    public int tier() {
        return getBlockState().getValue(TerraMinerControllerBlock.TIER);
    }

    public Direction facing() {
        return getBlockState().getValue(TerraMinerControllerBlock.FACING);
    }

    public float standX() {
        return standX;
    }

    public float standY() {
        return standY;
    }

    public float standZ() {
        return standZ;
    }

    public int footprint() {
        return footprint;
    }

    /** How much of its own block the machine fills while assembled, as quarter-block bits. */
    public long shape() {
        return shape;
    }

    /** The power this machine has stored. */
    public NotifyingEnergyHandler energy() {
        return energy;
    }

    /** What the machine has to hand out at its hatch. */
    public ResourceHandler<ItemResource> output() {
        return output;
    }

    /** The machine's power input, offered by the block that holds its socket while it is assembled. */
    public @Nullable EnergyHandler energyAt(final BlockPos pos) {
        return isFormed() && port != null && pos.equals(worldPosition.offset(port)) ? energy : null;
    }

    /** The machine's item hatch, offered by the block that holds it while the machine is assembled. */
    public @Nullable ResourceHandler<ItemResource> itemsAt(final BlockPos pos) {
        return isFormed() && hatch != null && pos.equals(worldPosition.offset(hatch)) ? output : null;
    }

    /** The world positions of the socket and hatch blocks while assembled, or null. */
    public @Nullable BlockPos portPos() {
        return isFormed() && port != null ? worldPosition.offset(port) : null;
    }

    public @Nullable BlockPos hatchPos() {
        return isFormed() && hatch != null ? worldPosition.offset(hatch) : null;
    }

    /** Takes on the solid shape of the assembled machine: its own share of it, and where the socket and hatch are. */
    public void shapedAs(final TerraMinerShapes.@Nullable Layout layout) {
        shape = layout == null ? -1L : layout.bitsAt(BlockPos.ZERO);
        port = layout == null ? null : layout.port();
        hatch = layout == null ? null : layout.hatch();
        final int capacity = BASE_CAPACITY << 2 * (Math.clamp(tier(), 1, 5) - 1);
        energy.configure(capacity, capacity / 50, 0);
        setChanged();
    }

    /** Forgets the shape when the machine is taken apart. */
    public void unshaped() {
        shape = -1L;
        port = null;
        hatch = null;
        setChanged();
        if (level != null && !level.isClientSide()) {
            level.sendBlockUpdated(worldPosition, getBlockState(), getBlockState(), Block.UPDATE_CLIENTS);
        }
    }

    public void standAt(final TerraMinerPreview.Stand stand) {
        standX = stand.x();
        standY = stand.y();
        standZ = stand.z();
        footprint = stand.footprint();
        setChanged();
        if (level != null && !level.isClientSide()) {
            level.sendBlockUpdated(worldPosition, getBlockState(), getBlockState(), Block.UPDATE_CLIENTS);
        }
    }

    @Override
    public void onLoad() {
        super.onLoad();
        if (level != null && !level.isClientSide()) {
            TerraMinerShapes.warm(tier());
        }
    }

    @Override
    public void preRemoveSideEffects(final BlockPos pos, final BlockState state) {
        super.preRemoveSideEffects(pos, state);
        if (level != null && !level.isClientSide()) {
            if (state.getValue(TerraMinerControllerBlock.FORMED)) {
                TerraMinerControllerBlock.removeParts(level, pos, state, this);
                TerraMinerPreview.restore(level, pos, state);
            }
            for (final ItemStack stack : output.copyToList()) {
                if (!stack.isEmpty()) {
                    Block.popResource(level, pos, stack);
                }
            }
        }
    }

    @Override
    protected void saveAdditional(final ValueOutput output) {
        super.saveAdditional(output);
        output.putFloat("stand_x", standX);
        output.putFloat("stand_y", standY);
        output.putFloat("stand_z", standZ);
        output.putInt("footprint", footprint);
        output.putLong("shape", shape);
        if (port != null) {
            output.putIntArray("port", new int[] {port.getX(), port.getY(), port.getZ()});
        }
        if (hatch != null) {
            output.putIntArray("hatch", new int[] {hatch.getX(), hatch.getY(), hatch.getZ()});
        }
        output.putInt("energy", energy.getStoredEnergy());
        output.putInt("capacity", energy.getCapacity());
        this.output.serialize(output.child("output"));
    }

    @Override
    protected void loadAdditional(final ValueInput input) {
        super.loadAdditional(input);
        standX = input.getFloatOr("stand_x", 0.5F);
        standY = input.getFloatOr("stand_y", 0.0F);
        standZ = input.getFloatOr("stand_z", 0.5F);
        footprint = Math.max(input.getIntOr("footprint", 1), 1);
        shape = input.getLongOr("shape", -1L);
        port = input.getIntArray("port").filter(at -> at.length == 3).map(at -> new BlockPos(at[0], at[1], at[2])).orElse(null);
        hatch = input.getIntArray("hatch").filter(at -> at.length == 3).map(at -> new BlockPos(at[0], at[1], at[2])).orElse(null);
        final int capacity = Math.max(input.getIntOr("capacity", BASE_CAPACITY), 0);
        energy.configure(capacity, capacity / 50, 0);
        energy.loadStoredEnergy(input.getIntOr("energy", 0));
        input.child("output").ifPresent(this.output::deserialize);
    }

    @Override
    public CompoundTag getUpdateTag(final HolderLookup.Provider registries) {
        return saveWithoutMetadata(registries);
    }

    @Override
    public Packet<ClientGamePacketListener> getUpdatePacket() {
        return ClientboundBlockEntityDataPacket.create(this);
    }
}
