package com.deepdaddyttv.energeticenvironments.registry;

import com.deepdaddyttv.energeticenvironments.EnergeticEnvironments;
import com.deepdaddyttv.energeticenvironments.common.blockentity.EnergyCellBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerControllerBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerPartBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.blockentity.WindGeneratorConnectorBlockEntity;
import com.deepdaddyttv.energeticenvironments.common.blockentity.WindGeneratorControllerBlockEntity;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.neoforged.neoforge.capabilities.Capabilities;
import net.neoforged.neoforge.capabilities.RegisterCapabilitiesEvent;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;

public final class EEBlockEntities {
    private static final DeferredRegister<BlockEntityType<?>> BLOCK_ENTITIES = DeferredRegister.create(BuiltInRegistries.BLOCK_ENTITY_TYPE, EnergeticEnvironments.MOD_ID);

    public static final DeferredHolder<BlockEntityType<?>, BlockEntityType<WindGeneratorControllerBlockEntity>> WIND_GENERATOR_CONTROLLER =
            BLOCK_ENTITIES.register("wind_generator_controller", () -> new BlockEntityType<>(WindGeneratorControllerBlockEntity::new, EEBlocks.WIND_GENERATOR_CONTROLLER.get()));
    public static final DeferredHolder<BlockEntityType<?>, BlockEntityType<WindGeneratorConnectorBlockEntity>> WIND_GENERATOR_CONNECTOR =
            BLOCK_ENTITIES.register("wind_generator_connector", () -> new BlockEntityType<>(WindGeneratorConnectorBlockEntity::new, EEBlocks.WIND_GENERATOR_CONNECTOR.get()));
    public static final DeferredHolder<BlockEntityType<?>, BlockEntityType<EnergyCellBlockEntity>> ENERGY_CELL =
            BLOCK_ENTITIES.register("energy_cell", () -> new BlockEntityType<>(EnergyCellBlockEntity::new, EEBlocks.ENERGY_CELL.get()));

    public static final DeferredHolder<BlockEntityType<?>, BlockEntityType<TerraMinerControllerBlockEntity>> TERRA_MINER_CONTROLLER =
            BLOCK_ENTITIES.register("terra_miner_controller", () -> new BlockEntityType<>(TerraMinerControllerBlockEntity::new, EEBlocks.TERRA_MINER_CONTROLLER.get()));
    public static final DeferredHolder<BlockEntityType<?>, BlockEntityType<TerraMinerPartBlockEntity>> TERRA_MINER_PART =
            BLOCK_ENTITIES.register("terra_miner_part", () -> new BlockEntityType<>(TerraMinerPartBlockEntity::new, EEBlocks.TERRA_MINER_PART.get()));

    private EEBlockEntities() {}

    public static void register(final net.neoforged.bus.api.IEventBus eventBus) {
        BLOCK_ENTITIES.register(eventBus);
    }

    public static void registerCapabilities(final RegisterCapabilitiesEvent event) {
        event.registerBlockEntity(Capabilities.Energy.BLOCK, WIND_GENERATOR_CONNECTOR.get(), (blockEntity, side) -> blockEntity.getEnergyHandler());
        event.registerBlockEntity(Capabilities.Energy.BLOCK, ENERGY_CELL.get(), (blockEntity, side) -> blockEntity.getEnergyHandler());
        // an assembled Terra Miner takes power at its socket on top and hands out items at its hatch, whichever of its
        // blocks those are (the controller itself or one of its parts)
        event.registerBlockEntity(Capabilities.Energy.BLOCK, TERRA_MINER_CONTROLLER.get(), (blockEntity, side) -> blockEntity.energyAt(blockEntity.getBlockPos()));
        event.registerBlockEntity(Capabilities.Item.BLOCK, TERRA_MINER_CONTROLLER.get(), (blockEntity, side) -> blockEntity.itemsAt(blockEntity.getBlockPos()));
        event.registerBlockEntity(Capabilities.Energy.BLOCK, TERRA_MINER_PART.get(),
                (blockEntity, side) -> blockEntity.controller().map(controller -> controller.energyAt(blockEntity.getBlockPos())).orElse(null));
        event.registerBlockEntity(Capabilities.Item.BLOCK, TERRA_MINER_PART.get(),
                (blockEntity, side) -> blockEntity.controller().map(controller -> controller.itemsAt(blockEntity.getBlockPos())).orElse(null));
    }
}
