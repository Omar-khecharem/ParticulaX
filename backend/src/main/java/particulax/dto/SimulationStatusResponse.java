package particulax.dto;

import particulax.json.JsonObject;

public record SimulationStatusResponse(
        String id,
        String status,
        String mode,
        int threads,
        SimulationConfigDto config,
        JobProgress progress,
        String createdAt,
        String startedAt,
        String finishedAt,
        String error
) {

    public String toJson() {
        JsonObject json = new JsonObject()
                .put("id", id)
                .put("status", status)
                .put("mode", mode)
                .put("threads", threads)
                .put("config", config.toJsonObject());
        json.put("progress", progressJson());
        putNullable(json, "createdAt", createdAt);
        putNullable(json, "startedAt", startedAt);
        putNullable(json, "finishedAt", finishedAt);
        putNullable(json, "error", error);
        return json.toJson();
    }

    private JsonObject progressJson() {
        JsonObject json = new JsonObject();
        progress.writeTo(json);
        return json;
    }

    private static void putNullable(JsonObject json, String name, String value) {
        if (value == null) {
            json.putNull(name);
        } else {
            json.put(name, value);
        }
    }
}
