package particulax.dto;

import particulax.json.JsonArray;
import particulax.json.JsonObject;

import java.util.List;

public record SimulationResultsResponse(
        String id,
        String status,
        String mode,
        String strategy,
        int threads,
        SimulationConfigDto config,
        long elapsedNanos,
        double elapsedMillis,
        int particleCount,
        int meetingCount,
        SimulationStatistics statistics,
        List<ParticleDto> particles
) {

    public String toJson() {
        JsonObject statisticsJson = new JsonObject();
        statistics.writeTo(statisticsJson);

        JsonArray particlesJson = new JsonArray();
        for (ParticleDto particle : particles) {
            particlesJson.add(particle.toJsonObject());
        }

        JsonObject json = new JsonObject()
                .put("id", id)
                .put("status", status)
                .put("mode", mode)
                .put("strategy", strategy)
                .put("threads", threads)
                .put("config", config.toJsonObject())
                .put("elapsedNanos", elapsedNanos)
                .put("elapsedMillis", elapsedMillis)
                .put("particleCount", particleCount)
                .put("meetingCount", meetingCount)
                .put("statistics", statisticsJson)
                .put("particles", particlesJson);
        return json.toJson();
    }
}
