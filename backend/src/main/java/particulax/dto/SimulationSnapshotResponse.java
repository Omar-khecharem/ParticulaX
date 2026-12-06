package particulax.dto;

import particulax.json.JsonArray;
import particulax.json.JsonObject;

import java.util.List;

public record SimulationSnapshotResponse(
        String id,
        String status,
        String mode,
        int threads,
        int step,
        int totalSteps,
        int particleCount,
        List<SnapshotParticleDto> particles
) {

    public String toJson() {
        JsonArray particlesJson = new JsonArray();
        for (SnapshotParticleDto particle : particles) {
            particlesJson.add(particle.toJsonObject());
        }

        JsonObject json = new JsonObject()
                .put("id", id)
                .put("status", status)
                .put("mode", mode)
                .put("threads", threads)
                .put("step", step)
                .put("totalSteps", totalSteps)
                .put("particleCount", particleCount)
                .put("particles", particlesJson);
        return json.toJson();
    }
}
