package particulax.service;

import particulax.dto.BenchmarkResultsResponse;
import particulax.dto.BenchmarkRunResult;
import particulax.dto.BenchmarkStatusResponse;
import particulax.dto.JobProgress;
import particulax.dto.SimulationConfigDto;
import particulax.dto.ValidationResponse;
import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationMode;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

final class BenchmarkJob {

    private final String id;
    private final SimulationConfig config;
    private final List<Integer> threads;
    private final List<SimulationMode> modes;
    private final int repetitions;
    private final int totalConfigurations;
    private final int totalExecutions;
    private final Instant createdAt;
    private final AtomicInteger completedRuns = new AtomicInteger();

    private volatile JobStatus status = JobStatus.QUEUED;
    private volatile Instant startedAt;
    private volatile Instant finishedAt;
    private volatile List<BenchmarkRunResult> runs = List.of();
    private volatile ValidationResponse validation;
    private volatile String error;

    BenchmarkJob(
            String id,
            SimulationConfig config,
            List<Integer> threads,
            List<SimulationMode> modes,
            int totalConfigurations,
            int repetitions,
            int totalExecutions
    ) {
        this.id = id;
        this.config = config;
        this.threads = List.copyOf(threads);
        this.modes = List.copyOf(modes);
        this.totalConfigurations = totalConfigurations;
        this.repetitions = repetitions;
        this.totalExecutions = totalExecutions;
        this.createdAt = Instant.now();
    }

    String id() {
        return id;
    }

    SimulationConfig config() {
        return config;
    }

    JobStatus status() {
        return status;
    }

    int totalRuns() {
        return totalConfigurations;
    }

    int repetitions() {
        return repetitions;
    }

    void markRunning() {
        startedAt = Instant.now();
        status = JobStatus.RUNNING;
    }

    void incrementCompletedRuns() {
        completedRuns.incrementAndGet();
    }

    void complete(List<BenchmarkRunResult> runs, ValidationResponse validation) {
        this.completedRuns.set(totalExecutions);
        this.runs = List.copyOf(runs);
        this.validation = validation;
        this.status = JobStatus.COMPLETED;
        this.finishedAt = Instant.now();
    }

    void cancel(String reason) {
        this.error = reason;
        this.status = JobStatus.CANCELLED;
        this.finishedAt = Instant.now();
    }

    void fail(Throwable throwable) {
        this.error = throwable.getMessage() == null
                ? throwable.getClass().getSimpleName()
                : throwable.getMessage();
        this.status = JobStatus.FAILED;
        this.finishedAt = Instant.now();
    }

    BenchmarkStatusResponse statusResponse() {
        return new BenchmarkStatusResponse(
                id,
                status.apiName(),
                SimulationConfigDto.from(config),
                threads,
                modeNames(),
                repetitions,
                JobProgress.of(completedRuns.get(), totalExecutions, "runs"),
                createdAt.toString(),
                timestamp(startedAt),
                timestamp(finishedAt),
                error
        );
    }

    BenchmarkResultsResponse resultsResponse() {
        ValidationResponse currentValidation = validation;
        if (currentValidation == null) {
            throw new IllegalStateException("Benchmark results are not available");
        }
        return new BenchmarkResultsResponse(
                id,
                status.apiName(),
                SimulationConfigDto.from(config),
                threads,
                modeNames(),
                repetitions,
                runs,
                currentValidation
        );
    }

    private List<String> modeNames() {
        List<String> names = new ArrayList<>(modes.size());
        for (SimulationMode mode : modes) {
            names.add(mode.apiName());
        }
        return names;
    }

    private static String timestamp(Instant instant) {
        return instant == null ? null : instant.toString();
    }
}
