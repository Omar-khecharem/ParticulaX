package particulax.simulation;

import particulax.synchronization.BarrierType;

import java.util.Locale;
import java.util.Objects;

public enum SimulationMode {
    SEQUENTIAL("sequential"),
    SIMPLE_PARALLEL("simple-parallel"),
    PERSISTENT_MONITOR("persistent-monitor"),
    PERSISTENT_LOCK("persistent-lock");

    private final String apiName;

    SimulationMode(String apiName) {
        this.apiName = apiName;
    }

    public String apiName() {
        return apiName;
    }

    public static SimulationMode parse(String value) {
        String normalized = Objects.requireNonNull(value, "value")
                .trim()
                .toLowerCase(Locale.ROOT)
                .replace('_', '-');
        for (SimulationMode mode : values()) {
            if (mode.apiName.equals(normalized)) {
                return mode;
            }
        }
        throw new IllegalArgumentException(
                "Unknown simulation mode '" + value + "'. Expected one of: "
                        + "sequential, simple-parallel, persistent-monitor, persistent-lock"
        );
    }

    public SimulationEngine create(SimulationConfig config, int threads) {
        Objects.requireNonNull(config, "config");
        if (threads < 1) {
            throw new IllegalArgumentException("threads must be greater than zero");
        }
        if (this == SEQUENTIAL) {
            if (threads != 1) {
                throw new IllegalArgumentException("threads must be 1 when mode is sequential");
            }
            return new SequentialSimulation(config);
        }
        return switch (this) {
            case SIMPLE_PARALLEL -> new SimpleParallelSimulation(config, threads);
            case PERSISTENT_MONITOR -> new PersistentParallelSimulation(config, threads, BarrierType.MONITOR);
            case PERSISTENT_LOCK -> new PersistentParallelSimulation(config, threads, BarrierType.LOCK);
            case SEQUENTIAL -> throw new IllegalStateException("Sequential mode handled above");
        };
    }
}
