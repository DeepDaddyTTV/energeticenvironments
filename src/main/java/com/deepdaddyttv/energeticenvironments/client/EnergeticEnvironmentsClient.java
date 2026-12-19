package com.deepdaddyttv.energeticenvironments.client;

import com.deepdaddyttv.energeticenvironments.EnergeticEnvironments;
import com.deepdaddyttv.energeticenvironments.client.model.MachineModels;
import com.deepdaddyttv.energeticenvironments.client.render.TerraMinerControllerRenderer;
import com.deepdaddyttv.energeticenvironments.client.screen.EnergyCellScreen;
import com.deepdaddyttv.energeticenvironments.client.screen.WindGeneratorControllerScreen;
import com.deepdaddyttv.energeticenvironments.common.EEConstants;
import com.deepdaddyttv.energeticenvironments.registry.EEBlockEntities;
import com.deepdaddyttv.energeticenvironments.registry.EEMenus;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.client.event.AddClientReloadListenersEvent;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;
import net.neoforged.neoforge.client.event.RegisterMenuScreensEvent;

@EventBusSubscriber(modid = EnergeticEnvironments.MOD_ID, value = Dist.CLIENT)
public final class EnergeticEnvironmentsClient {
    private EnergeticEnvironmentsClient() {}

    @SubscribeEvent
    public static void registerScreens(final RegisterMenuScreensEvent event) {
        event.register(EEMenus.WIND_GENERATOR_CONTROLLER.get(), WindGeneratorControllerScreen::new);
        event.register(EEMenus.ENERGY_CELL.get(), EnergyCellScreen::new);
    }

    @SubscribeEvent
    public static void registerRenderers(final EntityRenderersEvent.RegisterRenderers event) {
        event.registerBlockEntityRenderer(EEBlockEntities.TERRA_MINER_CONTROLLER.get(), TerraMinerControllerRenderer::new);
    }

    @SubscribeEvent
    public static void registerReloadListeners(final AddClientReloadListenersEvent event) {
        // machine models are read when first drawn; forget them whenever the resource packs change
        event.addListener(EEConstants.id("machine_models"), (ResourceManagerReloadListener) resourceManager -> MachineModels.clear());
    }
}
