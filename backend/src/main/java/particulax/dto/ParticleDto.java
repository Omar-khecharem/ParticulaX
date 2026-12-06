package particulax.dto;

import particulax.json.JsonObject;
import particulax.simulation.Particle;

public record ParticleDto(
        int index,
        double x,
        double y,
        double vx,
        double vy,
        double ax,
        double ay
) {

    public static ParticleDto from(Particle particle) {
        return new ParticleDto(
                particle.index(),
                particle.x(),
                particle.y(),
                particle.vx(),
                particle.vy(),
                particle.ax(),
                particle.ay()
        );
    }

    public JsonObject toJsonObject() {
        return new JsonObject()
                .put("index", index)
                .put("x", x)
                .put("y", y)
                .put("vx", vx)
                .put("vy", vy)
                .put("ax", ax)
                .put("ay", ay);
    }
}
