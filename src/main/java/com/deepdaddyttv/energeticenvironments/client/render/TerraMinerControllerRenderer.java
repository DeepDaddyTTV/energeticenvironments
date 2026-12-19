package com.deepdaddyttv.energeticenvironments.client.render;

import com.deepdaddyttv.energeticenvironments.client.model.MachineModel;
import com.deepdaddyttv.energeticenvironments.client.model.MachineModels;
import com.deepdaddyttv.energeticenvironments.common.blockentity.TerraMinerControllerBlockEntity;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import java.util.Optional;
import java.util.Set;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderer;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.client.renderer.feature.ModelFeatureRenderer;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.LightCoordsUtil;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

/**
 * Draws an assembled Terra Miner in place of its building blocks: the tier's animated model, its mining laser, the
 * star in the Mk IV and the singularity in the Mk V.
 */
public final class TerraMinerControllerRenderer implements BlockEntityRenderer<TerraMinerControllerBlockEntity, TerraMinerRenderState> {
    /** Laser colour per tier: yellow, green, cyan, orange, purple. */
    private static final int[] TIER_COLOURS = {0xFFD93B, 0x8FE01F, 0x35E6FF, 0xFF8A22, 0xBB6AFF};
    /** The near white at the heart of each tier's laser. */
    private static final int[] HOT_COLOURS = {0xFFFBE0, 0xF1FFD9, 0xD5FFFF, 0xFFF0D9, 0xFFECFF};
    private static final int WHITE = 0xFFFFFFFF;
    /** Mk V's singularity in its model's own units, above the origin of the part that lifts. */
    private static final float SINGULARITY_HEIGHT = 13.7475F;
    private static final float SINGULARITY_RADIUS = 1.9F;
    /** Mk V's polar jet, in model units on the moving body: from the top of the singularity to above the crown, and its width. */
    private static final float JET_FROM = 15.7F;
    private static final float JET_TO = 23.9F;
    private static final float JET_WIDTH = 0.15F;
    /** Mk IV's star in its model's own units. */
    private static final float STAR_RADIUS = 1.68F;
    private static final String STAR_PART = "photosphere";
    /** The star and its flares are drawn as light, so the blocky stand-ins the Mk IV model carries for them stay hidden. */
    private static final Set<String> STAR_STAND_INS = Set.of(STAR_PART, "chromosphere", "coronal_loops", "plasma_prominences");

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
        final int star = state.tier == 4 ? model.indexOf(STAR_PART) : -1;
        for (int i = 0; i < model.partCount(); i++) {
            final MachineModel.Part part = model.part(i);
            if (part.quadCount() == 0 || star >= 0 && STAR_STAND_INS.contains(part.name()) || MachineEffects.squashedFlat(pose[i])) {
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

        final MachineEffects.View view = new MachineEffects.View(poseStack.last().pose(), camera.orientation);
        final double seconds = (state.gameTime + (double) state.partialTicks) / 20.0;
        final int colour = TIER_COLOURS[state.tier - 1];
        final int hot = HOT_COLOURS[state.tier - 1];
        MachineEffects.laser(poseStack, collector, view, model.footprint(), model.lensHeight() + model.bodyLift(pose), colour, hot,
                tick, model.pulseStart(), model.pulseEnd(), seconds);

        final Vector3f centre = new Vector3f();
        if (star >= 0) {
            pose[star].transformPosition(centre);
            final int lens = model.indexOf("lit_lens");
            final float charge = lens >= 0 ? Mth.clamp(model.growth(pose, lens), 0.0F, 1.0F) : 0.0F;
            MachineEffects.star(poseStack, collector, view, centre.x, centre.y, centre.z, STAR_RADIUS * size(pose[star]), colour, seconds, charge, pulse(model, tick));
        }
        final int body = state.tier == 5 ? model.indexOf("moving_body") : -1;
        if (body >= 0) {
            pose[body].transformPosition(centre.set(0.0F, SINGULARITY_HEIGHT, 0.0F));
            MachineEffects.singularity(poseStack, collector, view, centre.x, centre.y, centre.z, SINGULARITY_RADIUS * size(pose[body]), colour, hot, seconds);
            final Vector3f end = pose[body].transformPosition(new Vector3f(0.0F, JET_TO, 0.0F));
            pose[body].transformPosition(centre.set(0.0F, JET_FROM, 0.0F));
            poseStack.pushPose();
            poseStack.translate(centre.x, centre.y, centre.z);
            final MachineEffects.View jetView = new MachineEffects.View(poseStack.last().pose(), camera.orientation);
            MachineEffects.jet(poseStack, collector, jetView, end.y - centre.y, JET_WIDTH * size(pose[body]), colour, hot,
                    tick, model.pulseStart(), model.pulseEnd(), seconds);
            poseStack.popPose();
        }
        poseStack.popPose();
    }

    /** How many times its modelled size a part is drawn at in the given pose. */
    private static float size(final Matrix4f pose) {
        return (float) Math.cbrt(Math.abs(pose.determinant3x3()));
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

    /** Draws a part's faces. The glow layer ({@code litOnly}) is lifted a hair off the painted faces, so the two never share a plane. */
    private static void quads(final PoseStack.Pose at, final VertexConsumer buffer, final float[] quads, final int light, final boolean litOnly) {
        final Matrix3f back = litOnly ? at.pose().get3x3(new Matrix3f()).invert() : null;
        final Vector3f lift = new Vector3f();
        for (int q = 0; q < quads.length; q += MachineModel.QUAD_STRIDE) {
            if (litOnly && quads[q] == 0.0F) {
                continue;
            }
            final float nx = quads[q + 1];
            final float ny = quads[q + 2];
            final float nz = quads[q + 3];
            if (back != null) {
                MachineEffects.glowLift(back, nx, ny, nz, lift);
            }
            for (int corner = 0; corner < 4; corner++) {
                final int v = q + 4 + corner * 5;
                buffer.addVertex(at, quads[v] + lift.x, quads[v + 1] + lift.y, quads[v + 2] + lift.z)
                        .setColor(WHITE)
                        .setUv(quads[v + 3], quads[v + 4])
                        .setOverlay(OverlayTexture.NO_OVERLAY)
                        .setLight(light)
                        .setNormal(at, nx, ny, nz);
            }
        }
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
