package com.deepdaddyttv.energeticenvironments.client.render;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import javax.imageio.ImageIO;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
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
