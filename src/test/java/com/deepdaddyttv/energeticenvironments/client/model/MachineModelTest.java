package com.deepdaddyttv.energeticenvironments.client.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import org.joml.Matrix4f;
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
