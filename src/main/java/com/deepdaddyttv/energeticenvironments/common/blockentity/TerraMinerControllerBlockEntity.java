package com.deepdaddyttv.energeticenvironments.common.blockentity;

import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerControllerBlock;
import com.deepdaddyttv.energeticenvironments.common.multiblock.TerraMinerPreview;
import com.deepdaddyttv.energeticenvironments.registry.EEBlockEntities;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundBlockEntityDataPacket;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;

/**
 * Remembers where an assembled Terra Miner stands relative to its controller, so the machine can be drawn there.
 * The tier, the facing and whether a machine is assembled are kept on the block itself.
 *
 * While a machine is assembled its building blocks are out of the world. They come back when it is taken apart,
 * and also when the controller is removed.
 */
public final class TerraMinerControllerBlockEntity extends BlockEntity {
    /** Middle of the machine's footprint on the ground, measured from the controller block's lower north-west corner. */
    private float standX = 0.5F;
    private float standY;
    private float standZ = 0.5F;
    private int footprint = 1;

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
    public void preRemoveSideEffects(final BlockPos pos, final BlockState state) {
        super.preRemoveSideEffects(pos, state);
        if (level != null && !level.isClientSide() && state.getValue(TerraMinerControllerBlock.FORMED)) {
            TerraMinerPreview.restore(level, pos, state);
        }
    }

    @Override
    protected void saveAdditional(final ValueOutput output) {
        super.saveAdditional(output);
        output.putFloat("stand_x", standX);
        output.putFloat("stand_y", standY);
        output.putFloat("stand_z", standZ);
        output.putInt("footprint", footprint);
    }

    @Override
    protected void loadAdditional(final ValueInput input) {
        super.loadAdditional(input);
        standX = input.getFloatOr("stand_x", 0.5F);
        standY = input.getFloatOr("stand_y", 0.0F);
        standZ = input.getFloatOr("stand_z", 0.5F);
        footprint = Math.max(input.getIntOr("footprint", 1), 1);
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
