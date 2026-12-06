package particulax.simulation;

public record SimulationConfig(
        int particleCount,
        int steps,
        long seed,
        double dt,
        double softeningSquared,
        double neighborThreshold
) {

    public static final int DEFAULT_PARTICLE_COUNT = 2000;
    public static final int DEFAULT_STEPS = 100;
    public static final long DEFAULT_SEED = 42L;
    public static final double DEFAULT_DT = 0.01;
    public static final double DEFAULT_SOFTENING_SQUARED = 0.01;
    public static final double DEFAULT_NEIGHBOR_THRESHOLD = 0.5;

    public SimulationConfig {
        if (particleCount < 1) {
            throw new IllegalArgumentException("particleCount must be greater than zero");
        }
        if (steps < 1) {
            throw new IllegalArgumentException("steps must be greater than zero");
        }
        if (!Double.isFinite(dt) || dt <= 0) {
            throw new IllegalArgumentException("dt must be a positive finite value");
        }
        if (!Double.isFinite(softeningSquared) || softeningSquared <= 0) {
            throw new IllegalArgumentException("softeningSquared must be a positive finite value");
        }
        if (!Double.isFinite(neighborThreshold) || neighborThreshold <= 0) {
            throw new IllegalArgumentException("neighborThreshold must be a positive finite value");
        }
    }

    public static SimulationConfig defaults() {
        return new SimulationConfig(
                DEFAULT_PARTICLE_COUNT,
                DEFAULT_STEPS,
                DEFAULT_SEED,
                DEFAULT_DT,
                DEFAULT_SOFTENING_SQUARED,
                DEFAULT_NEIGHBOR_THRESHOLD
        );
    }
}
