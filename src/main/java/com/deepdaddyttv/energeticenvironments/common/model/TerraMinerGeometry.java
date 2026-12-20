package com.deepdaddyttv.energeticenvironments.common.model;

import java.util.Set;

/**
 * What the game knows about the Terra Miner models beyond their files: which file each tier uses, the parts that are
 * drawn as light (the Mk IV star, the Mk V singularity and its jet) and the parts of the fittings. The renderer draws
 * from these and the hit box is made from them, so the two always agree.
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

    /** Mk V's polar jet starts at the top of the singularity, on the part that lifts, and ends under the power intake. */
    public static final float JET_FROM = 15.7F;

    /**
     * The parts of a fittings file: the power intake on top, the mast that carries it on the lifting body, the item hatch
     * at the front, and the small module round the spot where the laser meets the ground with the pipe from it to the
     * hatch, and the lip under the lens that the laser comes out of, which rides on the lifting body too. Parts named
     * {@code port_flow_N} (the intake's lit sides, top to bottom) and {@code item_flow_N} (the pipe's couplings, from the
     * module out) light in turn, so light runs down into the machine where power comes in and out along the pipe where
     * items leave.
     */
    public static final String PORT_TERMINAL = "port_terminal";
    public static final String PORT_MAST = "port_mast";
    public static final String ITEM_HATCH = "item_hatch";
    public static final String ITEM_PIPE = "item_pipe";
    public static final String LASER_LIP = "laser_lip";
    private static final String PORT_FLOW = "port_flow_";
    private static final String ITEM_FLOW = "item_flow_";
    /** How many lengths of each run of light there are, and how many runs pass a point each second. */
    public static final int FLOWS = 3;
    public static final float FLOW_SPEED = 0.9F;

    /** The part that lifts while the machine runs. */
    public static final String BODY = "moving_body";

    public static String modelName(final int tier) {
        return "terra_miner_mk" + tier;
    }

    /** The power intake, item output and laser lip of a tier, in a file of their own with the same layout as the model. */
    public static String fittingsName(final int tier) {
        return modelName(tier) + "_fittings";
    }

    /** Whether a part of a fittings file rides on the lifting body (moved up by {@link MachineModel#bodyLift}). */
    public static boolean ridesOnBody(final String part) {
        return PORT_MAST.equals(part) || LASER_LIP.equals(part);
    }

    /** Which length of a run of light a fittings part is, counted along the way the light runs, or -1 for none. */
    public static int flowIndex(final String part) {
        final String number = part.startsWith(PORT_FLOW) ? part.substring(PORT_FLOW.length())
                : part.startsWith(ITEM_FLOW) ? part.substring(ITEM_FLOW.length()) : null;
        if (number == null || number.isEmpty() || !number.chars().allMatch(Character::isDigit)) {
            return -1;
        }
        return Integer.parseInt(number);
    }

    /**
     * How bright a length of a run of light is, from a quarter to full: a bright patch passes each length in turn,
     * {@link #FLOW_SPEED} times a second.
     */
    public static float flowLevel(final int index, final double seconds) {
        final double wave = 0.5 + 0.5 * Math.cos(2.0 * Math.PI * (seconds * FLOW_SPEED - index / (double) FLOWS));
        return (float) (0.25 + 0.75 * wave * wave * wave);
    }
}
