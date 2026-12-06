package particulax.dto;

import particulax.json.Json;
import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationMode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public record BenchmarkRequest(
        List<Integer> threads,
        List<SimulationMode> modes,
        int repetitions,
        SimulationConfigDto config
) {

    private static final List<Integer> DEFAULT_THREADS = List.of(1, 2, 4);
    private static final List<SimulationMode> DEFAULT_MODES = List.of(SimulationMode.values());
    private static final int DEFAULT_REPETITIONS = 1;

    public static BenchmarkRequest fromJson(Map<String, Object> root) {
        List<Integer> threads = Json.optionalIntList(root, "threads", DEFAULT_THREADS);
        List<String> modeNames = Json.optionalStringList(root, "modes", null);
        List<SimulationMode> modes;
        if (modeNames == null) {
            modes = DEFAULT_MODES;
        } else {
            if (modeNames.isEmpty()) {
                throw new IllegalArgumentException("Field 'modes' must not be empty");
            }
            modes = new ArrayList<>(modeNames.size());
            for (String modeName : modeNames) {
                modes.add(SimulationMode.parse(modeName));
            }
        }
        SimulationConfigDto config = SimulationConfigDto.fromJson(root);
        int repetitions = Json.optionalInt(root, "repetitions", DEFAULT_REPETITIONS);
        return new BenchmarkRequest(threads, modes, repetitions, config);
    }

    public SimulationConfig toConfig() {
        return config.toConfig();
    }
}
