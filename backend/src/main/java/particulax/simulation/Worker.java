package particulax.simulation;

import particulax.synchronization.Barrier;

import java.util.Objects;
import java.util.concurrent.atomic.AtomicReference;

public final class Worker implements Runnable {

    private final Simulation simulation;
    private final int start;
    private final int end;
    private final int steps;
    private final Barrier barrier;
    private final AtomicReference<Throwable> failure;
    private final Runnable onStepCompleted;

    public Worker(
            Simulation simulation,
            int start,
            int end,
            int steps,
            Barrier barrier,
            AtomicReference<Throwable> failure,
            Runnable onStepCompleted
    ) {
        this.simulation = Objects.requireNonNull(simulation, "simulation");
        if (start < 0 || end < start || end > simulation.n) {
            throw new IllegalArgumentException("Invalid particle range [" + start + ", " + end + ")");
        }
        if (steps < 1) {
            throw new IllegalArgumentException("steps must be greater than zero");
        }
        this.start = start;
        this.end = end;
        this.steps = steps;
        this.barrier = Objects.requireNonNull(barrier, "barrier");
        this.failure = Objects.requireNonNull(failure, "failure");
        this.onStepCompleted = Objects.requireNonNull(onStepCompleted, "onStepCompleted");
    }

    @Override
    public void run() {
        try {
            for (int step = 0; step < steps; step++) {
                if (Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("Worker interrupted before step " + step);
                }
                simulation.computeAccelerations(start, end);
                barrier.await();
                simulation.updatePositions(start, end);
                barrier.await();
                onStepCompleted.run();
            }
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            failure.compareAndSet(null, exception);
            barrier.abort();
        } catch (RuntimeException exception) {
            failure.compareAndSet(null, exception);
            barrier.abort();
        } catch (Error error) {
            failure.compareAndSet(null, error);
            barrier.abort();
            throw error;
        }
    }
}
