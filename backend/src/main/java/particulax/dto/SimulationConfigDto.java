package particulax.dto;

import particulax.json.Json;
import particulax.json.JsonObject;
import particulax.simulation.SimulationConfig;

import java.util.Map;

public record SimulationConfigDto(
        int particleCount,
        int steps,
        long seed,
        double dt,
        double softeningSquared,
        double neighborThreshold
) {

    public static SimulationConfigDto from(SimulationConfig config) {
        return new SimulationConfigDto(
                config.particleCount(),
                config.steps(),
                config.seed(),
                config.dt(),
                config.softeningSquared(),
                config.neighborThreshold()
        );
    }

    public static SimulationConfigDto fromJson(Map<String, Object> root) {
        Object nested = root.get("config");
        Map<String, Object> source = nested == null
                ? root
                : Json.asObject(nested, "Field 'config'");
        return new SimulationConfigDto(
                Json.optionalInt(source, "particleCount", SimulationConfig.DEFAULT_PARTICLE_COUNT),
                Json.optionalInt(source, "steps", SimulationConfig.DEFAULT_STEPS),
                Json.optionalLong(source, "seed", SimulationConfig.DEFAULT_SEED),
                Json.optionalDouble(source, "dt", SimulationConfig.DEFAULT_DT),
                Json.optionalDouble(source, "softeningSquared", SimulationConfig.DEFAULT_SOFTENING_SQUARED),
                Json.optionalDouble(source, "neighborThreshold", SimulationConfig.DEFAULT_NEIGHBOR_THRESHOLD)
        );
    }

    public SimulationConfig toConfig() {
        return new SimulationConfig(
                particleCount,
                steps,
                seed,
                dt,
                softeningSquared,
                neighborThreshold
        );
    }

    public JsonObject toJsonObject() {
        return new JsonObject()
                .put("particleCount", particleCount)
                .put("steps", steps)
                .put("seed", seed)
                .put("dt", dt)
                .put("softeningSquared", softeningSquared)
                .put("neighborThreshold", neighborThreshold);
    }

    public String toJson() {
        return toJsonObject().toJson();
    }
}
