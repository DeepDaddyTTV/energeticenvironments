package com.deepdaddyttv.energeticenvironments.common.blockentity;

import com.deepdaddyttv.energeticenvironments.registry.EEBlockEntities;
import java.util.Optional;
import net.minecraft.core.BlockPos;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundBlockEntityDataPacket;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;

/**
 * One block of an assembled Terra Miner: which controller it belongs to and how much of the block the machine fills,
 * in quarter blocks. The client needs both, for the hit box and for picking the machine.
 */
public final class TerraMinerPartBlockEntity extends BlockEntity {
    /** From this block to its controller. */
    private int toX;
    private int toY;
    private int toZ;
    /** The quarter-block cells the machine fills here; all of them until the controller says otherwise. */
    private long shape = -1L;

    public TerraMinerPartBlockEntity(final BlockPos pos, final BlockState blockState) {
        super(EEBlockEntities.TERRA_MINER_PART.get(), pos, blockState);
    }

    /** Ties this block to its controller. Called right after the block is placed, in the same tick. */
    public void belongTo(final BlockPos controller, final long shape) {
        toX = controller.getX() - worldPosition.getX();
        toY = controller.getY() - worldPosition.getY();
        toZ = controller.getZ() - worldPosition.getZ();
        this.shape = shape;
        setChanged();
    }

    public BlockPos controllerPos() {
        return worldPosition.offset(toX, toY, toZ);
    }

    public long shape() {
        return shape;
    }

    /** The controller this block belongs to, when it is loaded and still there. */
    public Optional<TerraMinerControllerBlockEntity> controller() {
        if (level == null) {
            return Optional.empty();
        }
        final BlockPos pos = controllerPos();
        return level.isLoaded(pos) && level.getBlockEntity(pos) instanceof TerraMinerControllerBlockEntity controller ? Optional.of(controller) : Optional.empty();
    }

    @Override
    protected void saveAdditional(final ValueOutput output) {
        super.saveAdditional(output);
        output.putIntArray("controller", new int[] {toX, toY, toZ});
        output.putLong("shape", shape);
    }

    @Override
    protected void loadAdditional(final ValueInput input) {
        super.loadAdditional(input);
        final int[] to = input.getIntArray("controller").orElse(new int[0]);
        if (to.length == 3) {
            toX = to[0];
            toY = to[1];
            toZ = to[2];
        }
        shape = input.getLongOr("shape", -1L);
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
