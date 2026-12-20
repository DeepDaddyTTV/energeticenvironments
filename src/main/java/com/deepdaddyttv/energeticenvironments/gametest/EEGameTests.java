package com.deepdaddyttv.energeticenvironments.gametest;

import com.deepdaddyttv.energeticenvironments.EnergeticEnvironments;
import com.deepdaddyttv.energeticenvironments.common.EEConstants;
import java.util.function.Consumer;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.FunctionGameTestInstance;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.gametest.framework.TestData;
import net.minecraft.gametest.framework.TestEnvironmentDefinition;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.block.Rotation;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.event.RegisterGameTestsEvent;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;

/**
 * Registers every mod GameTest: a test function plus a test instance that binds it to a structure and timeout.
 */
public final class EEGameTests {
    private static final DeferredRegister<Consumer<GameTestHelper>> TEST_FUNCTIONS =
            DeferredRegister.create(Registries.TEST_FUNCTION, EnergeticEnvironments.MOD_ID);

    private static final Identifier WIND_TEST_PAD = EEConstants.id("wind_test_pad");

    private static final DeferredHolder<Consumer<GameTestHelper>, Consumer<GameTestHelper>> WIND_VALIDATE =
            TEST_FUNCTIONS.register("wind_validate_forms_and_links_connector", () -> WindGeneratorGameTests::validateFormsAndLinksConnector);
    private static final DeferredHolder<Consumer<GameTestHelper>, Consumer<GameTestHelper>> WIND_AUTOBUILD =
            TEST_FUNCTIONS.register("wind_autobuild_places_blocks_and_consumes_inventory", () -> WindGeneratorGameTests::autoBuildPlacesBlocksAndConsumesInventory);
    private static final DeferredHolder<Consumer<GameTestHelper>, Consumer<GameTestHelper>> WIND_CHARGES_CELL =
            TEST_FUNCTIONS.register("wind_formed_generator_charges_adjacent_energy_cell", () -> WindGeneratorGameTests::formedGeneratorChargesAdjacentEnergyCell);
    private static final DeferredHolder<Consumer<GameTestHelper>, Consumer<GameTestHelper>> WIND_BREAK_INVALIDATES =
            TEST_FUNCTIONS.register("wind_breaking_structure_invalidates_controller", () -> WindGeneratorGameTests::breakingStructureInvalidatesControllerAndDisconnectsConnector);

    private static final DeferredHolder<Consumer<GameTestHelper>, Consumer<GameTestHelper>> DATA_LOADS =
            TEST_FUNCTIONS.register("data_shipped_data_loads", () -> DataLoadGameTests::shippedDataLoads);
    private static final DeferredHolder<Consumer<GameTestHelper>, Consumer<GameTestHelper>> TERRA_MINER_PREVIEW =
            TEST_FUNCTIONS.register("terra_miner_controller_builds_and_takes_down", () -> TerraMinerGameTests::controllerBuildsAndTakesDown);
    private static final DeferredHolder<Consumer<GameTestHelper>, Consumer<GameTestHelper>> TERRA_MINER_SOLID =
            TEST_FUNCTIONS.register("terra_miner_assembled_machine_is_solid", () -> TerraMinerGameTests::assembledMachineIsSolid);

    private EEGameTests() {}

    public static void register(final IEventBus modEventBus) {
        TEST_FUNCTIONS.register(modEventBus);
        modEventBus.addListener(EEGameTests::registerTests);
    }

    private static void registerTests(final RegisterGameTestsEvent event) {
        final Holder<TestEnvironmentDefinition<?>> environment = event.registerEnvironment(EEConstants.id("default"));
        registerFunctionTest(event, environment, WIND_VALIDATE, WIND_TEST_PAD, 100);
        registerFunctionTest(event, environment, WIND_AUTOBUILD, WIND_TEST_PAD, 100);
        registerFunctionTest(event, environment, WIND_CHARGES_CELL, WIND_TEST_PAD, 120);
        registerFunctionTest(event, environment, WIND_BREAK_INVALIDATES, WIND_TEST_PAD, 120);
        registerFunctionTest(event, environment, DATA_LOADS, WIND_TEST_PAD, 20);
        registerFunctionTest(event, environment, TERRA_MINER_PREVIEW, WIND_TEST_PAD, 20);
        registerFunctionTest(event, environment, TERRA_MINER_SOLID, WIND_TEST_PAD, 20);
    }

    private static void registerFunctionTest(
            final RegisterGameTestsEvent event,
            final Holder<TestEnvironmentDefinition<?>> environment,
            final DeferredHolder<Consumer<GameTestHelper>, Consumer<GameTestHelper>> function,
            final Identifier structure,
            final int maxTicks) {
        final ResourceKey<Consumer<GameTestHelper>> key = function.getKey();
        final TestData<Holder<TestEnvironmentDefinition<?>>> data = new TestData<>(
                environment, structure, maxTicks, 0, true, Rotation.NONE, false, 1, 1, true, 0);
        event.registerTest(key.identifier(), new FunctionGameTestInstance(key, data));
    }
}
