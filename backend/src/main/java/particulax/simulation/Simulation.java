package particulax.simulation;

import java.util.Objects;
import java.util.Random;

public final class Simulation {

    private final SimulationConfig config;

    public final int n;
    public final double[] x;
    public final double[] y;
    public final double[] vx;
    public final double[] vy;
    public final double[] ax;
    public final double[] ay;

    public Simulation(SimulationConfig config) {
        this.config = Objects.requireNonNull(config, "config");
        n = config.particleCount();
        x = new double[n];
        y = new double[n];
        vx = new double[n];
        vy = new double[n];
        ax = new double[n];
        ay = new double[n];
        Random random = new Random(config.seed());
        for (int index = 0; index < n; index++) {
            x[index] = random.nextDouble() * 100;
            y[index] = random.nextDouble() * 100;
        }
    }

    public void computeAccelerations(int start, int end) {
        double softeningSquared = config.softeningSquared();
        for (int i = start; i < end; i++) {
            double axi = 0;
            double ayi = 0;
            for (int j = 0; j < n; j++) {
                if (i == j) {
                    continue;
                }
                double dx = x[j] - x[i];
                double dy = y[j] - y[i];
                double d2 = dx * dx + dy * dy + softeningSquared;
                double f = 1.0 / (d2 * Math.sqrt(d2));
                axi += dx * f;
                ayi += dy * f;
            }
            ax[i] = axi;
            ay[i] = ayi;
        }
    }

    public void updatePositions(int start, int end) {
        double dt = config.dt();
        for (int i = start; i < end; i++) {
            vx[i] += ax[i] * dt;
            vy[i] += ay[i] * dt;
            x[i] += vx[i] * dt;
            y[i] += vy[i] * dt;
        }
    }

    public boolean aUnVoisinProche(int i) {
        double thresholdSquared = config.neighborThreshold() * config.neighborThreshold();
        for (int j = 0; j < n; j++) {
            if (j == i) {
                continue;
            }
            double dx = x[j] - x[i];
            double dy = y[j] - y[i];
            if (dx * dx + dy * dy < thresholdSquared) {
                return true;
            }
        }
        return false;
    }

    public double ecartMax(Simulation autre) {
        Objects.requireNonNull(autre, "autre");
        if (n != autre.n) {
            throw new IllegalArgumentException("Simulations must contain the same number of particles");
        }
        double max = 0;
        for (int i = 0; i < n; i++) {
            max = Math.max(max, Math.max(Math.abs(x[i] - autre.x[i]), Math.abs(y[i] - autre.y[i])));
        }
        return max;
    }
}
