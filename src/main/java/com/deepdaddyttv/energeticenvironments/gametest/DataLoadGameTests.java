package com.deepdaddyttv.energeticenvironments.gametest;

import com.deepdaddyttv.energeticenvironments.common.EEConstants;
import com.deepdaddyttv.energeticenvironments.common.multiblock.MultiblockDefinitionManager;
import com.deepdaddyttv.energeticenvironments.registry.EEBlocks;
import java.util.List;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.resources.ResourceKey;

/**
 * Checks that shipped data files (recipes, loot tables, multiblock definitions) load on the current game version.
 */
public final class DataLoadGameTests {
    private static final List<String> RECIPES = List.of("energy_cell", "wind_generator_connector", "wind_generator_controller", "wind_survey_tool");
    private static final List<String> BLOCK_LOOT = List.of("energy_cell", "wind_generator_connector", "wind_generator_controller");

    private DataLoadGameTests() {}

    public static void shippedDataLoads(final GameTestHelper helper) {
        final var recipes = helper.getLevel().recipeAccess();
        for (final String recipe : RECIPES) {
            helper.assertTrue(recipes.byKey(ResourceKey.create(Registries.RECIPE, EEConstants.id(recipe))).isPresent(), "Missing recipe " + recipe);
        }

        final var lootTables = helper.getLevel().getServer().reloadableRegistries();
        for (final String block : BLOCK_LOOT) {
            final var key = ResourceKey.create(Registries.LOOT_TABLE, EEConstants.id("blocks/" + block));
            helper.assertTrue(lootTables.lookup().lookup(Registries.LOOT_TABLE).flatMap(lookup -> lookup.get(key)).isPresent(), "Missing loot table blocks/" + block);
        }

        helper.assertTrue(
                MultiblockDefinitionManager.definitionsForController(EEBlocks.WIND_GENERATOR_CONTROLLER.get()).size() == 5,
                "Expected 5 wind generator tier definitions.");
        helper.succeed();
    }
}
