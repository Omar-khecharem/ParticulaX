package particulax.dto;

import particulax.json.Json;
import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationMode;

import java.util.Map;

public record SimulationRequest(SimulationMode mode, int threads, SimulationConfigDto config) {

    public static SimulationRequest fromJson(Map<String, Object> root) {
        SimulationMode mode = SimulationMode.parse(Json.optionalString(root, "mode", "sequential"));
        int threads = Json.optionalInt(root, "threads", 1);
        SimulationConfigDto config = SimulationConfigDto.fromJson(root);
        return new SimulationRequest(mode, threads, config);
    }

    public SimulationConfig toConfig() {
        return config.toConfig();
    }
}
