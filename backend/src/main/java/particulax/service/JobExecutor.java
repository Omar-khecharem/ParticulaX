package particulax.service;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

public final class JobExecutor implements AutoCloseable {

    private final ExecutorService executor;

    public JobExecutor() {
        this(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors())));
    }

    public JobExecutor(int threads) {
        if (threads < 1) {
            throw new IllegalArgumentException("threads must be greater than zero");
        }
        AtomicInteger counter = new AtomicInteger();
        executor = Executors.newFixedThreadPool(threads, runnable -> {
            Thread thread = new Thread(runnable, "particulax-job-" + counter.incrementAndGet());
            thread.setDaemon(true);
            return thread;
        });
    }

    public void submit(Runnable task) {
        try {
            executor.submit(task);
        } catch (RejectedExecutionException exception) {
            throw new IllegalStateException("The job executor is shutting down", exception);
        }
    }

    @Override
    public void close() {
        executor.shutdownNow();
        try {
            executor.awaitTermination(5, TimeUnit.SECONDS);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }
}
