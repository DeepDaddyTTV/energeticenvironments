package com.deepdaddyttv.energeticenvironments.common.model;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/**
 * An animated machine model: a tree of named parts, each a list of textured quads, and one looping clip that moves,
 * turns and scales the parts. One unit is one block, the origin is the middle of the footprint on the ground.
 *
 * The files are written by {@code tools/glb_to_machine_model.py}; the layout is described at the top of that script.
 */
public final class MachineModel {
    /** Floats kept per quad: a lit flag, the normal, then four corners of position and texture coordinate. */
    public static final int QUAD_STRIDE = 24;
    private static final int MAGIC = 0x45454D31; // "EEM1"

    private final float footprint;
    private final float lensHeight;
    private final int cycleTicks;
    private final int pulseStart;
    private final int pulseEnd;
    private final float clipSeconds;
    private final Part[] parts;
    private final Channel[] channels;
    private final int body;
    private final float bodyRestHeight;

    private MachineModel(final float footprint, final float lensHeight, final int cycleTicks, final int pulseStart, final int pulseEnd,
                         final float clipSeconds, final Part[] parts, final Channel[] channels) {
        this.footprint = footprint;
        this.lensHeight = lensHeight;
        this.cycleTicks = cycleTicks;
        this.pulseStart = pulseStart;
        this.pulseEnd = pulseEnd;
        this.clipSeconds = clipSeconds;
        this.parts = parts;
        this.channels = channels;
        this.body = indexOf("moving_body");
        if (this.body >= 0) {
            final Matrix4f[] rest = newPose();
            pose(0.0F, rest);
            this.bodyRestHeight = rest[this.body].m31();
        } else {
            this.bodyRestHeight = 0.0F;
        }
    }

    public static MachineModel read(final InputStream stream) throws IOException {
        final DataInputStream in = new DataInputStream(stream);
        if (in.readInt() != MAGIC) {
            throw new IOException("Not a machine model file");
        }
        final float footprint = in.readFloat();
        final float lensHeight = in.readFloat();
        final int cycleTicks = in.readInt();
        final int pulseStart = in.readInt();
        final int pulseEnd = in.readInt();
        final float clipSeconds = in.readFloat();

        final Part[] parts = new Part[checkedCount(in.readInt(), 4096)];
        for (int i = 0; i < parts.length; i++) {
            final byte[] name = new byte[in.readUnsignedShort()];
            in.readFully(name);
            final int parent = in.readInt();
            if (parent >= i) {
                throw new IOException("A model part is listed before its parent");
            }
            final float[] rest = new float[10];
            for (int k = 0; k < rest.length; k++) {
                rest[k] = in.readFloat();
            }
            final int quadCount = checkedCount(in.readInt(), 1 << 20);
            final float[] quads = new float[quadCount * QUAD_STRIDE];
            boolean anyLit = false;
            for (int q = 0; q < quadCount; q++) {
                final int at = q * QUAD_STRIDE;
                final boolean lit = in.readByte() != 0;
                anyLit |= lit;
                quads[at] = lit ? 1.0F : 0.0F;
                for (int k = 1; k < QUAD_STRIDE; k++) {
                    quads[at + k] = in.readFloat();
                }
            }
            parts[i] = new Part(new String(name, StandardCharsets.UTF_8), parent, rest, quads, anyLit);
        }

        final Channel[] channels = new Channel[checkedCount(in.readInt(), 4096)];
        for (int i = 0; i < channels.length; i++) {
            final int part = in.readInt();
            final int path = in.readByte();
            if (part < 0 || part >= parts.length || path < 0 || path > 2) {
                throw new IOException("A model animation channel points at nothing");
            }
            final int keys = checkedCount(in.readInt(), 1 << 20);
            final int width = path == Channel.ROTATION ? 4 : 3;
            final float[] times = new float[keys];
            for (int k = 0; k < keys; k++) {
                times[k] = in.readFloat();
            }
            final float[] values = new float[keys * width];
            for (int k = 0; k < values.length; k++) {
                values[k] = in.readFloat();
            }
            channels[i] = new Channel(part, path, width, times, values);
        }
        return new MachineModel(footprint, lensHeight, cycleTicks, pulseStart, pulseEnd, clipSeconds, parts, channels);
    }

    private static int checkedCount(final int count, final int limit) throws IOException {
        if (count < 0 || count > limit) {
            throw new IOException("A machine model file holds an impossible count");
        }
        return count;
    }

    public float footprint() {
        return footprint;
    }

    /** Height of the laser lens above the ground while the body rests, in blocks. */
    public float lensHeight() {
        return lensHeight;
    }

    public int cycleTicks() {
        return Math.max(cycleTicks, 1);
    }

    public int pulseStart() {
        return pulseStart;
    }

    public int pulseEnd() {
        return pulseEnd;
    }

    public int partCount() {
        return parts.length;
    }

    public Part part(final int index) {
        return parts[index];
    }

    public int indexOf(final String name) {
        for (int i = 0; i < parts.length; i++) {
            if (parts[i].name.equals(name)) {
                return i;
            }
        }
        return -1;
    }

    public Matrix4f[] newPose() {
        final Matrix4f[] pose = new Matrix4f[parts.length];
        for (int i = 0; i < pose.length; i++) {
            pose[i] = new Matrix4f();
        }
        return pose;
    }

    /**
     * Fills {@code out} with each part's transform in model space at the given time into the clip.
     */
    public void pose(final float seconds, final Matrix4f[] out) {
        final float time = clipSeconds <= 0.0F ? 0.0F : Math.clamp(seconds, 0.0F, clipSeconds);
        final float[][] local = new float[parts.length][];
        for (final Channel channel : channels) {
            if (local[channel.part] == null) {
                local[channel.part] = parts[channel.part].rest.clone();
            }
            channel.sample(time, local[channel.part]);
        }
        final Quaternionf turn = new Quaternionf();
        for (int i = 0; i < parts.length; i++) {
            final float[] v = local[i] != null ? local[i] : parts[i].rest;
            final Matrix4f matrix = out[i];
            if (parts[i].parent >= 0) {
                matrix.set(out[parts[i].parent]);
            } else {
                matrix.identity();
            }
            matrix.translate(v[0], v[1], v[2]).rotate(turn.set(v[3], v[4], v[5], v[6])).scale(v[7], v[8], v[9]);
        }
    }

    /**
     * How large a part is drawn in the given pose compared with the part it hangs from: 1 at its modelled size.
     * Models show how charged a machine is by growing and shrinking their lit parts.
     */
    public float growth(final Matrix4f[] pose, final int part) {
        final float own = (float) Math.cbrt(Math.abs(pose[part].determinant3x3()));
        final int parent = parts[part].parent;
        final float outer = parent >= 0 ? (float) Math.cbrt(Math.abs(pose[parent].determinant3x3())) : 1.0F;
        return outer > 0.0F ? own / outer : 0.0F;
    }

    /**
     * Whether a part is switched off in a pose. Models switch a part off by squashing it flat, and such a part is
     * neither drawn nor solid: its smallest scale is below {@link #FLAT} of its largest.
     */
    public static boolean squashedFlat(final Matrix4fc pose) {
        final Vector3f scale = pose.getScale(new Vector3f());
        final float largest = Math.max(scale.x, Math.max(scale.y, scale.z));
        final float smallest = Math.min(scale.x, Math.min(scale.y, scale.z));
        return !(largest > 0.0F) || smallest < largest * FLAT;
    }

    /** Below this share of its largest scale, a part's smallest scale counts as switched off. */
    public static final float FLAT = 1.0F / 200.0F;

    /** The smallest box round a part's faces in its own space: lowest x, y and z, then highest x, y and z. */
    public float[] bounds(final int index) {
        final float[] quads = parts[index].quads;
        final float[] box = {Float.MAX_VALUE, Float.MAX_VALUE, Float.MAX_VALUE, -Float.MAX_VALUE, -Float.MAX_VALUE, -Float.MAX_VALUE};
        for (int q = 0; q < quads.length; q += QUAD_STRIDE) {
            for (int corner = 0; corner < 4; corner++) {
                for (int axis = 0; axis < 3; axis++) {
                    final float v = quads[q + 4 + corner * 5 + axis];
                    box[axis] = Math.min(box[axis], v);
                    box[axis + 3] = Math.max(box[axis + 3], v);
                }
            }
        }
        return box;
    }

    /** How far the lifting part of the machine stands above its resting height in the given pose, in blocks. */
    public float bodyLift(final Matrix4f[] pose) {
        return body >= 0 ? pose[body].m31() - bodyRestHeight : 0.0F;
    }

    public static final class Part {
        private final String name;
        private final int parent;
        /** Translation, rotation (x y z w) and scale at rest. */
        private final float[] rest;
        private final float[] quads;
        private final boolean anyLit;

        private Part(final String name, final int parent, final float[] rest, final float[] quads, final boolean anyLit) {
            this.name = name;
            this.parent = parent;
            this.rest = rest;
            this.quads = quads;
            this.anyLit = anyLit;
        }

        public String name() {
            return name;
        }

        public float[] quads() {
            return quads;
        }

        public int quadCount() {
            return quads.length / QUAD_STRIDE;
        }

        public boolean anyLit() {
            return anyLit;
        }
    }

    private record Channel(int part, int path, int width, float[] times, float[] values) {
        static final int TRANSLATION = 0;
        static final int ROTATION = 1;
        static final int SCALE = 2;

        void sample(final float time, final float[] into) {
            if (times.length == 0) {
                return;
            }
            int low = 0;
            int high = times.length - 1;
            if (time <= times[0]) {
                high = 0;
            } else if (time >= times[high]) {
                low = high;
            } else {
                while (high - low > 1) {
                    final int middle = (low + high) >>> 1;
                    if (times[middle] <= time) {
                        low = middle;
                    } else {
                        high = middle;
                    }
                }
            }
            final float span = times[high] - times[low];
            final float k = low == high || span <= 0.0F ? 0.0F : (time - times[low]) / span;
            final int offset = path == TRANSLATION ? 0 : path == ROTATION ? 3 : 7;
            final int a = low * width;
            final int b = high * width;
            if (path == ROTATION) {
                // shortest way round, then normalised: the keys are close together, so this matches a spherical blend
                float dot = 0.0F;
                for (int i = 0; i < 4; i++) {
                    dot += values[a + i] * values[b + i];
                }
                final float sign = dot < 0.0F ? -1.0F : 1.0F;
                float length = 0.0F;
                for (int i = 0; i < 4; i++) {
                    final float value = values[a + i] + (values[b + i] * sign - values[a + i]) * k;
                    into[offset + i] = value;
                    length += value * value;
                }
                final float scale = length > 0.0F ? (float) (1.0 / Math.sqrt(length)) : 1.0F;
                for (int i = 0; i < 4; i++) {
                    into[offset + i] *= scale;
                }
            } else {
                for (int i = 0; i < width; i++) {
                    into[offset + i] = values[a + i] + (values[b + i] - values[a + i]) * k;
                }
            }
        }
    }
}
