package particulax.simulation;

import java.util.List;
import java.util.Objects;

public record SimulationResult(
        String strategy,
        SimulationConfig config,
        int threads,
        long elapsedNanos,
        int meetingCount,
        List<Particle> particles
) {

    public SimulationResult {
        Objects.requireNonNull(strategy, "strategy");
        Objects.requireNonNull(config, "config");
        Objects.requireNonNull(particles, "particles");
        if (threads < 1) {
            throw new IllegalArgumentException("threads must be greater than zero");
        }
        if (elapsedNanos < 0) {
            throw new IllegalArgumentException("elapsedNanos must not be negative");
        }
        if (meetingCount < 0 || meetingCount > config.particleCount()) {
            throw new IllegalArgumentException("meetingCount is outside the valid range");
        }
        if (particles.size() != config.particleCount()) {
            throw new IllegalArgumentException("particles must match config.particleCount");
        }
        particles = List.copyOf(particles);
    }

    public double elapsedMillis() {
        return elapsedNanos / 1_000_000.0;
    }

    public double ecartMax(SimulationResult autre) {
        Objects.requireNonNull(autre, "autre");
        if (particles.size() != autre.particles.size()) {
            throw new IllegalArgumentException("Results must contain the same number of particles");
        }
        double max = 0;
        for (int i = 0; i < particles.size(); i++) {
            Particle left = particles.get(i);
            Particle right = autre.particles.get(i);
            if (left.index() != right.index()) {
                throw new IllegalArgumentException("Particle indexes must match");
            }
            max = Math.max(max, Math.max(Math.abs(left.x() - right.x()), Math.abs(left.y() - right.y())));
        }
        return max;
    }

    public boolean hasSamePositions(SimulationResult autre) {
        return ecartMax(autre) == 0.0;
    }
}
