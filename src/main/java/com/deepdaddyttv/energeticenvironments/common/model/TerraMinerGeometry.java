package com.deepdaddyttv.energeticenvironments.common.model;

import java.util.Set;

/**
 * What the game knows about the Terra Miner models beyond their files: which file each tier uses, and the parts that
 * are drawn as light (the Mk IV star, the Mk V singularity and its jet). The renderer draws from these and the hit box
 * is made from them, so the two always agree.
 */
public final class TerraMinerGeometry {
    private TerraMinerGeometry() {}

    /** The Mk IV star: the part it sits on, its radius in model units, and the blocky stand-ins drawn in its place. */
    public static final String STAR_PART = "photosphere";
    public static final float STAR_RADIUS = 1.68F;
    public static final Set<String> STAR_STAND_INS = Set.of(STAR_PART, "chromosphere", "coronal_loops", "plasma_prominences");

    /** Mk V's singularity, in model units above the origin of the part that lifts, and its radius. */
    public static final float SINGULARITY_HEIGHT = 13.7475F;
    public static final float SINGULARITY_RADIUS = 1.9F;

    /** Mk V's polar jet starts at the top of the singularity, on the part that lifts, and ends under the power socket. */
    public static final float JET_FROM = 15.7F;

    /** The parts of a fittings file: the power socket, the mast that carries it on the lifting body, and the item hatch. */
    public static final String PORT_TERMINAL = "port_terminal";
    public static final String PORT_MAST = "port_mast";
    public static final String ITEM_HATCH = "item_hatch";

    /** The part that lifts while the machine runs. */
    public static final String BODY = "moving_body";

    public static String modelName(final int tier) {
        return "terra_miner_mk" + tier;
    }

    /** The power socket and item hatch of a tier, in a file of their own with the same layout as the model. */
    public static String fittingsName(final int tier) {
        return modelName(tier) + "_fittings";
    }

    /** Whether a part of a fittings file rides on the lifting body (moved up by {@link MachineModel#bodyLift}). */
    public static boolean ridesOnBody(final String part) {
        return PORT_MAST.equals(part);
    }
}
