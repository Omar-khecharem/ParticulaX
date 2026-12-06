package particulax.counter;

import java.util.Locale;

public final class CounterDemonstration {

    private static final int THREADS = 4;
    private static final int INCREMENTS = 1_000_000;
    private static final int UNSAFE_ROUNDS = 5;

    private CounterDemonstration() {
    }

    public static void main(String[] args) throws InterruptedException {
        int expected = THREADS * INCREMENTS;
        System.out.printf(
                Locale.ROOT,
                "Counter race demonstration: %d threads x %d increments = %d%n",
                THREADS,
                INCREMENTS,
                expected
        );

        for (int round = 1; round <= UNSAFE_ROUNDS; round++) {
            Counter counter = new UnsafeCounter();
            long startedAt = System.nanoTime();
            runIncrementers(counter);
            long elapsedNanos = System.nanoTime() - startedAt;
            int observed = counter.valeur();
            String status = observed == expected
                    ? "no lost update observed in this run"
                    : "lost updates observed";
            System.out.printf(
                    Locale.ROOT,
                    "unsafe round %d: expected=%d observed=%d delta=%d (%.3f ms, %s)%n",
                    round,
                    expected,
                    observed,
                    expected - observed,
                    elapsedNanos / 1_000_000.0,
                    status
            );
        }

        Counter safe = new Compteur();
        long startedAt = System.nanoTime();
        runIncrementers(safe);
        long elapsedNanos = System.nanoTime() - startedAt;
        int observed = safe.valeur();
        System.out.printf(
                Locale.ROOT,
                "safe: expected=%d observed=%d (%.3f ms)%n",
                expected,
                observed,
                elapsedNanos / 1_000_000.0
        );

        if (observed != expected) {
            throw new AssertionError("The safe counter must be exact");
        }
    }

    private static void runIncrementers(Counter counter) throws InterruptedException {
        Thread[] workers = new Thread[THREADS];
        for (int index = 0; index < THREADS; index++) {
            workers[index] = new Thread(() -> {
                for (int increment = 0; increment < INCREMENTS; increment++) {
                    counter.incrementer();
                }
            }, "counter-demo-" + index);
        }
        for (Thread worker : workers) {
            worker.start();
        }
        for (Thread worker : workers) {
            worker.join();
        }
    }
}
