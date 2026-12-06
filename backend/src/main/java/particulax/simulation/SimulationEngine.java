package particulax.simulation;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.IntConsumer;

public abstract class SimulationEngine {

    @FunctionalInterface
    public interface SnapshotListener {
        void onSnapshot(int completedSteps, double[] x, double[] y, double[] vx, double[] vy);
    }

    protected final String strategy;
    protected final SimulationConfig config;
    protected final int threads;
    protected final Simulation simulation;

    private volatile IntConsumer progressListener = completedSteps -> {
    };
    private volatile SnapshotListener snapshotListener;
    private boolean executed;

    protected SimulationEngine(String strategy, SimulationConfig config, int threads) {
        this.strategy = Objects.requireNonNull(strategy, "strategy");
        this.config = Objects.requireNonNull(config, "config");
        if (threads < 1 || threads > config.particleCount()) {
            throw new IllegalArgumentException("threads must be between 1 and particleCount");
        }
        this.threads = threads;
        this.simulation = new Simulation(config);
    }

    public final SimulationResult run() throws InterruptedException {
        if (executed) {
            throw new IllegalStateException("A simulation engine can only be run once");
        }
        executed = true;
        long startedAt = System.nanoTime();
        executeSteps();
        long elapsedNanos = System.nanoTime() - startedAt;
        int meetingCount = countMeetings();
        return buildResult(elapsedNanos, meetingCount);
    }

    protected abstract void executeSteps() throws InterruptedException;

    public final void setProgressListener(IntConsumer listener) {
        progressListener = listener == null ? completedSteps -> {
        } : listener;
    }

    public final void setSnapshotListener(SnapshotListener listener) {
        snapshotListener = listener;
    }

    protected final void reportStepCompleted(int completedSteps) {
        int bounded = Math.max(0, Math.min(completedSteps, config.steps()));
        progressListener.accept(bounded);
    }

    protected final void reportSnapshot(int completedSteps) {
        SnapshotListener listener = snapshotListener;
        if (listener == null) {
            return;
        }
        int bounded = Math.max(0, Math.min(completedSteps, config.steps()));
        listener.onSnapshot(
                bounded,
                simulation.x.clone(),
                simulation.y.clone(),
                simulation.vx.clone(),
                simulation.vy.clone()
        );
    }

    public final String strategy() {
        return strategy;
    }

    public final SimulationConfig config() {
        return config;
    }

    public final int threads() {
        return threads;
    }

    protected final void computeAccelerations(int start, int end) {
        simulation.computeAccelerations(start, end);
    }

    protected final void updatePositions(int start, int end) {
        simulation.updatePositions(start, end);
    }

    protected final SimulationResult buildResult(long elapsedNanos, int meetingCount) {
        return new SimulationResult(
                strategy,
                config,
                threads,
                elapsedNanos,
                meetingCount,
                snapshot()
        );
    }

    protected final List<Particle> snapshot() {
        List<Particle> particles = new ArrayList<>(config.particleCount());
        for (int index = 0; index < config.particleCount(); index++) {
            particles.add(new Particle(
                    index,
                    simulation.x[index],
                    simulation.y[index],
                    simulation.vx[index],
                    simulation.vy[index],
                    simulation.ax[index],
                    simulation.ay[index]
            ));
        }
        return particles;
    }

    protected int countMeetings() throws InterruptedException {
        return countMeetings(0, config.particleCount());
    }

    protected final int countMeetings(int start, int end) {
        int meetings = 0;
        for (int index = start; index < end; index++) {
            if (simulation.aUnVoisinProche(index)) {
                meetings++;
            }
        }
        return meetings;
    }

    protected final int startFor(int partition) {
        return partitionStart(config.particleCount(), threads, partition);
    }

    protected final int endFor(int partition) {
        return partitionEnd(config.particleCount(), threads, partition);
    }

    public static int partitionStart(int particleCount, int partitions, int partition) {
        validatePartition(particleCount, partitions, partition);
        return (int) ((long) partition * particleCount / partitions);
    }

    public static int partitionEnd(int particleCount, int partitions, int partition) {
        validatePartition(particleCount, partitions, partition);
        return (int) ((long) (partition + 1) * particleCount / partitions);
    }

    protected static void joinAll(Thread[] workers) throws InterruptedException {
        boolean interrupted = false;
        for (Thread worker : workers) {
            while (worker.isAlive()) {
                try {
                    worker.join();
                } catch (InterruptedException exception) {
                    interrupted = true;
                    for (Thread other : workers) {
                        other.interrupt();
                    }
                }
            }
        }
        if (interrupted) {
            Thread.currentThread().interrupt();
            throw new InterruptedException("Interrupted while waiting for simulation workers");
        }
    }

    private static void validatePartition(int particleCount, int partitions, int partition) {
        if (particleCount < 1) {
            throw new IllegalArgumentException("particleCount must be greater than zero");
        }
        if (partitions < 1) {
            throw new IllegalArgumentException("partitions must be greater than zero");
        }
        if (partition < 0 || partition >= partitions) {
            throw new IllegalArgumentException("partition must be in [0, partitions)");
        }
    }
}
