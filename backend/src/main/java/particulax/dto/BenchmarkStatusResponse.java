package particulax.dto;

import particulax.json.JsonArray;
import particulax.json.JsonObject;

import java.util.List;

public record BenchmarkStatusResponse(
        String id,
        String status,
        SimulationConfigDto config,
        List<Integer> threads,
        List<String> modes,
        int repetitions,
        JobProgress progress,
        String createdAt,
        String startedAt,
        String finishedAt,
        String error
) {

    public String toJson() {
        JsonArray threadsJson = new JsonArray();
        for (int thread : threads) {
            threadsJson.add(thread);
        }
        JsonArray modesJson = new JsonArray();
        for (String mode : modes) {
            modesJson.add(mode);
        }
        JsonObject progressJson = new JsonObject();
        progress.writeTo(progressJson);

        JsonObject json = new JsonObject()
                .put("id", id)
                .put("status", status)
                .put("config", config.toJsonObject())
                .put("threads", threadsJson)
                .put("modes", modesJson)
                .put("repetitions", repetitions)
                .put("progress", progressJson);
        putNullable(json, "createdAt", createdAt);
        putNullable(json, "startedAt", startedAt);
        putNullable(json, "finishedAt", finishedAt);
        putNullable(json, "error", error);
        return json.toJson();
    }

    private static void putNullable(JsonObject json, String name, String value) {
        if (value == null) {
            json.putNull(name);
        } else {
            json.put(name, value);
        }
    }
}
