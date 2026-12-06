package particulax;

import java.util.concurrent.atomic.AtomicReference;

public final class TestSupport {

    private static int checks;

    private TestSupport() {
    }

    public static void reset() {
        checks = 0;
    }

    public static int checkCount() {
        return checks;
    }

    public static void check(boolean condition, String message) {
        checks++;
        if (!condition) {
            throw new AssertionError(message);
        }
    }

    public static void expectThrows(
            Class<? extends Throwable> expected,
            ThrowingRunnable action,
            String message
    ) {
        try {
            action.run();
        } catch (Throwable throwable) {
            checks++;
            if (expected.isInstance(throwable)) {
                return;
            }
            throw new AssertionError(
                    message + ": expected " + expected.getSimpleName() + " but got " + throwable,
                    throwable
            );
        }
        throw new AssertionError(message + ": expected " + expected.getSimpleName() + " but nothing was thrown");
    }

    public static void runThreads(int threadCount, ThrowingRunnable task) throws InterruptedException {
        if (threadCount < 1) {
            throw new IllegalArgumentException("threadCount must be greater than zero");
        }
        AtomicReference<Throwable> failure = new AtomicReference<>();
        Thread[] threads = new Thread[threadCount];
        for (int index = 0; index < threadCount; index++) {
            threads[index] = new Thread(() -> {
                try {
                    task.run();
                } catch (Throwable throwable) {
                    failure.compareAndSet(null, throwable);
                }
            }, "test-worker-" + index);
            threads[index].setDaemon(true);
            threads[index].start();
        }
        for (Thread thread : threads) {
            thread.join();
        }
        Throwable error = failure.get();
        if (error != null) {
            throw new AssertionError("Concurrent test task failed", error);
        }
    }

    @FunctionalInterface
    public interface ThrowingRunnable {
        void run() throws Exception;
    }
}
