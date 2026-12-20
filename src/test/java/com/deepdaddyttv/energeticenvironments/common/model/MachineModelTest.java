package com.deepdaddyttv.energeticenvironments.common.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import org.joml.Matrix4f;
import org.joml.Vector3f;
import org.junit.jupiter.api.Test;

class MachineModelTest {
    private static final int[] FOOTPRINTS = {5, 7, 15, 19, 25};
    private static final int[] CYCLE_TICKS = {60, 60, 60, 60, 240};

    @Test
    void everyTerraMinerTierShipsAReadableModel() throws IOException {
        for (int tier = 1; tier <= FOOTPRINTS.length; tier++) {
            final String name = "terra_miner_mk" + tier;
            final MachineModel model = read(name);
            assertEquals(FOOTPRINTS[tier - 1], model.footprint(), name + " footprint");
            assertEquals(CYCLE_TICKS[tier - 1], model.cycleTicks(), name + " cycle");
            assertTrue(model.pulseEnd() > model.pulseStart() && model.pulseEnd() <= model.cycleTicks(), name + " pulse lies inside the cycle");
            assertTrue(model.lensHeight() > 0.0F && model.lensHeight() < model.footprint(), name + " lens height");
            assertTrue(model.indexOf("moving_body") >= 0, name + " has a lifting body");

            int quads = 0;
            for (int i = 0; i < model.partCount(); i++) {
                quads += model.part(i).quadCount();
            }
            assertTrue(quads > 1000, name + " has geometry");
            assertNotNull(resource("/assets/energeticenvironments/textures/machine/" + name + ".png"), name + " texture");
            assertNotNull(resource("/assets/energeticenvironments/textures/machine/" + name + "_glow.png"), name + " glow texture");
        }
    }

    @Test
    void posesStayFiniteAndTheBodyRestsAtTheStartOfTheCycle() throws IOException {
        for (int tier = 1; tier <= FOOTPRINTS.length; tier++) {
            final String name = "terra_miner_mk" + tier;
            final MachineModel model = read(name);
            final Matrix4f[] pose = model.newPose();
            model.pose(0.0F, pose);
            assertEquals(0.0F, model.bodyLift(pose), 1.0e-6F, name + " rests at the start");

            float highest = 0.0F;
            for (int tick = 0; tick <= model.cycleTicks(); tick++) {
                model.pose(tick / 20.0F, pose);
                for (final Matrix4f matrix : pose) {
                    assertTrue(matrix.isFinite(), name + " pose at tick " + tick);
                }
                highest = Math.max(highest, Math.abs(model.bodyLift(pose)));
            }
            assertTrue(highest > 0.05F && highest < model.footprint(), name + " body moves during the cycle, by " + highest);
        }
    }

    @Test
    void theStarAndTheLensCanBeFoundAndMeasured() throws IOException {
        final MachineModel mk4 = read("terra_miner_mk4");
        for (final String part : new String[] {"photosphere", "chromosphere", "coronal_loops", "plasma_prominences"}) {
            assertTrue(mk4.indexOf(part) >= 0, "Mk IV has its star part " + part);
        }
        final Matrix4f[] pose = mk4.newPose();
        final int star = mk4.indexOf("photosphere");
        for (int tick = 0; tick <= mk4.cycleTicks(); tick++) {
            mk4.pose(tick / 20.0F, pose);
            final float size = (float) Math.cbrt(Math.abs(pose[star].determinant3x3()));
            assertTrue(size > 0.9F && size < 1.2F, "the Mk IV star keeps about its size, " + size + " at tick " + tick);
            assertTrue(pose[star].m31() > 5.0F && pose[star].m31() < mk4.footprint(), "the Mk IV star sits inside the machine at tick " + tick);
        }
        for (int tier = 1; tier <= FOOTPRINTS.length; tier++) {
            final MachineModel model = read("terra_miner_mk" + tier);
            final int lens = model.indexOf("lit_lens");
            assertTrue(lens >= 0, "Mk " + tier + " has a lens");
            final Matrix4f[] lensPose = model.newPose();
            float least = Float.MAX_VALUE;
            float most = 0.0F;
            for (int tick = 0; tick <= model.cycleTicks(); tick++) {
                model.pose(tick / 20.0F, lensPose);
                final float growth = model.growth(lensPose, lens);
                least = Math.min(least, growth);
                most = Math.max(most, growth);
            }
            assertTrue(least >= 0.0F && most <= 2.0F && most > least, "Mk " + tier + " lens charges between " + least + " and " + most);
        }
    }

    @Test
    void mkVLeavesAClearPathForItsPolarJet() throws IOException {
        // the renderer draws the jet from the top of the singularity (15.7 on the moving body) up to the underside of the power intake
        final MachineModel mk5 = read("terra_miner_mk5");
        final MachineModel fittings = read("terra_miner_mk5_fittings");
        final float socket = fittings.bounds(fittings.indexOf(TerraMinerGeometry.PORT_TERMINAL))[1];
        final int body = mk5.indexOf("moving_body");
        final Matrix4f[] pose = mk5.newPose();
        final Vector3f low = new Vector3f();
        final Vector3f high = new Vector3f();
        final Vector3f point = new Vector3f();
        for (int tick = 0; tick <= mk5.cycleTicks(); tick += 20) {
            mk5.pose(tick / 20.0F, pose);
            pose[body].transformPosition(low.set(0.0F, TerraMinerGeometry.JET_FROM, 0.0F));
            high.set(0.0F, socket, 0.0F);
            for (int i = 0; i < mk5.partCount(); i++) {
                final float[] quads = mk5.part(i).quads();
                for (int q = 0; q < quads.length; q += MachineModel.QUAD_STRIDE) {
                    // a few points across each face, so a large face over the axis is caught too
                    for (int a = 0; a <= 4; a++) {
                        for (int b = 0; b <= 4; b++) {
                            final float s = a / 4.0F;
                            final float t = b / 4.0F;
                            point.set(corner(quads, q, 0, 0) * (1 - s) * (1 - t) + corner(quads, q, 1, 0) * s * (1 - t) + corner(quads, q, 3, 0) * (1 - s) * t + corner(quads, q, 2, 0) * s * t,
                                    corner(quads, q, 0, 1) * (1 - s) * (1 - t) + corner(quads, q, 1, 1) * s * (1 - t) + corner(quads, q, 3, 1) * (1 - s) * t + corner(quads, q, 2, 1) * s * t,
                                    corner(quads, q, 0, 2) * (1 - s) * (1 - t) + corner(quads, q, 1, 2) * s * (1 - t) + corner(quads, q, 3, 2) * (1 - s) * t + corner(quads, q, 2, 2) * s * t);
                            pose[i].transformPosition(point);
                            if (point.y > low.y && point.y < high.y) {
                                final float off = (float) Math.hypot(point.x - low.x, point.z - low.z);
                                assertTrue(off > 0.5F, mk5.part(i).name() + " reaches into the jet, " + off + " from its axis at height " + point.y + ", tick " + tick);
                            }
                        }
                    }
                }
            }
        }
        for (int leg = 1; leg <= 8; leg++) {
            assertTrue(mk5.indexOf(String.format("pylon_%02d", leg)) >= 0, "Mk V has pylon " + leg);
        }
    }

    @Test
    void everyLitBarFillsAndEmptiesFromOneLevel() throws IOException {
        // per tier: stacks of lit bars, each bottom to top; a stack's sections fill one after another, every stack in step
        final String[][][] stacks = {
            {{"lit_coil_01", "lit_coil_02"}, {"lit_capacitor_left"}, {"lit_capacitor_right"}},
            {{"lit_coil_01", "lit_coil_02", "lit_coil_03", "lit_coil_04"}, {"lit_capacitor_left"}, {"lit_capacitor_right"}},
            {{"lit_cell_0", "lit_cell_1"}, {"lit_bank_left"}, {"lit_bank_right"}},
            {{"lit_bank_left"}, {"lit_bank_right"}},
        };
        for (int tier = 1; tier <= stacks.length; tier++) {
            final MachineModel model = read("terra_miner_mk" + tier);
            final Matrix4f[] pose = model.newPose();
            // every bar at its full height, measured on the body
            final Map<String, float[]> full = new HashMap<>();
            for (int tick = 0; tick < model.cycleTicks(); tick++) {
                model.pose(tick / 20.0F, pose);
                for (final String[] stack : stacks[tier - 1]) {
                    for (final String bar : stack) {
                        full.merge(bar, span(model, pose, bar), (was, now) -> now[1] - now[0] > was[1] - was[0] ? now : was);
                    }
                }
            }
            boolean lit = false;
            for (int tick = 0; tick < model.cycleTicks(); tick++) {
                model.pose(tick / 20.0F, pose);
                float level = Float.NaN;
                for (final String[] stack : stacks[tier - 1]) {
                    final float bottom = full.get(stack[0])[0];
                    final float top = full.get(stack[stack.length - 1])[1];
                    boolean underFull = true;
                    for (final String bar : stack) {
                        final float[] whole = full.get(bar);
                        final float[] now = span(model, pose, bar);
                        final String where = "Mk " + tier + " " + bar + " at tick " + tick;
                        assertEquals(whole[0], now[0], 0.01F, where + " grows from its bottom");
                        final float share = (now[1] - now[0]) / (whole[1] - whole[0]);
                        if (share > 0.02F) {
                            assertTrue(underFull, where + " lights while a bar under it is not full");
                            lit = true;
                        }
                        // a bar part way up shows the level; a single bar always does
                        if (share > 0.02F && share < 0.98F || stack.length == 1) {
                            final float here = (now[1] - bottom) / (top - bottom);
                            if (Float.isNaN(level)) {
                                level = here;
                            }
                            assertEquals(level, here, 0.05F, where + " keeps step with the other bars");
                        }
                        underFull = share > 0.98F;
                    }
                }
            }
            assertTrue(lit, "Mk " + tier + " bars light up during the cycle");
        }
    }

    /** The lowest and highest point of a part as posed, measured from the lifting body's rest height. */
    private static float[] span(final MachineModel model, final Matrix4f[] pose, final String name) {
        final int part = model.indexOf(name);
        assertTrue(part >= 0, name + " exists");
        final float lift = model.bodyLift(pose);
        final float[] quads = model.part(part).quads();
        final Vector3f point = new Vector3f();
        float low = Float.MAX_VALUE;
        float high = -Float.MAX_VALUE;
        for (int q = 0; q < quads.length; q += MachineModel.QUAD_STRIDE) {
            for (int c = 0; c < 4; c++) {
                pose[part].transformPosition(point.set(corner(quads, q, c, 0), corner(quads, q, c, 1), corner(quads, q, c, 2)));
                low = Math.min(low, point.y - lift);
                high = Math.max(high, point.y - lift);
            }
        }
        return new float[] {low, high};
    }

    /** A quarter of a pixel. */
    private static final float TOUCH = 1.0F / 64.0F;

    @Test
    void everyTierHasAPowerSocketOnTopAndAnItemHatchAtTheFront() throws IOException {
        for (int tier = 1; tier <= FOOTPRINTS.length; tier++) {
            final String name = "terra_miner_mk" + tier;
            final MachineModel model = read(name);
            final MachineModel fittings = read(TerraMinerGeometry.fittingsName(tier));
            final int terminal = fittings.indexOf(TerraMinerGeometry.PORT_TERMINAL);
            final int mast = fittings.indexOf(TerraMinerGeometry.PORT_MAST);
            final int hatch = fittings.indexOf(TerraMinerGeometry.ITEM_HATCH);
            assertTrue(terminal >= 0 && mast >= 0 && hatch >= 0, name + " fittings have a socket, a mast and a hatch");

            // the socket's top is flush with a block, over the middle, so a cable in the block above sits on it
            final float[] socket = fittings.bounds(terminal);
            assertEquals(Math.round(socket[4]), socket[4], 1.0e-5F, name + " socket top");
            assertEquals(0.0F, socket[0] + socket[3], 1.0e-5F, name + " socket is centred across");
            assertEquals(0.0F, socket[2] + socket[5], 1.0e-5F, name + " socket is centred front to back");

            // through the whole cycle the mast stays inside the socket and no part of the model reaches into it
            final float[] rod = fittings.bounds(mast);
            final Matrix4f[] pose = model.newPose();
            final Vector3f corner = new Vector3f();
            for (int tick = 0; tick < model.cycleTicks(); tick++) {
                model.pose(tick / 20.0F, pose);
                final float lift = model.bodyLift(pose);
                assertTrue(rod[4] + lift < socket[4] && rod[4] + lift >= socket[1] - 1.0e-4F, name + " mast leaves its socket at tick " + tick);
                for (int i = 0; i < model.partCount(); i++) {
                    final float[] quads = model.part(i).quads();
                    if (MachineModel.squashedFlat(pose[i])) {
                        continue;
                    }
                    for (int q = 0; q < quads.length; q += MachineModel.QUAD_STRIDE) {
                        for (int c = 0; c < 4; c++) {
                            pose[i].transformPosition(corner.set(corner(quads, q, c, 0), corner(quads, q, c, 1), corner(quads, q, c, 2)));
                            // a quarter of a pixel of touching is let through, as tools/make_fittings.py does: it never shows
                            final boolean inside = corner.x > socket[0] + TOUCH && corner.x < socket[3] - TOUCH && corner.z > socket[2] + TOUCH
                                    && corner.z < socket[5] - TOUCH && corner.y > socket[1] + TOUCH && corner.y < socket[4] - TOUCH;
                            assertTrue(!inside, name + " " + model.part(i).name() + " reaches into the socket at tick " + tick);
                        }
                    }
                }
            }

            // the hatch stands on the ground with its face on the front edge
            final float[] box = fittings.bounds(hatch);
            assertEquals(0.0F, box[1], 1.0e-5F, name + " hatch stands on the ground");
            assertEquals(-model.footprint() / 2.0F, box[2], 1.0e-5F, name + " hatch face is on the front edge");

            // a small module stands on the ground round the middle, where the laser meets the ground, and a pipe runs from it
            // to the hatch; it is narrow, well inside the legs, and never higher than a block
            final int pipe = fittings.indexOf(TerraMinerGeometry.ITEM_PIPE);
            assertTrue(pipe >= 0, name + " fittings have a module and pipe");
            final float[] run = fittings.bounds(pipe);
            assertEquals(0.0F, run[1], 1.0e-5F, name + " module stands on the ground");
            float reach = run[2];
            for (int k = 0; k < TerraMinerGeometry.FLOWS; k++) {
                reach = Math.min(reach, fittings.bounds(fittings.indexOf("item_flow_" + k))[2]);
            }
            assertTrue(reach <= box[5] + 1.0e-4F && run[5] > 0.0F && run[5] < model.footprint() / 4.0F, name + " pipe reaches from the hatch to the module round the middle");
            assertTrue(run[3] < model.footprint() / 4.0F && run[0] > -model.footprint() / 4.0F, name + " module and pipe keep to the middle");
            assertTrue(run[4] <= 1.25F, name + " module is low");

            final String texture = "/assets/energeticenvironments/textures/machine/" + TerraMinerGeometry.fittingsName(tier);
            assertNotNull(resource(texture + ".png"), name + " fittings texture");
            assertNotNull(resource(texture + "_glow.png"), name + " fittings glow texture");
        }
    }

    @Test
    void lightRunsDownTheIntakeAndOutAlongThePipe() throws IOException {
        for (int tier = 1; tier <= FOOTPRINTS.length; tier++) {
            final String name = "terra_miner_mk" + tier;
            final MachineModel fittings = read(TerraMinerGeometry.fittingsName(tier));
            float above = Float.MAX_VALUE;
            float nearest = -1.0F;
            for (int k = 0; k < TerraMinerGeometry.FLOWS; k++) {
                // the intake's lit sides, each lower than the one before
                final int port = fittings.indexOf("port_flow_" + k);
                assertTrue(port >= 0 && fittings.part(port).anyLit(), name + " intake has lit length " + k);
                assertEquals(k, TerraMinerGeometry.flowIndex("port_flow_" + k));
                final float top = fittings.bounds(port)[4];
                assertTrue(top < above, name + " intake length " + k + " is below the one before");
                above = top;

                // the pipe's couplings, the first of each further out than the one before
                final int item = fittings.indexOf("item_flow_" + k);
                assertTrue(item >= 0 && fittings.part(item).anyLit(), name + " pipe has lit coupling " + k);
                final float start = fittings.bounds(item)[5];
                assertTrue(nearest < 0.0F || start < nearest, name + " pipe coupling " + k + " is further out than the one before");
                nearest = start;
            }
        }
        assertEquals(-1, TerraMinerGeometry.flowIndex(TerraMinerGeometry.PORT_MAST));
        assertEquals(-1, TerraMinerGeometry.flowIndex("item_flow_"));
        // a bright patch passes each length in turn
        final double step = 1.0 / (TerraMinerGeometry.FLOWS * TerraMinerGeometry.FLOW_SPEED);
        for (int k = 0; k < TerraMinerGeometry.FLOWS; k++) {
            assertEquals(1.0F, TerraMinerGeometry.flowLevel(k, k * step), 1.0e-4F, "length " + k + " is brightest in its turn");
            assertTrue(TerraMinerGeometry.flowLevel(k, (k + 1.5) * step) < 0.3F, "length " + k + " dims after its turn");
        }
    }

    @Test
    void theLaserComesOutOfALipUnderTheLens() throws IOException {
        for (int tier = 1; tier <= FOOTPRINTS.length; tier++) {
            final String name = "terra_miner_mk" + tier;
            final MachineModel model = read(name);
            final MachineModel fittings = read(TerraMinerGeometry.fittingsName(tier));
            final int lip = fittings.indexOf(TerraMinerGeometry.LASER_LIP);
            assertTrue(lip >= 0 && fittings.part(lip).anyLit(), name + " has a lit laser lip");
            assertTrue(TerraMinerGeometry.ridesOnBody(TerraMinerGeometry.LASER_LIP), "the lip rides on the body");

            // centred under the lens, reaching below it by a few pixels and up into the emitter
            final float[] box = fittings.bounds(lip);
            final float lens = model.lensHeight();
            assertEquals(0.0F, box[0] + box[3], 1.0e-4F, name + " lip is centred across");
            assertEquals(0.0F, box[2] + box[5], 1.0e-4F, name + " lip is centred front to back");
            assertTrue(box[1] <= lens - 2.0F / 16.0F && box[1] > lens - 1.0F, name + " lip hangs a little below the lens");
            assertTrue(box[4] > lens && box[4] < lens + 0.5F, name + " lip reaches up into the emitter");

            // its bore leaves the beam's core and bright shells clear (MachineEffects.laser: half widths up to 2.5 units)
            final float clear = 2.5F * model.footprint() / 80.0F;
            final float[] quads = fittings.part(lip).quads();
            for (int q = 0; q < quads.length; q += MachineModel.QUAD_STRIDE) {
                for (int c = 0; c < 4; c++) {
                    final float x = Math.abs(corner(quads, q, c, 0));
                    final float z = Math.abs(corner(quads, q, c, 2));
                    final float out = Math.max(Math.max(x, z), (x + z) / (float) Math.sqrt(2.0));
                    assertTrue(out >= clear - 1.0e-4F, name + " lip reaches into the beam");
                }
            }

            // as the body moves, it never comes down onto the module on the ground
            final float module = fittings.bounds(fittings.indexOf(TerraMinerGeometry.ITEM_PIPE))[4];
            final Matrix4f[] pose = model.newPose();
            for (int tick = 0; tick < model.cycleTicks(); tick++) {
                model.pose(tick / 20.0F, pose);
                assertTrue(box[1] + model.bodyLift(pose) > module, name + " lip comes down onto the module at tick " + tick);
            }
        }
    }

    /** One coordinate (0 x, 1 y, 2 z) of one corner of a quad, in the part's own space. */
    private static float corner(final float[] quads, final int quad, final int corner, final int axis) {
        return quads[quad + 4 + corner * 5 + axis];
    }

    @Test
    void rejectsFilesThatAreNotMachineModels() {
        assertThrows(IOException.class, () -> MachineModel.read(new ByteArrayInputStream(new byte[] {'n', 'o', 'p', 'e', 0, 0, 0, 0})));
    }

    private static MachineModel read(final String name) throws IOException {
        try (InputStream stream = resource("/assets/energeticenvironments/machine_models/" + name + ".bin")) {
            assertNotNull(stream, name + " model file");
            return MachineModel.read(stream);
        }
    }

    private static InputStream resource(final String path) {
        return MachineModelTest.class.getResourceAsStream(path);
    }
}
