package com.deepdaddyttv.energeticenvironments.common;

import com.deepdaddyttv.energeticenvironments.EnergeticEnvironments;
import net.minecraft.resources.Identifier;

public final class EEConstants {
    public static final String DATA_MULTIBLOCK_DIRECTORY = "multiblocks";
    public static final Identifier VANILLA_CHEST_GUI = Identifier.withDefaultNamespace("textures/gui/container/generic_54.png");

    private EEConstants() {}

    public static Identifier id(final String path) {
        return Identifier.fromNamespaceAndPath(EnergeticEnvironments.MOD_ID, path);
    }
}
