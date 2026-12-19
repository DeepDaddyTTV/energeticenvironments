package com.deepdaddyttv.energeticenvironments.client.render;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import javax.imageio.ImageIO;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import org.junit.jupiter.api.Test;

class MachineEffectsTest {
    @Test
    void theViewIsTurnedIntoTheMachinesOwnSpace() {
        // a machine whose ground centre stands 3 blocks east of the camera, turned to face east, seen by a camera looking north
        final Matrix4f machine = new Matrix4f().translation(3.0F, -2.0F, 0.0F).rotateY((float) Math.toRadians(-90.0));
        final MachineEffects.View view = new MachineEffects.View(machine, new Quaternionf());
        // the machine's front is its -z and faces east, so the camera, west of it, stands 3 blocks behind it on its +z, and 2 up
        assertEquals(0.0F, view.eye.x, 1.0e-5F);
        assertEquals(2.0F, view.eye.y, 1.0e-5F);
        assertEquals(3.0F, view.eye.z, 1.0e-5F);
        // the camera's right is world east, which is the way the machine's front faces
        assertEquals(0.0F, view.right.x, 1.0e-5F);
        assertEquals(-1.0F, view.right.z, 1.0e-5F);
        assertEquals(1.0F, view.up.y, 1.0e-5F);
    }

    @Test
    void theGlowLayerSitsJustOffTheFacesItLights() {
        // a part moved, turned a twelfth of a turn and squashed, as a lit bar is while it fills
        final Matrix4f pose = new Matrix4f().translation(5.0F, 1.0F, 2.0F).rotateY((float) Math.toRadians(30.0)).scale(2.0F, 0.25F, 1.0F);
        final Matrix3f back = pose.get3x3(new Matrix3f()).invert();
        final Matrix3f forward = pose.get3x3(new Matrix3f());
        // a face that points up is lifted straight up, by the lift and no more, however squashed the part is
        final Vector3f up = forward.transform(MachineEffects.glowLift(back, 0.0F, 1.0F, 0.0F, new Vector3f()));
        assertEquals(0.0F, up.x, 1.0e-6F);
        assertEquals(MachineEffects.GLOW_LIFT, up.y, 1.0e-6F);
        assertEquals(0.0F, up.z, 1.0e-6F);
        // a face that points along the part's own x ends up pointing that way as drawn
        final Vector3f side = forward.transform(MachineEffects.glowLift(back, 1.0F, 0.0F, 0.0F, new Vector3f()));
        final Vector3f expected = new Vector3f(1.0F, 0.0F, 0.0F).rotateY((float) Math.toRadians(30.0)).mul(MachineEffects.GLOW_LIFT);
        assertEquals(expected.x, side.x, 1.0e-6F);
        assertEquals(expected.z, side.z, 1.0e-6F);
        assertEquals(MachineEffects.GLOW_LIFT, side.length(), 1.0e-6F);
        // small enough not to show as a gap, large enough to stay clear of the faces it lights
        assertTrue(MachineEffects.GLOW_LIFT >= 1.0F / 256.0F && MachineEffects.GLOW_LIFT <= 1.0F / 32.0F);
    }

    @Test
    void aBarSwitchedOffIsNotDrawnButAFillingOneIs() {
        final Matrix4f base = new Matrix4f().translation(3.0F, 2.0F, 1.0F).rotateY((float) Math.toRadians(45.0)).scale(1.5F);
        // switched off: the models keep x and z and scale y to a thousandth
        assertTrue(MachineEffects.squashedFlat(new Matrix4f(base).scale(0.96F, 0.001F, 0.96F)));
        // the first step of a fill, a hundredth of the bar, is still drawn
        assertFalse(MachineEffects.squashedFlat(new Matrix4f(base).scale(1.0F, 0.01F, 1.0F)));
        assertFalse(MachineEffects.squashedFlat(base));
        assertTrue(MachineEffects.squashedFlat(new Matrix4f().zero()));
    }

    @Test
    void theEffectTexturesShipAndTile() throws IOException {
        for (final String name : new String[] {"star_surface", "star_cells", "singularity_stars", "white"}) {
            try (InputStream stream = MachineEffectsTest.class.getResourceAsStream("/assets/energeticenvironments/textures/effect/" + name + ".png")) {
                assertNotNull(stream, name + " texture");
                final BufferedImage image = ImageIO.read(stream);
                assertNotNull(image, name + " reads as a picture");
                final int size = image.getWidth();
                assertEquals(size, image.getHeight(), name + " is square");
                assertTrue(Integer.bitCount(size) == 1, name + " is a power of two wide, so it repeats cleanly");
            }
        }
    }
}
