package com.deepdaddyttv.energeticenvironments.registry;

import com.deepdaddyttv.energeticenvironments.EnergeticEnvironments;
import com.deepdaddyttv.energeticenvironments.common.block.EnergyCellBlock;
import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerControllerBlock;
import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerPartBlock;
import com.deepdaddyttv.energeticenvironments.common.block.WindGeneratorConnectorBlock;
import com.deepdaddyttv.energeticenvironments.common.block.WindGeneratorControllerBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.registries.DeferredBlock;
import net.neoforged.neoforge.registries.DeferredRegister;

public final class EEBlocks {
    private static final DeferredRegister.Blocks BLOCKS = DeferredRegister.createBlocks(EnergeticEnvironments.MOD_ID);

    public static final DeferredBlock<WindGeneratorControllerBlock> WIND_GENERATOR_CONTROLLER = BLOCKS.registerBlock("wind_generator_controller",
            WindGeneratorControllerBlock::new,
            () -> BlockBehaviour.Properties.of().mapColor(MapColor.METAL).strength(4.0F, 6.0F).sound(SoundType.METAL).requiresCorrectToolForDrops());
    public static final DeferredBlock<WindGeneratorConnectorBlock> WIND_GENERATOR_CONNECTOR = BLOCKS.registerBlock("wind_generator_connector",
            WindGeneratorConnectorBlock::new,
            () -> BlockBehaviour.Properties.of().mapColor(MapColor.COLOR_ORANGE).strength(4.0F, 6.0F).sound(SoundType.COPPER).requiresCorrectToolForDrops());
    public static final DeferredBlock<EnergyCellBlock> ENERGY_CELL = BLOCKS.registerBlock("energy_cell",
            EnergyCellBlock::new,
            () -> BlockBehaviour.Properties.of().mapColor(MapColor.COLOR_RED).strength(5.0F, 6.0F).sound(SoundType.METAL).requiresCorrectToolForDrops());
    public static final DeferredBlock<TerraMinerControllerBlock> TERRA_MINER_CONTROLLER = BLOCKS.registerBlock("terra_miner_controller",
            TerraMinerControllerBlock::new,
            () -> BlockBehaviour.Properties.of().mapColor(MapColor.EMERALD).strength(3.0F, 6.0F).sound(SoundType.METAL).dynamicShape());
    /** The solid, invisible blocks an assembled Terra Miner fills; they have no item and drop nothing. */
    public static final DeferredBlock<TerraMinerPartBlock> TERRA_MINER_PART = BLOCKS.registerBlock("terra_miner_part",
            TerraMinerPartBlock::new,
            () -> BlockBehaviour.Properties.of().mapColor(MapColor.METAL).strength(3.0F, 1200.0F).sound(SoundType.METAL)
                    .noOcclusion().dynamicShape().noLootTable().pushReaction(PushReaction.BLOCK)
                    .isValidSpawn((state, level, pos, type) -> false).isRedstoneConductor((state, level, pos) -> false)
                    .isSuffocating((state, level, pos) -> false).isViewBlocking((state, level, pos) -> false));

    private EEBlocks() {}

    public static void register(final IEventBus eventBus) {
        BLOCKS.register(eventBus);
    }
}
