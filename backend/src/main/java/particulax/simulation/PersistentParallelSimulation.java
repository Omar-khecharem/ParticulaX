package particulax.simulation;

import particulax.counter.Compteur;
import particulax.synchronization.Barrier;
import particulax.synchronization.BarrierType;
import particulax.synchronization.LockBarrier;
import particulax.synchronization.MonitorBarrier;

import java.util.Locale;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

public final class PersistentParallelSimulation extends SimulationEngine {

    private final Barrier barrier;

    public PersistentParallelSimulation(SimulationConfig config, int threads) {
        this(config, threads, BarrierType.MONITOR);
    }

    public PersistentParallelSimulation(SimulationConfig config, int threads, BarrierType type) {
        super(
                "persistent-" + Objects.requireNonNull(type, "type").name().toLowerCase(Locale.ROOT),
                config,
                threads
        );
        barrier = switch (type) {
            case MONITOR -> new MonitorBarrier(threads);
            case LOCK -> new LockBarrier(threads);
        };
    }

    @Override
    protected void executeSteps() throws InterruptedException {
        Thread[] workers = new Thread[threads];
        AtomicReference<Throwable> failure = new AtomicReference<>();
        AtomicInteger completedStepUnits = new AtomicInteger();
        Object progressLock = new Object();
        Runnable onStepCompleted = () -> {
            synchronized (progressLock) {
                int units = completedStepUnits.incrementAndGet();
                int completedSteps = units / threads;
                reportStepCompleted(completedSteps);
                if (units % threads == 0) {
                    reportSnapshot(completedSteps);
                }
            }
        };
        for (int partition = 0; partition < threads; partition++) {
            Worker worker = new Worker(
                    simulation,
                    startFor(partition),
                    endFor(partition),
                    config.steps(),
                    barrier,
                    failure,
                    onStepCompleted
            );
            workers[partition] = new Thread(worker, "particulax-worker-" + partition);
        }
        for (Thread worker : workers) {
            worker.start();
        }
        joinAll(workers);
        rethrowFailure(failure.get());
    }

    @Override
    protected int countMeetings() throws InterruptedException {
        Compteur compteur = new Compteur();
        Thread[] countingWorkers = new Thread[threads];
        AtomicReference<Throwable> failure = new AtomicReference<>();
        for (int partition = 0; partition < threads; partition++) {
            int start = startFor(partition);
            int end = endFor(partition);
            countingWorkers[partition] = new Thread(() -> {
                try {
                    int localMeetings = countMeetings(start, end);
                    compteur.ajouter(localMeetings);
                } catch (Throwable throwable) {
                    failure.compareAndSet(null, throwable);
                }
            }, "particulax-meeting-worker-" + partition);
        }
        for (Thread worker : countingWorkers) {
            worker.start();
        }
        joinAll(countingWorkers);
        rethrowFailure(failure.get());
        return compteur.valeur();
    }

    private static void rethrowFailure(Throwable failure) throws InterruptedException {
        if (failure instanceof InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw interrupted;
        }
        if (failure instanceof RuntimeException runtimeException) {
            throw runtimeException;
        }
        if (failure instanceof Error error) {
            throw error;
        }
        if (failure != null) {
            throw new IllegalStateException("Persistent worker failed", failure);
        }
    }
}
