package particulax.service;

import particulax.dto.BenchmarkRequest;
import particulax.dto.BenchmarkResultsResponse;
import particulax.dto.BenchmarkRunResult;
import particulax.dto.BenchmarkStatusResponse;
import particulax.dto.ValidationResponse;
import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationEngine;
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
        List<RunSpec> specs = buildRunSpecs(threads, modes);

        String id = UUID.randomUUID().toString();
        BenchmarkJob job = new BenchmarkJob(id, config, threads, modes, specs.size());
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

    private void run(BenchmarkJob job, List<RunSpec> specs) {
        job.markRunning();
        try {
            List<SimulationResult> rawResults = new ArrayList<>(specs.size());
            List<BenchmarkRunResult> runResults = new ArrayList<>(specs.size());
            SimulationResult reference = null;

            for (RunSpec spec : specs) {
                SimulationEngine engine = spec.mode().create(job.config(), spec.threads());
                SimulationResult result = engine.run();
                if (reference == null) {
                    reference = result;
                }
                double ecartMax = result.ecartMax(reference);
                double speedup = reference.elapsedNanos()
                        / (double) Math.max(1L, result.elapsedNanos());
                double efficiency = speedup / result.threads();
                runResults.add(new BenchmarkRunResult(
                        spec.mode().apiName(),
                        result.strategy(),
                        result.threads(),
                        result.elapsedNanos(),
                        result.elapsedMillis(),
                        result.meetingCount(),
                        ecartMax,
                        speedup,
                        efficiency,
                        spec.reference()
                ));
                rawResults.add(result);
                job.incrementCompletedRuns();
            }

            ValidationResponse validation = validationService.registerBenchmark(
                    job.id(),
                    job.config(),
                    rawResults,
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

    private static List<RunSpec> buildRunSpecs(List<Integer> threads, List<SimulationMode> modes) {
        List<RunSpec> specs = new ArrayList<>();
        specs.add(new RunSpec(SimulationMode.SEQUENTIAL, 1, true));
        for (SimulationMode mode : modes) {
            if (mode == SimulationMode.SEQUENTIAL) {
                continue;
            }
            for (int thread : threads) {
                specs.add(new RunSpec(mode, thread, false));
            }
        }
        return List.copyOf(specs);
    }

    private record RunSpec(SimulationMode mode, int threads, boolean reference) {
    }
}
