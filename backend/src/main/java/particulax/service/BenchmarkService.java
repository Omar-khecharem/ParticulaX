package particulax.service;

import particulax.benchmark.BenchmarkRunner;
import particulax.dto.BenchmarkRequest;
import particulax.dto.BenchmarkResultsResponse;
import particulax.dto.BenchmarkRunResult;
import particulax.dto.BenchmarkStatusResponse;
import particulax.dto.ValidationResponse;
import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationMode;
import particulax.simulation.SimulationResult;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class BenchmarkService {

    private final JobExecutor jobExecutor;
    private final ValidationService validationService;
    private final Map<String, BenchmarkJob> jobs = new ConcurrentHashMap<>();

    public BenchmarkService(JobExecutor jobExecutor, ValidationService validationService) {
        this.jobExecutor = jobExecutor;
        this.validationService = validationService;
    }

    public BenchmarkStatusResponse submit(BenchmarkRequest request) {
        SimulationConfig config = request.toConfig();
        List<Integer> threads = normalizeThreads(request.threads(), config);
        List<SimulationMode> modes = normalizeModes(request.modes());
        int repetitions = normalizeRepetitions(request.repetitions());
        List<BenchmarkRunner.RunSpec> specs = BenchmarkRunner.specifications(threads, modes);

        String id = UUID.randomUUID().toString();
        BenchmarkJob job = new BenchmarkJob(
                id,
                config,
                threads,
                modes,
                specs.size(),
                repetitions,
                specs.size() * repetitions
        );
        jobs.put(id, job);
        try {
            jobExecutor.submit(() -> run(job, specs));
        } catch (RuntimeException exception) {
            jobs.remove(id);
            throw exception;
        }
        return job.statusResponse();
    }

    public Optional<BenchmarkStatusResponse> status(String id) {
        BenchmarkJob job = jobs.get(id);
        return job == null ? Optional.empty() : Optional.of(job.statusResponse());
    }

    public Optional<BenchmarkResultsResponse> results(String id) {
        BenchmarkJob job = jobs.get(id);
        if (job == null || job.status() != JobStatus.COMPLETED) {
            return Optional.empty();
        }
        return Optional.of(job.resultsResponse());
    }

    public Optional<JobStatus> state(String id) {
        BenchmarkJob job = jobs.get(id);
        return job == null ? Optional.empty() : Optional.of(job.status());
    }

    private void run(BenchmarkJob job, List<BenchmarkRunner.RunSpec> specs) {
        job.markRunning();
        try {
            BenchmarkRunner runner = new BenchmarkRunner(
                    job.config(),
                    job.repetitions(),
                    completed -> job.incrementCompletedRuns()
            );
            BenchmarkRunner.Outcome outcome = runner.run(specs);
            SimulationResult reference = outcome.reference();

            List<BenchmarkRunResult> runResults = new ArrayList<>(outcome.measurements().size());
            for (BenchmarkRunner.Measurement measurement : outcome.measurements()) {
                SimulationResult best = measurement.best();
                double speedup = reference.elapsedNanos()
                        / (double) Math.max(1L, best.elapsedNanos());
                double efficiency = speedup / best.threads();
                List<Long> samples = measurement.samples().stream()
                        .map(SimulationResult::elapsedNanos)
                        .toList();
                runResults.add(new BenchmarkRunResult(
                        measurement.spec().mode().apiName(),
                        best.strategy(),
                        best.threads(),
                        best.elapsedNanos(),
                        best.elapsedMillis(),
                        best.meetingCount(),
                        measurement.ecartMax(),
                        speedup,
                        efficiency,
                        measurement.spec().reference(),
                        samples.size(),
                        samples
                ));
            }

            ValidationResponse validation = validationService.registerBenchmark(
                    job.id(),
                    job.config(),
                    outcome.allSamples(),
                    reference
            );
            job.complete(runResults, validation);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            job.cancel("Benchmark interrupted");
        } catch (Throwable throwable) {
            job.fail(throwable);
        }
    }

    private static List<Integer> normalizeThreads(List<Integer> candidates, SimulationConfig config) {
        if (candidates == null || candidates.isEmpty()) {
            throw new IllegalArgumentException("Field 'threads' must not be empty");
        }
        LinkedHashSet<Integer> unique = new LinkedHashSet<>();
        for (Integer candidate : candidates) {
            if (candidate == null || candidate < 1 || candidate > config.particleCount()) {
                throw new IllegalArgumentException(
                        "threads must be between 1 and particleCount (" + config.particleCount() + ")"
                );
            }
            unique.add(candidate);
        }
        List<Integer> threads = new ArrayList<>(unique);
        threads.sort(Integer::compareTo);
        return List.copyOf(threads);
    }

    private static List<SimulationMode> normalizeModes(List<SimulationMode> candidates) {
        if (candidates == null || candidates.isEmpty()) {
            throw new IllegalArgumentException("Field 'modes' must not be empty");
        }
        return List.copyOf(new LinkedHashSet<>(candidates));
    }

    private static int normalizeRepetitions(int repetitions) {
        if (repetitions < 1 || repetitions > 20) {
            throw new IllegalArgumentException("Field 'repetitions' must be between 1 and 20");
        }
        return repetitions;
    }
}
