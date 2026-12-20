package com.deepdaddyttv.energeticenvironments.client.model;

import com.deepdaddyttv.energeticenvironments.EnergeticEnvironments;
import com.deepdaddyttv.energeticenvironments.common.EEConstants;
import com.deepdaddyttv.energeticenvironments.common.model.MachineModel;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.Identifier;

/**
 * Loads machine models from {@code assets/<namespace>/machine_models/<name>.bin} the first time each is drawn
 * and keeps them until the resource packs are reloaded.
 */
public final class MachineModels {
    private static final Map<String, Optional<MachineModel>> LOADED = new ConcurrentHashMap<>();

    private MachineModels() {}

    public static Optional<MachineModel> get(final String name) {
        return LOADED.computeIfAbsent(name, MachineModels::load);
    }

    public static Identifier file(final String name) {
        return EEConstants.id("machine_models/" + name + ".bin");
    }

    public static Identifier texture(final String name) {
        return EEConstants.id("textures/machine/" + name + ".png");
    }

    public static Identifier glowTexture(final String name) {
        return EEConstants.id("textures/machine/" + name + "_glow.png");
    }

    public static void clear() {
        LOADED.clear();
    }

    private static Optional<MachineModel> load(final String name) {
        try (InputStream stream = Minecraft.getInstance().getResourceManager().open(file(name))) {
            return Optional.of(MachineModel.read(stream));
        } catch (final IOException exception) {
            EnergeticEnvironments.LOGGER.error("Could not load machine model {}", name, exception);
            return Optional.empty();
        }
    }
}
