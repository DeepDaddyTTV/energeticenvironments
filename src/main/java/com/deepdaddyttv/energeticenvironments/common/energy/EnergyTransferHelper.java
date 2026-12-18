package com.deepdaddyttv.energeticenvironments.common.energy;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.Level;
import net.neoforged.neoforge.capabilities.Capabilities;
import net.neoforged.neoforge.transfer.energy.EnergyHandler;
import net.neoforged.neoforge.transfer.energy.EnergyHandlerUtil;

public final class EnergyTransferHelper {
    private EnergyTransferHelper() {}

    public static int pushEnergyToNeighbors(final Level level, final BlockPos sourcePos, final EnergyHandler source, final int maxTransfer) {
        int moved = 0;
        for (final Direction direction : Direction.values()) {
            final int remaining = maxTransfer - moved;
            if (remaining <= 0) {
                break;
            }
            final EnergyHandler target = level.getCapability(Capabilities.Energy.BLOCK, sourcePos.relative(direction), direction.getOpposite());
            if (target == null) {
                continue;
            }
            moved += EnergyHandlerUtil.move(source, target, remaining, null);
        }
        return moved;
    }
}
