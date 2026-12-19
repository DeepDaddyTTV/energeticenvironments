package com.deepdaddyttv.energeticenvironments.common.multiblock;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** The block counts chosen for each Terra Miner tier, read straight from the shipped plans. */
final class TerraMinerPlanCountsTest {
    @Test
    void upgradesMatrixStarAndSingularityHaveTheirChosenCounts() throws IOException {
        final int[] upgrades = {4, 8, 24, 32, 40};
        final int[] matrix = {1, 1, 2, 18, 24};
        final int[] stars = {0, 0, 0, 1, 0};
        final int[] singularities = {0, 0, 0, 0, 1};
        for (int tier = 1; tier <= 5; tier++) {
            final Map<String, Integer> groups = groups(tier);
            assertEquals(upgrades[tier - 1], groups.getOrDefault("upgrade", 0), "Mk " + tier + " upgrades");
            assertEquals(matrix[tier - 1], groups.getOrDefault("laser_matrix", 0), "Mk " + tier + " laser control matrix");
            assertEquals(stars[tier - 1], groups.getOrDefault("star", 0), "Mk " + tier + " miniaturized star");
            assertEquals(singularities[tier - 1], groups.getOrDefault("black_hole", 0), "Mk " + tier + " stabilized black hole");
            assertEquals(1, groups.getOrDefault("controller", 0), "Mk " + tier + " controller");
        }
    }

    /** How many cells of the plan belong to each group. */
    private static Map<String, Integer> groups(final int tier) throws IOException {
        final String path = "/data/energeticenvironments/multiblocks/terra_miner_mk" + tier + ".json";
        try (InputStream stream = TerraMinerPlanCountsTest.class.getResourceAsStream(path)) {
            assertNotNull(stream, path);
            final JsonObject plan = JsonParser.parseReader(new InputStreamReader(stream, StandardCharsets.UTF_8)).getAsJsonObject();
            final JsonObject palette = plan.getAsJsonObject("palette");
            final Map<String, Integer> counts = new HashMap<>();
            for (final JsonElement layer : plan.getAsJsonArray("layers")) {
                for (final JsonElement row : layer.getAsJsonArray()) {
                    for (final char cell : row.getAsString().toCharArray()) {
                        final JsonObject entry = palette.getAsJsonObject(String.valueOf(cell));
                        if (entry != null) {
                            counts.merge(entry.get("group").getAsString(), 1, Integer::sum);
                        }
                    }
                }
            }
            return counts;
        }
    }
}
