package com.deepdaddyttv.energeticenvironments;

import com.deepdaddyttv.energeticenvironments.common.block.TerraMinerControllerBlock;
import com.deepdaddyttv.energeticenvironments.common.multiblock.MultiblockDefinitionManager;
import com.deepdaddyttv.energeticenvironments.gametest.EEGameTests;
import com.deepdaddyttv.energeticenvironments.registry.EEBlockEntities;
import com.deepdaddyttv.energeticenvironments.registry.EEBlocks;
import com.deepdaddyttv.energeticenvironments.registry.EEItems;
import com.deepdaddyttv.energeticenvironments.registry.EEMenus;
import com.mojang.logging.LogUtils;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.minecraft.world.item.CreativeModeTabs;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.BuildCreativeModeTabContentsEvent;
import org.slf4j.Logger;

@Mod(EnergeticEnvironments.MOD_ID)
public final class EnergeticEnvironments {
    public static final String MOD_ID = "energeticenvironments";
    public static final String MOD_NAME = "Energetic Environments";
    public static final Logger LOGGER = LogUtils.getLogger();

    public EnergeticEnvironments(final IEventBus modEventBus) {
        EEBlocks.register(modEventBus);
        EEItems.register(modEventBus);
        EEBlockEntities.register(modEventBus);
        EEMenus.register(modEventBus);
        EEGameTests.register(modEventBus);
        modEventBus.addListener(EEBlockEntities::registerCapabilities);
        modEventBus.addListener(EnergeticEnvironments::addCreativeTabItems);
        NeoForge.EVENT_BUS.addListener(MultiblockDefinitionManager::registerReloadListener);
        LOGGER.info("{} bootstrap initialized.", MOD_NAME);
    }

    private static void addCreativeTabItems(final BuildCreativeModeTabContentsEvent event) {
        if (event.getTabKey() == CreativeModeTabs.FUNCTIONAL_BLOCKS) {
            // one controller per tier, so a tier can be built without switching
            for (int tier = 1; tier <= 5; tier++) {
                event.accept(TerraMinerControllerBlock.stackForTier(tier));
            }
        }
    }
}
