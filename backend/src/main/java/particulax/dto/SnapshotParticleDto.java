package particulax.dto;

import particulax.json.JsonObject;

public record SnapshotParticleDto(
        int index,
        double x,
        double y,
        double vx,
        double vy
) {

    public JsonObject toJsonObject() {
        return new JsonObject()
                .put("index", index)
                .put("x", x)
                .put("y", y)
                .put("vx", vx)
                .put("vy", vy);
    }
}
