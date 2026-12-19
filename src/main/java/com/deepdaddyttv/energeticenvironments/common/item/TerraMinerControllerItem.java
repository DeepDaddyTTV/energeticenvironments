package com.deepdaddyttv.energeticenvironments.common.item;

import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerControllerBlock;
import java.util.Map;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import org.jspecify.annotations.Nullable;

/**
 * The Terra Miner controller as an item for one tier. Every tier places the same controller block, already set to
 * that tier, so each tier has its own entry in item lists.
 */
public final class TerraMinerControllerItem extends BlockItem {
    private final int tier;

    public TerraMinerControllerItem(final Block block, final int tier, final Item.Properties properties) {
        super(block, properties);
        this.tier = tier;
    }

    public int tier() {
        return tier;
    }

    @Override
    protected @Nullable BlockState getPlacementState(final BlockPlaceContext context) {
        final BlockState state = super.getPlacementState(context);
        return state == null ? null : state.setValue(TerraMinerControllerBlock.TIER, tier);
    }

    /** Only the first tier stands for the block itself, the others are extra ways to place it. */
    @Override
    public void registerBlocks(final Map<Block, Item> blockToItem, final Item item) {
        if (tier == 1) {
            super.registerBlocks(blockToItem, item);
        }
    }
}
