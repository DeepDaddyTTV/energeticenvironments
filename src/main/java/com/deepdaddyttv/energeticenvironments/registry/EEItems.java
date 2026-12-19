package com.deepdaddyttv.energeticenvironments.registry;

import com.deepdaddyttv.energeticenvironments.EnergeticEnvironments;
import com.deepdaddyttv.energeticenvironments.common.item.TerraMinerControllerItem;
import com.deepdaddyttv.energeticenvironments.common.item.WindSurveyToolItem;
import java.util.List;
import java.util.stream.IntStream;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.registries.DeferredItem;
import net.neoforged.neoforge.registries.DeferredRegister;

public final class EEItems {
    private static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(EnergeticEnvironments.MOD_ID);

    public static final DeferredItem<BlockItem> WIND_GENERATOR_CONTROLLER = ITEMS.registerSimpleBlockItem(EEBlocks.WIND_GENERATOR_CONTROLLER);
    public static final DeferredItem<BlockItem> WIND_GENERATOR_CONNECTOR = ITEMS.registerSimpleBlockItem(EEBlocks.WIND_GENERATOR_CONNECTOR);
    public static final DeferredItem<BlockItem> ENERGY_CELL = ITEMS.registerSimpleBlockItem(EEBlocks.ENERGY_CELL);
    /** One controller item per tier, Mk I to Mk V. The first keeps the block's own id. */
    public static final List<DeferredItem<TerraMinerControllerItem>> TERRA_MINER_CONTROLLERS = IntStream.rangeClosed(1, 5)
            .mapToObj(tier -> ITEMS.registerItem(tier == 1 ? "terra_miner_controller" : "terra_miner_controller_mk" + tier,
                    properties -> new TerraMinerControllerItem(EEBlocks.TERRA_MINER_CONTROLLER.get(), tier, properties)))
            .toList();
    public static final DeferredItem<WindSurveyToolItem> WIND_SURVEY_TOOL = ITEMS.registerItem("wind_survey_tool",
            WindSurveyToolItem::new,
            p -> p.stacksTo(1));

    private EEItems() {}

    /** The controller item that places a controller set to the given tier, 1 to 5. */
    public static TerraMinerControllerItem terraMinerController(final int tier) {
        return TERRA_MINER_CONTROLLERS.get(Math.clamp(tier, 1, TERRA_MINER_CONTROLLERS.size()) - 1).get();
    }

    public static void register(final IEventBus eventBus) {
        ITEMS.register(eventBus);
    }
}
