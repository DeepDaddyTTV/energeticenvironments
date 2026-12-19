package com.deepdaddyttv.energeticenvironments.common.multiblock;

import net.minecraft.util.StringRepresentable;

public enum MaterialGroup implements StringRepresentable {
    CONTROLLER("controller"),
    CONNECTOR("connector"),
    TOWER("tower"),
    BLADE("blade"),
    HUB("hub"),
    FRAME("frame"),
    ENERGY_CORE("energy_core"),
    UPGRADE("upgrade"),
    LASER_CORE("laser_core"),
    LASER_MATRIX("laser_matrix"),
    STABILIZER("stabilizer"),
    LASER_FOCUS("laser_focus"),
    STAR("star"),
    BLACK_HOLE("black_hole");

    private final String serializedName;

    MaterialGroup(final String serializedName) {
        this.serializedName = serializedName;
    }

    @Override
    public String getSerializedName() {
        return this.serializedName;
    }

    public String translationKey() {
        return "ui.energeticenvironments.material_group." + serializedName;
    }
}
