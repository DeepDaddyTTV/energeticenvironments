package com.deepdaddyttv.energeticenvironments.client.render;

import com.deepdaddyttv.energeticenvironments.common.EEConstants;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.blockentity.AbstractEndPortalRenderer;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.util.ARGB;
import net.minecraft.util.LightCoordsUtil;
import net.minecraft.util.Mth;
import org.joml.Matrix3fc;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/**
 * The parts of a Terra Miner that are light rather than metal: the mining laser, the Mk IV star and the Mk V
 * singularity. Everything is drawn in the machine's own space, with the ground under its centre at the origin, and
 * only with the game's own beam, swirl and ray drawing, so it shows wherever a beacon beam or a charged creeper does.
 * Glows are added to what is behind them. Specks are laid over it instead, so they keep their colour against a bright sky.
 * <p>
 * Nothing here keeps state between frames. Every speck is placed from the clock alone, which keeps two machines in
 * step and costs nothing while a machine is out of sight.
 */
final class MachineEffects {
    private static final Identifier STAR_SURFACE = EEConstants.id("textures/effect/star_surface.png");
    private static final Identifier STAR_CELLS = EEConstants.id("textures/effect/star_cells.png");
    private static final Identifier SINGULARITY_STARS = EEConstants.id("textures/effect/singularity_stars.png");
    /** A blank sheet, for shapes that get their colour as they are drawn. */
    private static final Identifier WHITE = EEConstants.id("textures/effect/white.png");
    private static final Map<Identifier, RenderType> ADDED = new ConcurrentHashMap<>();

    private MachineEffects() {}

    /** Where the viewer stands and which way is right and up on the screen, all in the machine's space. */
    static final class View {
        final Vector3f eye = new Vector3f();
        final Vector3f right = new Vector3f(1.0F, 0.0F, 0.0F);
        final Vector3f up = new Vector3f(0.0F, 1.0F, 0.0F);

        View(final Matrix4f machine, final Quaternionf cameraTurn) {
            final Matrix4f back = machine.invert(new Matrix4f());
            back.transformPosition(eye);
            back.transformDirection(right.rotate(cameraTurn)).normalize();
            back.transformDirection(up.rotate(cameraTurn)).normalize();
        }
    }

    // ------------------------------------------------------------------------------------------- lit model faces

    /**
     * How far the glow layer of a machine model sits off the faces it lights, in blocks. Shader packs draw that layer in a
     * pass of its own, and two faces in one plane then flicker against each other.
     */
    static final float GLOW_LIFT = 1.0F / 80.0F;

    /**
     * The offset, in a part's own space, that moves a face with the given normal {@link #GLOW_LIFT} blocks straight out of
     * itself once the part is drawn. {@code back} is the inverse of the 3 by 3 part of the part's pose, so the offset comes
     * out right however the part is scaled.
     */
    static Vector3f glowLift(final Matrix3fc back, final float nx, final float ny, final float nz, final Vector3f out) {
        // a normal is carried by the inverse transpose, so its direction as drawn is back transposed times n
        back.transformTranspose(out.set(nx, ny, nz));
        final float length = out.length();
        if (!(length > 1.0E-9F)) {
            return out.zero();
        }
        back.transform(out.mul(GLOW_LIFT / length));
        return out.isFinite() ? out : out.zero();
    }

    /**
     * Whether a pose squashes a part flat. The models switch a light bar off by scaling it to almost nothing along one
     * axis; drawn anyway, such a bar would leave a thin lit line where it sits, so it is skipped.
     */
    static boolean squashedFlat(final Matrix4fc pose) {
        final Vector3f scale = pose.getScale(new Vector3f());
        final float largest = Math.max(scale.x, Math.max(scale.y, scale.z));
        final float smallest = Math.min(scale.x, Math.min(scale.y, scale.z));
        return !(largest > 0.0F) || smallest < largest * FLAT;
    }

    /** Below this share of its largest scale, a part's smallest scale counts as switched off. */
    static final float FLAT = 1.0F / 200.0F;

    // ------------------------------------------------------------------------------------------------ the laser

    /** Share of its full width the laser keeps between pulses. */
    private static final float STEADY_BEAM = 0.74F;
    /** The glowing shells around the laser's core: width in beam units, then strength. */
    private static final float[][] SHELLS = {{3.0F, 0.69F}, {5.0F, 0.23F}, {7.0F, 0.075F}};
    /** How a round glow fades from its middle to its edge: distance as a share of its radius, then strength. */
    private static final float[][] GLOW_FADE = {{0.0F, 1.0F}, {0.1F, 0.81F}, {0.2F, 0.62F}, {0.3F, 0.43F}, {0.45F, 0.265F}, {0.6F, 0.1F}, {0.8F, 0.05F}, {1.0F, 0.0F}};
    private static final int RINGS = 3;
    private static final int RING_SIDES = 24;
    private static final int GLOW_SIDES = 20;
    private static final int SPARKS = 74;
    /** A long pulse throws sparks the whole time, each living this many ticks, rather than in one burst. */
    private static final float SPARK_LOOP = 15.0F;
    private static final int RUBBLE = 0xFF696779;
    private static final float[] SPARK_ANGLE = new float[SPARKS];
    private static final float[] SPARK_START = new float[SPARKS];
    private static final float[] SPARK_LENGTH = new float[SPARKS];
    private static final float[] SPARK_SPEED = new float[SPARKS];
    private static final float[] SPARK_SIZE = new float[SPARKS];

    static {
        for (int i = 0; i < SPARKS; i++) {
            SPARK_ANGLE[i] = chance(i, 1) * Mth.TWO_PI;
            SPARK_START[i] = chance(i, 2) * chance(i, 2) * 2.7F;
            SPARK_LENGTH[i] = 3.0F + chance(i, 3) * 7.5F;
            SPARK_SPEED[i] = 7.0F + chance(i, 4) * 13.0F;
            SPARK_SIZE[i] = 0.32F + chance(i, 5) * 0.75F;
        }
    }

    /**
     * The mining laser, from the ground up to the lens. It is always on: a hot core inside three faint shells, rings
     * that slide down it, and a glow at each end. On the ticks the machine fires it swells, brightens and throws
     * sparks off the ground, then settles back.
     *
     * @param footprint the machine's width in blocks, which sets the size of everything here
     * @param top       the height of the lens above the ground
     * @param tick      how far the machine is into its cycle, in ticks
     * @param from      the tick the pulse starts on
     * @param to        the tick the pulse ends on
     * @param seconds   the level's clock in seconds
     */
    static void laser(final PoseStack poseStack, final SubmitNodeCollector collector, final View view, final float footprint, final float top,
                      final int hue, final int hot, final float tick, final float from, final float to, final double seconds) {
        if (top <= 0.0F || footprint <= 0.0F) {
            return;
        }
        final float unit = footprint / 80.0F;
        final boolean pulses = to > from;
        // after a pulse the beam settles and the last sparks land
        final float tail = Math.min((to - from) * 1.25F, 14.0F);
        final boolean stream = to - from > 12.0F;
        final boolean burst = pulses && tick >= from && tick < to + tail;
        final boolean firing = burst && tick < to;
        final float swell = firing ? Math.min(1.0F, (tick - from) / 0.8F) : burst ? Mth.clamp(1.0F - (tick - to) / (tail * 0.48F), 0.0F, 1.0F) : 0.0F;
        final float flicker = firing ? 1.0F + Mth.sin(tick * 4.4F) * 0.095F : 1.0F;
        final float wide = unit * Mth.lerp(swell, STEADY_BEAM, 1.0F);
        final float soft = 0.8F + 0.2F * swell;
        final float glow = 0.5F + 0.5F * swell * flicker;
        final float size = unit * (0.82F + 0.18F * swell);

        final int core = ARGB.opaque(hot);
        collector.submitCustomGeometry(poseStack, solid(), (at, buffer) -> column(at, buffer, 0.75F * wide, top, core));

        final float[] ringPhase = new float[RINGS];
        for (int ring = 0; ring < RINGS; ring++) {
            ringPhase[ring] = (float) ((seconds * 1.1 + ring / (double) RINGS) % 1.0);
        }
        collector.submitCustomGeometry(poseStack, RenderTypes.dragonRays(), (at, buffer) -> {
            final Light light = new Light(at, buffer, view, false);
            for (final float[] shell : SHELLS) {
                light.shell(shell[0] * 0.5F * wide, top, lit(hue, shell[1] * soft));
            }
            for (final float phase : ringPhase) {
                final float strength = Math.min(1.0F, Math.min(phase * 9.0F, (1.0F - phase) * 7.0F)) * (0.5F + 0.5F * swell);
                light.hoop((1.0F - phase) * top, (3.4F + phase * 3.7F) * wide, lit(hot, strength * 0.5F));
            }
            // one glow where the beam leaves the lens, one where it meets the ground, and a pool of light on the ground
            light.glow(0.0F, top - 0.35F * unit, 0.0F, view.right, view.up, 9.5F * size, hue, 0.88F * glow);
            light.glow(0.0F, 0.8F * unit, 0.0F, view.right, view.up, 17.0F * size, hue, glow);
            light.glow(0.0F, 0.02F, 0.0F, EAST, SOUTH, 22.0F * size, hue, 0.42F * glow);
        });

        if (burst) {
            final int ember = ARGB.opaque(hue);
            collector.submitCustomGeometry(poseStack, solid(), (at, buffer) -> sparks(at, buffer, view, unit, tick, from, to, stream, ember, core));
        }
    }

    /** The polar jet's glowing shells: width as a multiple of the jet's width, then strength. */
    private static final float[][] JET_SHELLS = {{2.2F, 0.55F}, {4.0F, 0.18F}, {6.5F, 0.06F}};

    /**
     * Mk V's polar jet: a thin beam that the singularity sends straight up through the open rings above it, drawn from
     * the origin of the pose stack up to {@code length}. Rings of light slide up it and a glow sits where it ends. It
     * swells with the laser's pulse.
     *
     * @param width the width of the jet's core, in blocks
     * @param tick  how far the machine is into its cycle, in ticks
     */
    static void jet(final PoseStack poseStack, final SubmitNodeCollector collector, final View view, final float length, final float width,
                    final int hue, final int hot, final float tick, final float from, final float to, final double seconds) {
        if (length <= 0.0F || width <= 0.0F) {
            return;
        }
        final boolean firing = to > from && tick >= from && tick < to;
        final boolean settling = to > from && tick >= to && tick < to + 14.0F;
        final float swell = firing ? Math.min(1.0F, (tick - from) / 0.8F) : settling ? 1.0F - (tick - to) / 14.0F : 0.0F;
        final float wide = width * Mth.lerp(swell, STEADY_BEAM, 1.0F);
        final float soft = 0.75F + 0.25F * swell;
        final int core = ARGB.opaque(hot);
        collector.submitCustomGeometry(poseStack, solid(), (at, buffer) -> column(at, buffer, 0.5F * wide, length, core));
        final float[] ringPhase = new float[RINGS];
        for (int ring = 0; ring < RINGS; ring++) {
            ringPhase[ring] = (float) ((seconds * 0.45 + ring / (double) RINGS) % 1.0);
        }
        collector.submitCustomGeometry(poseStack, RenderTypes.dragonRays(), (at, buffer) -> {
            final Light light = new Light(at, buffer, view, false);
            for (final float[] shell : JET_SHELLS) {
                light.shell(shell[0] * 0.5F * wide, length, lit(hue, shell[1] * soft));
            }
            for (final float phase : ringPhase) {
                final float strength = Math.min(1.0F, Math.min(phase * 8.0F, (1.0F - phase) * 6.0F)) * (0.45F + 0.4F * swell);
                light.hoop(phase * length, (3.0F + 2.2F * phase) * wide, lit(hot, strength));
            }
            light.glow(0.0F, length, 0.0F, view.right, view.up, 8.7F * width * (0.85F + 0.15F * swell), hue, 0.55F + 0.35F * swell);
        });
    }

    /** Bits of rock and light thrown off the ground while the laser fires: small tumbling cubes that arc out and land. */
    private static void sparks(final PoseStack.Pose at, final VertexConsumer buffer, final View view, final float unit, final float tick,
                               final float from, final float to, final boolean stream, final int ember, final int core) {
        final Matrix4f place = new Matrix4f();
        final Vector3f[] corners = new Vector3f[8];
        for (int i = 0; i < corners.length; i++) {
            corners[i] = new Vector3f();
        }
        final Vector3f middle = new Vector3f();
        for (int i = 0; i < SPARKS; i++) {
            float age = tick - from;
            if (stream) {
                age = (tick - from + i * SPARK_LOOP / SPARKS) % SPARK_LOOP;
                final float born = tick - age;
                if (born < from - 1.0E-4F || born >= to) {
                    continue;
                }
            }
            final float u = Mth.clamp((age - SPARK_START[i]) / SPARK_LENGTH[i], 0.0F, 1.0F);
            final float grown = SPARK_SIZE[i] * Math.min(1.0F, Math.min(u * 12.0F, (1.0F - u) * 5.0F));
            if (grown <= 0.0F) {
                continue;
            }
            final boolean rock = i % 5 == 0;
            final boolean streak = i % 5 == 1;
            final float angle = SPARK_ANGLE[i];
            final float out = 1.0F + SPARK_SPEED[i] * u * 1.5F;
            final float up = 4.0F * u * (1.0F - u) * (rock ? 2.7F : SPARK_SPEED[i] * 0.54F) + grown;
            place.translation(Mth.cos(angle) * out * unit, up * unit, Mth.sin(angle) * out * unit);
            if (streak) {
                // a streak leans the way it flies
                place.rotateXYZ(-0.7F * Mth.sin(angle), 0.0F, -0.7F * Mth.cos(angle)).scale(grown * 0.32F * unit, grown * 2.5F * unit, grown * 0.32F * unit);
            } else {
                place.rotateXYZ(angle + u * 4.0F, angle, u * 2.5F).scale(grown * unit);
            }
            for (int corner = 0; corner < 8; corner++) {
                place.transformPosition(corners[corner].set((corner & 1) - 0.5F, (corner >> 1 & 1) - 0.5F, (corner >> 2 & 1) - 0.5F));
            }
            place.transformPosition(middle.zero());
            final int colour = rock ? RUBBLE : i % 2 == 1 ? ember : core;
            for (final int[] face : CUBE_FACES) {
                face(at, buffer, view.eye, middle, corners[face[0]], corners[face[1]], corners[face[2]], corners[face[3]], colour);
            }
        }
    }

    private static final Vector3f EAST = new Vector3f(1.0F, 0.0F, 0.0F);
    private static final Vector3f SOUTH = new Vector3f(0.0F, 0.0F, 1.0F);
    /** The corners of each face of a cube, numbered by which of x, y and z is on its far side. */
    private static final int[][] CUBE_FACES = {{0, 1, 3, 2}, {4, 5, 7, 6}, {0, 1, 5, 4}, {2, 3, 7, 6}, {0, 2, 6, 4}, {1, 3, 7, 5}};

    /** One flat-coloured face of a small solid: left out when it faces away from the viewer, wound towards them when not. */
    private static void face(final PoseStack.Pose at, final VertexConsumer buffer, final Vector3f eye, final Vector3f middle,
                             final Vector3f a, final Vector3f b, final Vector3f c, final Vector3f d, final int colour) {
        final float cx = (a.x + c.x) * 0.5F;
        final float cy = (a.y + c.y) * 0.5F;
        final float cz = (a.z + c.z) * 0.5F;
        if ((cx - middle.x) * (eye.x - cx) + (cy - middle.y) * (eye.y - cy) + (cz - middle.z) * (eye.z - cz) <= 0.0F) {
            return;
        }
        if (turnsLeft(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, eye)) {
            sheetVertex(at, buffer, a.x, a.y, a.z, colour, 0.5F, 0.5F);
            sheetVertex(at, buffer, b.x, b.y, b.z, colour, 0.5F, 0.5F);
            sheetVertex(at, buffer, c.x, c.y, c.z, colour, 0.5F, 0.5F);
            sheetVertex(at, buffer, d.x, d.y, d.z, colour, 0.5F, 0.5F);
        } else {
            sheetVertex(at, buffer, a.x, a.y, a.z, colour, 0.5F, 0.5F);
            sheetVertex(at, buffer, d.x, d.y, d.z, colour, 0.5F, 0.5F);
            sheetVertex(at, buffer, c.x, c.y, c.z, colour, 0.5F, 0.5F);
            sheetVertex(at, buffer, b.x, b.y, b.z, colour, 0.5F, 0.5F);
        }
    }

    /** Whether three points run anticlockwise as the viewer sees them, which is the way the game wants a face wound. */
    private static boolean turnsLeft(final float ax, final float ay, final float az, final float bx, final float by, final float bz,
                                     final float cx, final float cy, final float cz, final Vector3f eye) {
        final float ux = bx - ax;
        final float uy = by - ay;
        final float uz = bz - az;
        final float vx = cx - ax;
        final float vy = cy - ay;
        final float vz = cz - az;
        return (uy * vz - uz * vy) * (eye.x - ax) + (uz * vx - ux * vz) * (eye.y - ay) + (ux * vy - uy * vx) * (eye.z - az) >= 0.0F;
    }

    /** The laser's solid core: a square column in one flat colour. */
    private static void column(final PoseStack.Pose at, final VertexConsumer buffer, final float r, final float top, final int colour) {
        // each side starts at the corner on its left as seen from outside, so the faces wind outwards
        side(at, buffer, r, -r, -r, -r, top, colour);
        side(at, buffer, r, r, r, -r, top, colour);
        side(at, buffer, -r, r, r, r, top, colour);
        side(at, buffer, -r, -r, -r, r, top, colour);
    }

    private static void side(final PoseStack.Pose at, final VertexConsumer buffer, final float x0, final float z0, final float x1, final float z1,
                             final float top, final int colour) {
        sheetVertex(at, buffer, x0, top, z0, colour, 0.5F, 0.5F);
        sheetVertex(at, buffer, x0, 0.0F, z0, colour, 0.5F, 0.5F);
        sheetVertex(at, buffer, x1, 0.0F, z1, colour, 0.5F, 0.5F);
        sheetVertex(at, buffer, x1, top, z1, colour, 0.5F, 0.5F);
    }

    /** A corner of anything drawn with a texture at full brightness, whichever of the game's vertex layouts it lands in. */
    private static void sheetVertex(final PoseStack.Pose at, final VertexConsumer buffer, final float x, final float y, final float z,
                                    final int colour, final float u, final float v) {
        buffer.addVertex(at, x, y, z)
                .setColor(colour)
                .setUv(u, v)
                .setOverlay(OverlayTexture.NO_OVERLAY)
                .setLight(LightCoordsUtil.FULL_BRIGHT)
                .setNormal(at, 0.0F, 1.0F, 0.0F);
    }

    // ------------------------------------------------------------------------------------------- spheres of light

    private static final int ORB_SIDES = 40;
    private static final int ORB_RINGS = 14;

    /** How a sheet of a sphere's surface is coloured where the surface faces the viewer by the given amount: 1 head on, 0 at the limb. */
    @FunctionalInterface
    private interface Shade {
        int at(float facing);
    }

    /**
     * One sheet of a sphere's surface. Its texture is not wrapped around the sphere but laid flat across the viewer's
     * line of sight, the way the inside of an end portal is, so it looks the same from every side and never shows a seam.
     *
     * @param tiles how many times the texture repeats across one radius
     * @param turn  its turn about the line of sight, in radians
     */
    private record Sheet(float tiles, float turn, float slideU, float slideV, Shade shade) {}

    /**
     * A true sphere, built each frame as the cap the viewer can see: rings around the line of sight out to where
     * it grazes the surface. The first sheet is solid; the rest add their light on top of it.
     */
    private static void orb(final PoseStack poseStack, final SubmitNodeCollector collector, final View view, final float cx, final float cy, final float cz,
                            final float radius, final Identifier groundTexture, final Sheet ground, final Identifier addedTexture, final Sheet[] added,
                            final Shade edgeLight) {
        final Vector3f toward = new Vector3f(view.eye).sub(cx, cy, cz);
        final float distance = toward.length();
        if (distance <= radius * 1.02F) {
            return;
        }
        toward.div(distance);
        final Vector3f across = new Vector3f();
        final Vector3f upward = new Vector3f();
        acrossSight(view, toward, across, upward);

        final int rows = ORB_RINGS + 1;
        final float[] points = new float[rows * ORB_SIDES * 3];
        final float[] flat = new float[rows * ORB_SIDES * 2];
        final float[] facing = new float[rows];
        final float reach = Math.min((float) Math.acos(radius / distance) * 1.03F, Mth.HALF_PI);
        for (int ring = 0; ring < rows; ring++) {
            final float angle = reach * ring / ORB_RINGS;
            final float out = Mth.sin(angle);
            final float near = Mth.cos(angle);
            final float sight = (float) Math.sqrt(distance * distance + radius * radius - 2.0F * distance * radius * near);
            facing[ring] = Mth.clamp((distance * near - radius) / sight, 0.0F, 1.0F);
            for (int side = 0; side < ORB_SIDES; side++) {
                final float around = Mth.TWO_PI * side / ORB_SIDES;
                final float u = out * Mth.cos(around);
                final float v = out * Mth.sin(around);
                final int p = (ring * ORB_SIDES + side) * 3;
                points[p] = cx + radius * (u * across.x + v * upward.x + near * toward.x);
                points[p + 1] = cy + radius * (u * across.y + v * upward.y + near * toward.y);
                points[p + 2] = cz + radius * (u * across.z + v * upward.z + near * toward.z);
                final int f = (ring * ORB_SIDES + side) * 2;
                flat[f] = u;
                flat[f + 1] = v;
            }
        }

        final int[] groundTints = tints(ground.shade, facing);
        collector.submitCustomGeometry(poseStack, RenderTypes.beaconBeam(groundTexture, false),
                (at, buffer) -> sheet(at, buffer, points, flat, ground, groundTints));
        if (added.length > 0) {
            final int[][] addedTints = new int[added.length][];
            for (int i = 0; i < added.length; i++) {
                addedTints[i] = tints(added[i].shade, facing);
            }
            collector.submitCustomGeometry(poseStack, added(addedTexture), (at, buffer) -> {
                for (int i = 0; i < added.length; i++) {
                    sheet(at, buffer, points, flat, added[i], addedTints[i]);
                }
            });
        }
        if (edgeLight != null) {
            final int[] edgeTints = tints(edgeLight, facing);
            collector.submitCustomGeometry(poseStack, RenderTypes.dragonRays(), (at, buffer) -> {
                final Light light = new Light(at, buffer, view, false);
                for (int ring = 0; ring < ORB_RINGS; ring++) {
                    if (ARGB.alpha(edgeTints[ring]) == 0 && ARGB.alpha(edgeTints[ring + 1]) == 0) {
                        continue;
                    }
                    for (int side = 0; side < ORB_SIDES; side++) {
                        final int a = (ring * ORB_SIDES + side) * 3;
                        final int b = ((ring + 1) * ORB_SIDES + side) * 3;
                        final int c = ((ring + 1) * ORB_SIDES + (side + 1) % ORB_SIDES) * 3;
                        final int d = (ring * ORB_SIDES + (side + 1) % ORB_SIDES) * 3;
                        light.quad(points[a], points[a + 1], points[a + 2], edgeTints[ring], points[b], points[b + 1], points[b + 2], edgeTints[ring + 1],
                                points[c], points[c + 1], points[c + 2], edgeTints[ring + 1], points[d], points[d + 1], points[d + 2], edgeTints[ring]);
                    }
                }
            });
        }
    }

    /** Two directions square to the line of sight and to each other: the first to the viewer's right, the second up. */
    private static void acrossSight(final View view, final Vector3f toward, final Vector3f across, final Vector3f upward) {
        across.set(view.right).fma(-view.right.dot(toward), toward);
        if (across.lengthSquared() < 1.0E-5F) {
            across.set(view.up).cross(toward);
        }
        across.normalize();
        toward.cross(across, upward);
    }

    private static int[] tints(final Shade shade, final float[] facing) {
        final int[] tints = new int[facing.length];
        for (int i = 0; i < tints.length; i++) {
            tints[i] = shade.at(facing[i]);
        }
        return tints;
    }

    private static void sheet(final PoseStack.Pose at, final VertexConsumer buffer, final float[] points, final float[] flat, final Sheet sheet, final int[] tints) {
        final float cos = Mth.cos(sheet.turn) * sheet.tiles;
        final float sin = Mth.sin(sheet.turn) * sheet.tiles;
        for (int ring = 0; ring < ORB_RINGS; ring++) {
            for (int side = 0; side < ORB_SIDES; side++) {
                final int next = (side + 1) % ORB_SIDES;
                // out along one spoke, round the rim and back in: anticlockwise as the viewer sees it
                orbVertex(at, buffer, points, flat, ring * ORB_SIDES + side, tints[ring], cos, sin, sheet);
                orbVertex(at, buffer, points, flat, (ring + 1) * ORB_SIDES + side, tints[ring + 1], cos, sin, sheet);
                orbVertex(at, buffer, points, flat, (ring + 1) * ORB_SIDES + next, tints[ring + 1], cos, sin, sheet);
                orbVertex(at, buffer, points, flat, ring * ORB_SIDES + next, tints[ring], cos, sin, sheet);
            }
        }
    }

    private static void orbVertex(final PoseStack.Pose at, final VertexConsumer buffer, final float[] points, final float[] flat, final int index,
                                  final int tint, final float cos, final float sin, final Sheet sheet) {
        final float u = flat[index * 2];
        final float v = flat[index * 2 + 1];
        sheetVertex(at, buffer, points[index * 3], points[index * 3 + 1], points[index * 3 + 2], tint,
                u * cos - v * sin + sheet.slideU, u * sin + v * cos + sheet.slideV);
    }

    /** Draws a texture so that its colours are added to what is behind it, the way a charged creeper's swirl is. */
    private static RenderType added(final Identifier texture) {
        return ADDED.computeIfAbsent(texture, key -> RenderTypes.energySwirl(key, 0.0F, 0.0F));
    }

    /** Flat-coloured solid shapes at full brightness, drawn the way the middle of a beacon beam is. */
    private static RenderType solid() {
        return RenderTypes.beaconBeam(WHITE, false);
    }

    /** Flat-coloured see-through shapes at full brightness, drawn the way the haze around a beacon beam is. */
    private static RenderType specks() {
        return RenderTypes.beaconBeam(WHITE, true);
    }

    // ------------------------------------------------------------------------------------------------- the star

    private static final int STAR_PALE = 0xFFF0A8;
    private static final int STAR_WARM = 0xFFB52E;
    private static final int STAR_DEEP = 0xE8501A;
    private static final int ARCHES = 7;
    private static final int ARCH_SPECKS = 26;
    private static final int JETS = 6;
    private static final int JET_SPECKS = 26;
    private static final int WIND_SPECKS = 110;

    /**
     * The Mk IV star: a true sphere whose surface boils behind it like the inside of an end portal, a corona, and its
     * flares as specks of light: arches that stand on the surface, jets thrown off it, and a thin wind blowing outwards.
     *
     * @param charge how far the machine has charged for its next pulse, 0 to 1
     * @param flare  how strongly the machine is firing right now, 0 between pulses
     */
    static void star(final PoseStack poseStack, final SubmitNodeCollector collector, final View view, final float cx, final float cy, final float cz,
                     final float radius, final int hue, final double seconds, final float charge, final float flare) {
        final float heat = 0.72F + 0.3F * charge + 0.1F * flare;
        // bright where it faces the viewer, amber toward the limb, with a thin hot edge
        final Sheet ground = new Sheet(0.36F, 0.0F, slide(seconds, 0.011), slide(seconds, 0.007),
                facing -> ARGB.colorFromFloat(1.0F, Mth.lerp(facing, 0.55F, 1.0F), Mth.lerp(facing, 0.36F, 1.0F), Mth.lerp(facing, 0.16F, 1.0F)));
        final Sheet[] added = {
                starCells(0.31F, turn(seconds, -0.05, 1.1F), slide(seconds, -0.016), slide(seconds, 0.010), 1.0F, 0.80F, 0.42F, 0.42F * heat),
                starCells(0.47F, turn(seconds, 0.04, 2.3F), slide(seconds, 0.012), slide(seconds, 0.020), 1.0F, 0.60F, 0.24F, 0.34F * heat),
                starCells(0.39F, turn(seconds, 0.02, 4.0F), slide(seconds, 0.006), slide(seconds, -0.012), 1.0F, 0.88F, 0.55F, 0.26F * heat),
        };
        final Shade edge = facing -> lit(0xFFC71C, 0.5F * (float) Math.pow(1.0F - facing, 5.0));
        orb(poseStack, collector, view, cx, cy, cz, radius, STAR_SURFACE, ground, STAR_CELLS, added, edge);

        final Vector3f toward = new Vector3f(view.eye).sub(cx, cy, cz);
        final float distance = toward.length();
        if (distance <= radius * 1.02F) {
            return;
        }
        toward.div(distance);
        final Vector3f across = new Vector3f();
        final Vector3f upward = new Vector3f();
        acrossSight(view, toward, across, upward);
        // the sphere looks a little wider than it is from close by; the corona starts at the limb the viewer sees
        final float limb = radius * distance / (float) Math.sqrt(distance * distance - radius * radius);
        final float vigour = 1.0F + 0.3F * charge + 0.35F * flare;
        final float spin = (float) ((seconds * 0.12) % Mth.TWO_PI);

        collector.submitCustomGeometry(poseStack, RenderTypes.dragonRays(), (at, buffer) -> {
            final float[] radii = new float[CORONA_FADE.length];
            final int[] tints = new int[CORONA_FADE.length];
            for (int i = 0; i < radii.length; i++) {
                radii[i] = CORONA_FADE[i][0] * limb;
                tints[i] = lit(mix(STAR_WARM, hue, CORONA_FADE[i][2]), CORONA_FADE[i][1] * (0.8F + 0.25F * charge + 0.2F * flare));
            }
            new Light(at, buffer, view, false).bands(cx, cy, cz, across, upward, radii, tints, ORB_SIDES);
        });
        collector.submitCustomGeometry(poseStack, specks(), (at, buffer) -> {
            final Light light = new Light(at, buffer, view, true);
            arches(light, cx, cy, cz, radius, hue, seconds, spin, vigour);
            jets(light, cx, cy, cz, radius, seconds, spin, vigour);
            wind(light, cx, cy, cz, radius, hue, seconds, vigour);
        });
    }

    /** The corona: distance from the star's middle in radii, strength, and how far the colour has cooled. */
    private static final float[][] CORONA_FADE = {{0.96F, 0.0F, 0.0F}, {1.0F, 0.50F, 0.0F}, {1.03F, 0.46F, 0.1F}, {1.08F, 0.33F, 0.3F},
            {1.16F, 0.21F, 0.5F}, {1.3F, 0.11F, 0.75F}, {1.5F, 0.05F, 1.0F}, {1.8F, 0.015F, 1.0F}, {2.1F, 0.0F, 1.0F}};

    private static Sheet starCells(final float tiles, final float turn, final float slideU, final float slideV,
                                   final float red, final float green, final float blue, final float strength) {
        return new Sheet(tiles, turn, slideU, slideV, facing -> {
            final float seen = strength * Mth.lerp(facing, 0.3F, 1.0F);
            return ARGB.colorFromFloat(1.0F, Math.min(1.0F, red * seen), Math.min(1.0F, green * seen), Math.min(1.0F, blue * seen));
        });
    }

    /** Arches of plasma: each stands on two feet on the surface for a while, with specks running along it, then another rises elsewhere. */
    private static void arches(final Light light, final float cx, final float cy, final float cz, final float radius, final int hue,
                               final double seconds, final float spin, final float vigour) {
        final Vector3f middle = new Vector3f();
        final Vector3f along = new Vector3f();
        final Vector3f beside = new Vector3f();
        for (int arch = 0; arch < ARCHES; arch++) {
            final double life = 7.0 + 6.0 * chance(arch, 11);
            final double age = seconds + life * chance(arch, 12);
            final long round = (long) Math.floor(age / life);
            final float phase = (float) (age / life - round);
            final int seed = arch * 7919 + (int) (round % 100003L) * 31;
            final float shown = Math.min(1.0F, Math.min(phase * 5.0F, (1.0F - phase) * 4.0F));
            aim(middle, chance(seed, 1), chance(seed, 2), spin);
            // the arch runs along the surface in a direction of its own, square to the way it points
            beside.set(middle).cross(0.0F, 1.0F, 0.0F);
            if (beside.lengthSquared() < 1.0E-4F) {
                beside.set(1.0F, 0.0F, 0.0F);
            }
            beside.normalize().rotateAxis(chance(seed, 3) * Mth.TWO_PI, middle.x, middle.y, middle.z);
            middle.cross(beside, along);
            final float spread = 0.2F + 0.28F * chance(seed, 4);
            final float height = radius * (0.25F + 0.5F * chance(seed, 5)) * vigour;
            final double run = age * (0.16 + 0.14 * chance(seed, 6));
            for (int speck = 0; speck < ARCH_SPECKS; speck++) {
                final float s = (float) ((run + (speck + chance(seed, 20 + speck) * 0.7) / ARCH_SPECKS) % 1.0);
                final float lift = Mth.sin(s * Mth.PI);
                final float lean = (s - 0.5F) * 2.0F * spread;
                final float reach = radius * 1.01F + height * (float) Math.pow(lift, 0.8);
                final float sway = (chance(seed, 60 + speck) - 0.5F) * 0.09F * radius * lift;
                final float c = Mth.cos(lean) * reach;
                final float t = Mth.sin(lean) * reach;
                light.speck(cx + middle.x * c + along.x * t + beside.x * sway, cy + middle.y * c + along.y * t + beside.y * sway,
                        cz + middle.z * c + along.z * t + beside.z * sway, radius * (0.028F + 0.026F * chance(seed, 100 + speck)),
                        lit(mix(hue, STAR_PALE, 0.25F + 0.6F * lift), shown * (0.4F + 0.6F * lift)));
            }
        }
    }

    /** Jets: a burst of specks thrown straight off the surface, slowing as it climbs and cooling from pale to deep orange. */
    private static void jets(final Light light, final float cx, final float cy, final float cz, final float radius,
                             final double seconds, final float spin, final float vigour) {
        final Vector3f out = new Vector3f();
        final Vector3f stray = new Vector3f();
        for (int jet = 0; jet < JETS; jet++) {
            final double life = 3.2 + 3.0 * chance(jet, 31);
            final double age = seconds + life * chance(jet, 32);
            final long round = (long) Math.floor(age / life);
            final float phase = (float) (age / life - round);
            final int seed = jet * 6151 + (int) (round % 100003L) * 17 + 5;
            aim(out, chance(seed, 1), chance(seed, 2), spin);
            final float reach = radius * (0.4F + 0.55F * chance(seed, 3)) * vigour;
            for (int speck = 0; speck < JET_SPECKS; speck++) {
                final float u = (phase - chance(seed, 10 + speck) * 0.4F) / (0.3F + 0.3F * chance(seed, 40 + speck));
                if (u <= 0.0F || u >= 1.0F) {
                    continue;
                }
                final float climbed = 1.0F - (1.0F - u) * (1.0F - u);
                stray.set(chance(seed, 70 + speck) - 0.5F, chance(seed, 100 + speck) - 0.5F, chance(seed, 130 + speck) - 0.5F).mul(0.5F * u).add(out).normalize();
                final float far = radius * 1.0F + reach * climbed * (0.45F + 0.55F * chance(seed, 160 + speck));
                light.speck(cx + stray.x * far, cy + stray.y * far, cz + stray.z * far, radius * (0.04F + 0.03F * chance(seed, 190 + speck)) * (1.0F - 0.5F * u),
                        lit(mix(STAR_PALE, STAR_DEEP, u), Math.min(1.0F, u * 8.0F) * (float) Math.pow(1.0F - u, 1.5)));
            }
        }
    }

    /** A thin wind of small specks that drift straight out from the surface and fade. */
    private static void wind(final Light light, final float cx, final float cy, final float cz, final float radius, final int hue,
                             final double seconds, final float vigour) {
        final Vector3f out = new Vector3f();
        for (int speck = 0; speck < WIND_SPECKS; speck++) {
            final double life = 2.4 + 2.6 * chance(speck, 51);
            final double age = seconds + life * chance(speck, 52);
            final long round = (long) Math.floor(age / life);
            final float u = (float) (age / life - round);
            final int seed = speck * 4253 + (int) (round % 100003L) * 13 + 9;
            aim(out, chance(seed, 1), chance(seed, 2), 0.0F);
            final float far = radius * (1.0F + (0.2F + 0.6F * chance(seed, 3)) * u * vigour);
            light.speck(cx + out.x * far, cy + out.y * far, cz + out.z * far, radius * 0.026F,
                    lit(mix(STAR_WARM, hue, u), 0.6F * Mth.sin(u * Mth.PI)));
        }
    }

    /** A direction picked evenly over the sphere from two chances, then turned about the upright axis. */
    private static void aim(final Vector3f into, final float high, final float round, final float spin) {
        final float y = high * 2.0F - 1.0F;
        final float flat = (float) Math.sqrt(Math.max(0.0F, 1.0F - y * y));
        final float angle = round * Mth.TWO_PI + spin;
        into.set(flat * Mth.cos(angle), y, flat * Mth.sin(angle));
    }

    // ------------------------------------------------------------------------------------------ the singularity

    /** The singularity was drawn first at this radius; every other distance in its motion is counted in those units. */
    private static final float HOLE_UNIT = 1.4F;
    private static final float DISC_INNER = 1.55F;
    private static final float DISC_OUTER = 4.7F / 1.9F * HOLE_UNIT;
    /** Texel rows per unit across the disc. */
    private static final float DISC_GRAIN = 8.0F;
    private static final float DISC_TILT = 0.2F;
    private static final int HOLE_SHEETS = 8;
    private static final int HOLE_SPECKS = 700;
    private static final float FALL_STEP = 0.02F;
    /** The halo: distance from the middle in radii of the limb, strength of the bright ring, strength of the soft glow. */
    private static final float[] HALO_RADII = {0.98F, 1.0F, 1.02F, 1.04F, 1.06F, 1.08F, 1.10F, 1.13F, 1.17F, 1.25F, 1.4F, 1.6F, 1.9F, 2.3F};

    /**
     * The Mk V singularity: a sphere that shows drifting stars like an end portal, a tilted disc of chunky texels
     * that turn faster toward the middle, a thin bright ring that always faces the viewer, and specks that spiral in.
     *
     * @param radius the sphere's radius in blocks; the disc and the specks are sized from it
     */
    static void singularity(final PoseStack poseStack, final SubmitNodeCollector collector, final View view, final float cx, final float cy, final float cz,
                            final float radius, final int hue, final int hot, final double seconds) {
        final Sheet ground = new Sheet(0.5F, 0.0F, 0.0F, 0.0F, facing -> {
            final float seen = 1.0F - 0.95F * (float) Math.pow(1.0F - facing, 2.6);
            return ARGB.colorFromFloat(1.0F, 0.03F * seen, 0.11F * seen, 0.13F * seen);
        });
        final Sheet[] added = new Sheet[HOLE_SHEETS];
        for (int i = 0; i < HOLE_SHEETS; i++) {
            // each sheet is finer and fainter than the last, and turns the other way
            final float cells = (6.0F + i * 3.5F) * 2.4F;
            final double way = i % 2 == 0 ? -1.0 : 1.0;
            final float shimmer = (0.5F - i * 0.04F) * 1.6F * (0.85F + 0.15F * Mth.sin((float) ((seconds * 1.4 + i * 2.1) % Mth.TWO_PI)));
            added[i] = new Sheet(cells / 128.0F, turn(seconds, way * (0.10 + 0.035 * i), i * 1.7F), i * 13.7F / 128.0F, i * 5.3F / 128.0F, facing -> {
                final float seen = Math.min(1.0F, shimmer * (1.0F - 0.95F * (float) Math.pow(1.0F - facing, 2.6)));
                return ARGB.colorFromFloat(1.0F, seen, seen, seen);
            });
        }
        orb(poseStack, collector, view, cx, cy, cz, radius, AbstractEndPortalRenderer.END_SKY_LOCATION, ground, SINGULARITY_STARS, added, null);

        final Vector3f toward = new Vector3f(view.eye).sub(cx, cy, cz);
        final float distance = toward.length();
        if (distance <= radius * 1.02F) {
            return;
        }
        toward.div(distance);
        final Vector3f across = new Vector3f();
        final Vector3f upward = new Vector3f();
        acrossSight(view, toward, across, upward);
        final float limb = radius * distance / (float) Math.sqrt(distance * distance - radius * radius);
        final float scale = radius / HOLE_UNIT;
        // the disc is tilted and turns slowly about the upright axis, so the whole singularity reads as turning
        final Matrix4f lean = new Matrix4f().translation(cx, cy, cz).rotateY((float) ((seconds * 0.22) % Mth.TWO_PI)).rotateX(DISC_TILT);

        collector.submitCustomGeometry(poseStack, RenderTypes.dragonRays(), (at, buffer) -> {
            final float[] radii = new float[HALO_RADII.length];
            final int[] tints = new int[HALO_RADII.length];
            for (int i = 0; i < radii.length; i++) {
                final float r = HALO_RADII[i];
                final float ring = (float) Math.exp(-Math.pow((r - 1.06F) * 22.0F, 2.0)) * 1.1F;
                final float glow = r >= 1.0F ? (float) Math.exp(-(r - 1.0F) * 4.0F) * 0.22F : 0.0F;
                radii[i] = r * limb;
                tints[i] = sum(hot, ring, hue, glow);
            }
            new Light(at, buffer, view, false).bands(cx, cy, cz, across, upward, radii, tints, 48);
        });
        collector.submitCustomGeometry(poseStack, specks(), (at, buffer) -> {
            final Light light = new Light(at, buffer, view, true);
            disc(light, lean, scale, hue, hot, seconds);
            infall(light, lean, scale, hue, hot, seconds);
        });
    }

    /**
     * The disc, one flat-coloured texel at a time. Each ring of texels turns as a whole, the inner rings faster, and
     * each texel keeps the brightness its place in the ring gives it, so streaks of light circle the hole.
     */
    private static void disc(final Light light, final Matrix4f lean, final float scale, final int hue, final int hot, final double seconds) {
        final Vector3f a = new Vector3f();
        final Vector3f b = new Vector3f();
        final Vector3f c = new Vector3f();
        final Vector3f d = new Vector3f();
        final int cool = ARGB.scaleRGB(hue, 0.85F);
        final int first = Mth.floor(DISC_INNER * DISC_GRAIN);
        final int last = Mth.ceil(DISC_OUTER * DISC_GRAIN);
        for (int row = first; row < last; row++) {
            final float middle = (row + 0.5F) / DISC_GRAIN;
            final float inner = Math.max(row / DISC_GRAIN, DISC_INNER) * scale;
            final float outer = Math.min((row + 1) / DISC_GRAIN, DISC_OUTER) * scale;
            final int count = Mth.floor(Mth.TWO_PI * middle * DISC_GRAIN);
            final float t = Mth.clamp((middle - DISC_INNER) / (DISC_OUTER - DISC_INNER), 0.0F, 1.0F);
            final float fade = 1.0F - (float) Mth.smoothstep(Mth.clamp((t - 0.72F) / 0.28F, 0.0F, 1.0F));
            if (fade <= 0.0F || count <= 0) {
                continue;
            }
            final float band = 0.6F + 0.4F * Mth.sin(middle * 8.0F + chance(row, 2) * Mth.TWO_PI);
            final int streakLength = 3 + (int) (chance(row, 1) * 6.0F);
            final int colour = mix(cool, hot, (float) Math.pow(1.0F - t, 4.0));
            final float core = (float) Math.pow(1.0F - t, 7.0) * 0.8F;
            final float turned = (float) ((seconds * 1.9 * Math.pow(middle, -1.5)) % Mth.TWO_PI);
            final float step = Mth.TWO_PI / count;
            for (int cell = 0; cell < count; cell++) {
                final float streak = chance(row * 31 + 2, cell / streakLength);
                if (streak + 0.35F * (1.0F - t) < 0.18F) {
                    continue;
                }
                final float strength = ((1.0F - t) * (0.2F + 0.8F * streak) * (0.6F + 0.4F * chance(row, 1000 + cell)) * band * 1.15F + core) * fade * 1.7F;
                final float from = turned - (cell + 1) * step;
                final float to = turned - cell * step;
                lean.transformPosition(a.set(Mth.cos(from) * inner, 0.0F, Mth.sin(from) * inner));
                lean.transformPosition(b.set(Mth.cos(from) * outer, 0.0F, Mth.sin(from) * outer));
                lean.transformPosition(c.set(Mth.cos(to) * outer, 0.0F, Mth.sin(to) * outer));
                lean.transformPosition(d.set(Mth.cos(to) * inner, 0.0F, Mth.sin(to) * inner));
                final int tint = lit(colour, strength);
                light.quad(a.x, a.y, a.z, tint, b.x, b.y, b.z, tint, c.x, c.y, c.z, tint, d.x, d.y, d.z, tint);
            }
        }
    }

    // The fall of a speck toward the hole, worked out once: its distance, how far round it has swung and how much it
    // has flattened into the disc, at even steps of its own time, from the rim of the disc down to the hole.
    private static final float FALL_FROM = DISC_OUTER + 0.7F;
    private static final float FALL_TO = HOLE_UNIT * 0.96F;
    private static final float[] FALL_DISTANCE;
    private static final float[] FALL_SWING;
    private static final float[] FALL_FLATTEN;
    private static final float[] SPECK_START = new float[HOLE_SPECKS];
    private static final float[] SPECK_SPEED = new float[HOLE_SPECKS];

    static {
        int steps = 0;
        for (float r = FALL_FROM; r > FALL_TO; r -= (0.22F + 1.5F / (r * r)) * FALL_STEP) {
            steps++;
        }
        FALL_DISTANCE = new float[steps + 1];
        FALL_SWING = new float[steps + 1];
        FALL_FLATTEN = new float[steps + 1];
        float r = FALL_FROM;
        float swing = 0.0F;
        float flatten = 0.0F;
        for (int i = 0; i <= steps; i++) {
            FALL_DISTANCE[i] = r;
            FALL_SWING[i] = swing;
            FALL_FLATTEN[i] = flatten;
            swing += 2.2F * (float) Math.pow(r, -1.5) * FALL_STEP;
            flatten += (0.22F + 2.4F / (r * r)) * FALL_STEP;
            r -= (0.22F + 1.5F / (r * r)) * FALL_STEP;
        }
        for (int i = 0; i < HOLE_SPECKS; i++) {
            // each speck starts somewhere between just outside the hole's reach and the rim, and falls at its own pace
            final float start = 2.0F + chance(i, 71) * (FALL_FROM - 2.0F);
            int at = 0;
            while (at < steps && FALL_DISTANCE[at] > start) {
                at++;
            }
            SPECK_START[i] = at * FALL_STEP;
            SPECK_SPEED[i] = 0.6F + chance(i, 72) * 0.9F;
        }
    }

    /** Specks born near the disc's rim that spiral in and flatten into the disc, then start again. */
    private static void infall(final Light light, final Matrix4f lean, final float scale, final int hue, final int hot, final double seconds) {
        final Vector3f at = new Vector3f();
        final float whole = (FALL_DISTANCE.length - 1) * FALL_STEP;
        final float half = 0.055F * scale;
        for (int speck = 0; speck < HOLE_SPECKS; speck++) {
            final float speed = SPECK_SPEED[speck];
            final double life = (whole - SPECK_START[speck]) / speed;
            final double age = seconds + life * chance(speck, 73);
            final long round = (long) Math.floor(age / life);
            final float lived = (float) (age - round * life);
            final int seed = speck * 9973 + (int) (round % 100003L) * 7 + 3;
            final float step = (SPECK_START[speck] + lived * speed) / FALL_STEP;
            final float from = SPECK_START[speck] / FALL_STEP;
            final float r = fall(FALL_DISTANCE, step);
            final float angle = chance(seed, 1) * Mth.TWO_PI + (fall(FALL_SWING, step) - fall(FALL_SWING, from)) / speed;
            final float height = (chance(seed, 2) * 2.0F - 1.0F) * 0.55F * (float) Math.exp(-(fall(FALL_FLATTEN, step) - fall(FALL_FLATTEN, from)) / speed);
            final float near = Mth.clamp((FALL_FROM - r) / (FALL_FROM - HOLE_UNIT), 0.0F, 1.0F);
            lean.transformPosition(at.set(Mth.cos(angle) * r * scale, height * scale, Mth.sin(angle) * r * scale));
            light.speck(at.x, at.y, at.z, half, lit(mix(hue, hot, near * near * 0.7F), (0.8F - 0.25F * near) * Math.min(1.0F, lived * 3.0F)));
        }
    }

    private static float fall(final float[] table, final float step) {
        final int low = Mth.clamp((int) step, 0, table.length - 2);
        return Mth.lerp(Mth.clamp(step - low, 0.0F, 1.0F), table[low], table[low + 1]);
    }

    // ------------------------------------------------------------------------------------------------- shared

    /**
     * Writes flat shapes of light, either as bare coloured triangles for the game's ray drawing or as four-cornered
     * faces for its beam drawing. Every shape is wound toward the viewer as it is written, so it shows from both sides.
     */
    private static final class Light {
        private final PoseStack.Pose at;
        private final VertexConsumer buffer;
        private final View view;
        private final boolean faces;

        Light(final PoseStack.Pose at, final VertexConsumer buffer, final View view, final boolean faces) {
            this.at = at;
            this.buffer = buffer;
            this.view = view;
            this.faces = faces;
        }

        void triangle(final float ax, final float ay, final float az, final int ca, final float bx, final float by, final float bz, final int cb,
                      final float cx, final float cy, final float cz, final int cc) {
            if ((ca | cb | cc) >>> 24 == 0) {
                return;
            }
            buffer.addVertex(at, ax, ay, az).setColor(ca);
            if (turnsLeft(ax, ay, az, bx, by, bz, cx, cy, cz, view.eye)) {
                buffer.addVertex(at, bx, by, bz).setColor(cb);
                buffer.addVertex(at, cx, cy, cz).setColor(cc);
            } else {
                buffer.addVertex(at, cx, cy, cz).setColor(cc);
                buffer.addVertex(at, bx, by, bz).setColor(cb);
            }
        }

        void quad(final float ax, final float ay, final float az, final int ca, final float bx, final float by, final float bz, final int cb,
                  final float cx, final float cy, final float cz, final int cc, final float dx, final float dy, final float dz, final int cd) {
            if (!faces) {
                triangle(ax, ay, az, ca, bx, by, bz, cb, cx, cy, cz, cc);
                triangle(ax, ay, az, ca, cx, cy, cz, cc, dx, dy, dz, cd);
                return;
            }
            if ((ca | cb | cc | cd) >>> 24 == 0) {
                return;
            }
            final boolean left = turnsLeft(ax, ay, az, bx, by, bz, cx, cy, cz, view.eye);
            sheetVertex(at, buffer, ax, ay, az, ca, 0.5F, 0.5F);
            if (left) {
                sheetVertex(at, buffer, bx, by, bz, cb, 0.5F, 0.5F);
                sheetVertex(at, buffer, cx, cy, cz, cc, 0.5F, 0.5F);
                sheetVertex(at, buffer, dx, dy, dz, cd, 0.5F, 0.5F);
            } else {
                sheetVertex(at, buffer, dx, dy, dz, cd, 0.5F, 0.5F);
                sheetVertex(at, buffer, cx, cy, cz, cc, 0.5F, 0.5F);
                sheetVertex(at, buffer, bx, by, bz, cb, 0.5F, 0.5F);
            }
        }

        /** A small square of light that faces the viewer. */
        void speck(final float x, final float y, final float z, final float half, final int colour) {
            if (colour >>> 24 == 0) {
                return;
            }
            final float rx = view.right.x * half;
            final float ry = view.right.y * half;
            final float rz = view.right.z * half;
            final float ux = view.up.x * half;
            final float uy = view.up.y * half;
            final float uz = view.up.z * half;
            quad(x - rx - ux, y - ry - uy, z - rz - uz, colour, x + rx - ux, y + ry - uy, z + rz - uz, colour,
                    x + rx + ux, y + ry + uy, z + rz + uz, colour, x - rx + ux, y - ry + uy, z - rz + uz, colour);
        }

        /** Rings of light around a point in the plane of two directions, each ring with its own colour. */
        void bands(final float x, final float y, final float z, final Vector3f across, final Vector3f upward,
                   final float[] radii, final int[] tints, final int sides) {
            for (int side = 0; side < sides; side++) {
                final float from = Mth.TWO_PI * side / sides;
                final float to = Mth.TWO_PI * (side + 1) / sides;
                final float ax = across.x * Mth.cos(from) + upward.x * Mth.sin(from);
                final float ay = across.y * Mth.cos(from) + upward.y * Mth.sin(from);
                final float az = across.z * Mth.cos(from) + upward.z * Mth.sin(from);
                final float bx = across.x * Mth.cos(to) + upward.x * Mth.sin(to);
                final float by = across.y * Mth.cos(to) + upward.y * Mth.sin(to);
                final float bz = across.z * Mth.cos(to) + upward.z * Mth.sin(to);
                for (int ring = 0; ring + 1 < radii.length; ring++) {
                    final float inner = radii[ring];
                    final float outer = radii[ring + 1];
                    quad(x + ax * inner, y + ay * inner, z + az * inner, tints[ring], x + ax * outer, y + ay * outer, z + az * outer, tints[ring + 1],
                            x + bx * outer, y + by * outer, z + bz * outer, tints[ring + 1], x + bx * inner, y + by * inner, z + bz * inner, tints[ring]);
                }
            }
        }

        /** A round glow that is brightest in the middle. */
        void glow(final float x, final float y, final float z, final Vector3f across, final Vector3f upward, final float radius, final int colour, final float strength) {
            final float[] radii = new float[GLOW_FADE.length];
            final int[] tints = new int[GLOW_FADE.length];
            for (int i = 0; i < radii.length; i++) {
                radii[i] = GLOW_FADE[i][0] * radius;
                tints[i] = lit(colour, GLOW_FADE[i][1] * strength);
            }
            bands(x, y, z, across, upward, radii, tints, GLOW_SIDES);
        }

        /** The four upright sides of a square column of light about the machine's axis. Only the sides the viewer is outside of are drawn. */
        void shell(final float half, final float top, final int colour) {
            if (view.eye.z < -half) {
                quad(-half, 0.0F, -half, colour, half, 0.0F, -half, colour, half, top, -half, colour, -half, top, -half, colour);
            }
            if (view.eye.z > half) {
                quad(-half, 0.0F, half, colour, half, 0.0F, half, colour, half, top, half, colour, -half, top, half, colour);
            }
            if (view.eye.x < -half) {
                quad(-half, 0.0F, -half, colour, -half, 0.0F, half, colour, -half, top, half, colour, -half, top, -half, colour);
            }
            if (view.eye.x > half) {
                quad(half, 0.0F, -half, colour, half, 0.0F, half, colour, half, top, half, colour, half, top, -half, colour);
            }
        }

        /** A thin level ring of light around the machine's axis, square in section so it shows from any height. */
        void hoop(final float y, final float radius, final int colour) {
            final float thick = Math.max(radius * 0.03F, 0.012F);
            for (int side = 0; side < RING_SIDES; side++) {
                final float from = Mth.TWO_PI * side / RING_SIDES;
                final float to = Mth.TWO_PI * (side + 1) / RING_SIDES;
                final float ax = Mth.cos(from);
                final float az = Mth.sin(from);
                final float bx = Mth.cos(to);
                final float bz = Mth.sin(to);
                final float in = radius - thick;
                final float out = radius + thick;
                // top and bottom
                quad(ax * in, y + thick, az * in, colour, ax * out, y + thick, az * out, colour, bx * out, y + thick, bz * out, colour, bx * in, y + thick, bz * in, colour);
                quad(ax * in, y - thick, az * in, colour, ax * out, y - thick, az * out, colour, bx * out, y - thick, bz * out, colour, bx * in, y - thick, bz * in, colour);
                // outside and inside
                quad(ax * out, y - thick, az * out, colour, ax * out, y + thick, az * out, colour, bx * out, y + thick, bz * out, colour, bx * out, y - thick, bz * out, colour);
                quad(ax * in, y - thick, az * in, colour, ax * in, y + thick, az * in, colour, bx * in, y + thick, bz * in, colour, bx * in, y - thick, bz * in, colour);
            }
        }
    }

    /** A colour for light that is added to what is behind it. Its strength, 0 to 1, rides in the alpha. */
    private static int lit(final int colour, final float strength) {
        return ARGB.color(Mth.clamp(Math.round(strength * 255.0F), 0, 255), colour);
    }

    /** Two lights of different colours and strengths as one. */
    private static int sum(final int first, final float firstStrength, final int second, final float secondStrength) {
        final float red = ARGB.redFloat(first) * firstStrength + ARGB.redFloat(second) * secondStrength;
        final float green = ARGB.greenFloat(first) * firstStrength + ARGB.greenFloat(second) * secondStrength;
        final float blue = ARGB.blueFloat(first) * firstStrength + ARGB.blueFloat(second) * secondStrength;
        final float most = Math.max(red, Math.max(green, blue));
        if (most <= 0.0F) {
            return 0;
        }
        final float strength = Math.min(1.0F, most);
        return ARGB.colorFromFloat(strength, Math.min(1.0F, red / most), Math.min(1.0F, green / most), Math.min(1.0F, blue / most));
    }

    private static int mix(final int from, final int to, final float amount) {
        final float t = Mth.clamp(amount, 0.0F, 1.0F);
        return ARGB.color(Mth.lerpInt(t, ARGB.red(from), ARGB.red(to)), Mth.lerpInt(t, ARGB.green(from), ARGB.green(to)), Mth.lerpInt(t, ARGB.blue(from), ARGB.blue(to)));
    }

    /** How far a texture has slid after the given time, kept between 0 and 1 so it stays exact however old the world is. */
    private static float slide(final double seconds, final double perSecond) {
        final double slid = seconds * perSecond;
        return (float) (slid - Math.floor(slid));
    }

    private static float turn(final double seconds, final double perSecond, final float start) {
        return (float) ((seconds * perSecond) % Mth.TWO_PI) + start;
    }

    /** A number from 0 to 1 that is always the same for the same pair of whole numbers. */
    private static float chance(final int a, final int b) {
        int h = a * 0x9E3779B9 + b * 0x85EBCA6B + 0x165667B1;
        h ^= h >>> 15;
        h *= 0x2C1B3C6D;
        h ^= h >>> 12;
        h *= 0x297A2D39;
        h ^= h >>> 15;
        return (h >>> 8) / 16777216.0F;
    }
}
