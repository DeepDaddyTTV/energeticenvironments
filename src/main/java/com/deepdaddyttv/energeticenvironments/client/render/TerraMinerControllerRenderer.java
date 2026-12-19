package com.deepdaddyttv.energeticenvironments.client.render;

import com.deepdaddyttv.energeticenvironments.client.model.MachineModel;
import com.deepdaddyttv.energeticenvironments.client.model.MachineModels;
import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerControllerBlockEntity;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import java.util.Optional;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.blockentity.BeaconRenderer;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderer;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.client.renderer.feature.ModelFeatureRenderer;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.ARGB;
import net.minecraft.util.LightCoordsUtil;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

/**
 * Draws an assembled Terra Miner in place of its building blocks: the tier's animated model, its mining laser, and,
 * on the highest tier, the black hole at its heart.
 */
public final class TerraMinerControllerRenderer implements BlockEntityRenderer<TerraMinerControllerBlockEntity, TerraMinerRenderState> {
    /** Laser colour per tier: yellow, green, cyan, orange, purple. */
    private static final int[] TIER_COLOURS = {0xFFD93B, 0x8FE01F, 0x35E6FF, 0xFF8A22, 0xBB6AFF};
    private static final int WHITE = 0xFFFFFFFF;
    /** Share of its full width the laser keeps between pulses. */
    private static final float STEADY_BEAM = 0.74F;
    /** Mk V's black hole in its model's own units, above the origin of the part that lifts. */
    private static final float BLACK_HOLE_HEIGHT = 13.7475F;
    private static final float BLACK_HOLE_RADIUS = 1.9F;
    private static final int SPHERE_SEGMENTS = 16;
    private static final int SPHERE_RINGS = 10;

    public TerraMinerControllerRenderer(final BlockEntityRendererProvider.Context context) {}

    public static String modelName(final int tier) {
        return "terra_miner_mk" + tier;
    }

    @Override
    public TerraMinerRenderState createRenderState() {
        return new TerraMinerRenderState();
    }

    @Override
    public void extractRenderState(final TerraMinerControllerBlockEntity blockEntity, final TerraMinerRenderState state, final float partialTicks,
                                   final Vec3 cameraPosition, final ModelFeatureRenderer.@Nullable CrumblingOverlay breakProgress) {
        BlockEntityRenderer.super.extractRenderState(blockEntity, state, partialTicks, cameraPosition, breakProgress);
        state.formed = blockEntity.isFormed();
        state.tier = blockEntity.tier();
        state.anchorX = blockEntity.standX();
        state.anchorY = blockEntity.standY();
        state.anchorZ = blockEntity.standZ();
        // the models face north; a build turned to face another way turns its machine with it
        state.yawDegrees = switch (blockEntity.facing()) {
            case SOUTH -> 180.0F;
            case EAST -> -90.0F;
            case WEST -> 90.0F;
            default -> 0.0F;
        };
        final Level level = blockEntity.getLevel();
        state.gameTime = level != null ? level.getGameTime() : 0L;
        state.partialTicks = partialTicks;
        // the controller is a solid block, so the light that reaches the machine is read from the air around it
        int light = 0;
        if (level != null) {
            final BlockPos pos = blockEntity.getBlockPos();
            for (final Direction side : Direction.values()) {
                light = LightCoordsUtil.max(light, LevelRenderer.getLightCoords(level, pos.relative(side)));
            }
        } else {
            light = LightCoordsUtil.FULL_BRIGHT;
        }
        state.machineLight = light;
    }

    @Override
    public void submit(final TerraMinerRenderState state, final PoseStack poseStack, final SubmitNodeCollector collector, final CameraRenderState camera) {
        if (!state.formed || state.tier < 1 || state.tier > TIER_COLOURS.length) {
            return;
        }
        final String name = modelName(state.tier);
        final Optional<MachineModel> loaded = MachineModels.get(name);
        if (loaded.isEmpty()) {
            return;
        }
        final MachineModel model = loaded.get();
        final float tick = Math.floorMod(state.gameTime, (long) model.cycleTicks()) + state.partialTicks;
        final Matrix4f[] pose = model.newPose();
        model.pose(tick / 20.0F, pose);

        poseStack.pushPose();
        poseStack.translate(state.anchorX, state.anchorY, state.anchorZ);
        poseStack.mulPose(Axis.YP.rotationDegrees(state.yawDegrees));

        final RenderType painted = RenderTypes.entityCutout(MachineModels.texture(name));
        final RenderType glowing = RenderTypes.entityTranslucentEmissive(MachineModels.glowTexture(name));
        final int light = state.machineLight;
        for (int i = 0; i < model.partCount(); i++) {
            final MachineModel.Part part = model.part(i);
            if (part.quadCount() == 0) {
                continue;
            }
            final float[] quads = part.quads();
            poseStack.pushPose();
            poseStack.mulPose(pose[i]);
            collector.submitCustomGeometry(poseStack, painted, (at, buffer) -> quads(at, buffer, quads, light, false));
            if (part.anyLit()) {
                collector.submitCustomGeometry(poseStack, glowing, (at, buffer) -> quads(at, buffer, quads, LightCoordsUtil.FULL_BRIGHT, true));
            }
            poseStack.popPose();
        }

        final float lift = model.bodyLift(pose);
        final int colour = TIER_COLOURS[state.tier - 1];
        final float width = model.footprint() * 0.02F * Mth.lerp(pulse(model, tick), STEADY_BEAM, 1.0F);
        beam(poseStack, collector, model.lensHeight() + lift, width, colour, state.gameTime % 40L + state.partialTicks);

        if (state.tier == 5) {
            final int body = model.indexOf("moving_body");
            if (body >= 0) {
                poseStack.pushPose();
                poseStack.mulPose(pose[body]);
                poseStack.translate(0.0F, BLACK_HOLE_HEIGHT, 0.0F);
                poseStack.scale(BLACK_HOLE_RADIUS, BLACK_HOLE_RADIUS, BLACK_HOLE_RADIUS);
                collector.submitCustomGeometry(poseStack, RenderTypes.endPortal(), TerraMinerControllerRenderer::sphere);
                poseStack.popPose();
            }
        }
        poseStack.popPose();
    }

    /** How far into its pulse the laser is: 0 between pulses, 1 during one, eased over two ticks at each end. */
    private static float pulse(final MachineModel model, final float tick) {
        if (model.pulseEnd() <= model.pulseStart()) {
            return 0.0F;
        }
        final float in = Mth.clamp((tick - model.pulseStart()) / 2.0F, 0.0F, 1.0F);
        final float out = Mth.clamp((model.pulseEnd() + 2.0F - tick) / 2.0F, 0.0F, 1.0F);
        return Math.min(in, out);
    }

    private static void quads(final PoseStack.Pose at, final VertexConsumer buffer, final float[] quads, final int light, final boolean litOnly) {
        for (int q = 0; q < quads.length; q += MachineModel.QUAD_STRIDE) {
            if (litOnly && quads[q] == 0.0F) {
                continue;
            }
            final float nx = quads[q + 1];
            final float ny = quads[q + 2];
            final float nz = quads[q + 3];
            for (int corner = 0; corner < 4; corner++) {
                final int v = q + 4 + corner * 5;
                buffer.addVertex(at, quads[v], quads[v + 1], quads[v + 2])
                        .setColor(WHITE)
                        .setUv(quads[v + 3], quads[v + 4])
                        .setOverlay(OverlayTexture.NO_OVERLAY)
                        .setLight(light)
                        .setNormal(at, nx, ny, nz);
            }
        }
    }

    /** The mining laser: a bright square core inside a faint wider shell, from the ground up to the lens. */
    private static void beam(final PoseStack poseStack, final SubmitNodeCollector collector, final float top, final float radius, final int colour, final float time) {
        if (top <= 0.0F || radius <= 0.0F) {
            return;
        }
        final float scroll = Mth.frac(-time * 0.2F - Mth.floor(-time * 0.1F));
        final int core = ARGB.color(255, colour);
        final int shell = ARGB.color(48, colour);
        collector.submitCustomGeometry(poseStack, RenderTypes.beaconBeam(BeaconRenderer.BEAM_LOCATION, false),
                (at, buffer) -> column(at, buffer, radius, top, core, scroll));
        collector.submitCustomGeometry(poseStack, RenderTypes.beaconBeam(BeaconRenderer.BEAM_LOCATION, true),
                (at, buffer) -> column(at, buffer, radius * 1.8F, top, shell, scroll));
    }

    private static void column(final PoseStack.Pose at, final VertexConsumer buffer, final float r, final float top, final int colour, final float scroll) {
        final float v0 = scroll - 1.0F;
        final float v1 = v0 + top / (2.0F * r);
        // each side starts at the corner on its left as seen from outside, so the faces wind outwards
        side(at, buffer, r, -r, -r, -r, top, colour, v0, v1);
        side(at, buffer, r, r, r, -r, top, colour, v0, v1);
        side(at, buffer, -r, r, r, r, top, colour, v0, v1);
        side(at, buffer, -r, -r, -r, r, top, colour, v0, v1);
    }

    private static void side(final PoseStack.Pose at, final VertexConsumer buffer, final float x0, final float z0, final float x1, final float z1,
                             final float top, final int colour, final float v0, final float v1) {
        beamVertex(at, buffer, x0, top, z0, colour, 1.0F, v1);
        beamVertex(at, buffer, x0, 0.0F, z0, colour, 1.0F, v0);
        beamVertex(at, buffer, x1, 0.0F, z1, colour, 0.0F, v0);
        beamVertex(at, buffer, x1, top, z1, colour, 0.0F, v1);
    }

    private static void beamVertex(final PoseStack.Pose at, final VertexConsumer buffer, final float x, final float y, final float z,
                                   final int colour, final float u, final float v) {
        buffer.addVertex(at, x, y, z)
                .setColor(colour)
                .setUv(u, v)
                .setOverlay(OverlayTexture.NO_OVERLAY)
                .setLight(LightCoordsUtil.FULL_BRIGHT)
                .setNormal(at, 0.0F, 1.0F, 0.0F);
    }

    /** A faceted unit sphere, drawn with the end portal's shader so the black hole shows the same drifting stars. */
    private static void sphere(final PoseStack.Pose at, final VertexConsumer buffer) {
        final Vector3f corner = new Vector3f();
        for (int ring = 0; ring < SPHERE_RINGS; ring++) {
            final float lat0 = Mth.PI * ring / SPHERE_RINGS - Mth.HALF_PI;
            final float lat1 = Mth.PI * (ring + 1) / SPHERE_RINGS - Mth.HALF_PI;
            for (int segment = 0; segment < SPHERE_SEGMENTS; segment++) {
                final float lon0 = Mth.TWO_PI * segment / SPHERE_SEGMENTS;
                final float lon1 = Mth.TWO_PI * (segment + 1) / SPHERE_SEGMENTS;
                buffer.addVertex(at, onSphere(lat0, lon0, corner));
                buffer.addVertex(at, onSphere(lat1, lon0, corner));
                buffer.addVertex(at, onSphere(lat1, lon1, corner));
                buffer.addVertex(at, onSphere(lat0, lon1, corner));
            }
        }
    }

    private static Vector3f onSphere(final float latitude, final float longitude, final Vector3f into) {
        final float ring = Mth.cos(latitude);
        return into.set(ring * Mth.cos(longitude), Mth.sin(latitude), ring * Mth.sin(longitude));
    }

    @Override
    public boolean shouldRenderOffScreen() {
        return true;
    }

    @Override
    public int getViewDistance() {
        return Minecraft.getInstance().options.getEffectiveRenderDistance() * 16;
    }

    @Override
    public AABB getRenderBoundingBox(final TerraMinerControllerBlockEntity blockEntity) {
        final BlockPos pos = blockEntity.getBlockPos();
        if (!blockEntity.isFormed()) {
            return new AABB(pos);
        }
        final double half = Math.max(blockEntity.footprint(), 1) / 2.0 + 2.0;
        final double x = pos.getX() + blockEntity.standX();
        final double y = pos.getY() + blockEntity.standY();
        final double z = pos.getZ() + blockEntity.standZ();
        return new AABB(x - half, y - 1.0, z - half, x + half, y + half * 2.0 + 4.0, z + half);
    }
}
