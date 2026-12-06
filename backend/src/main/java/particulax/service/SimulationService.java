package particulax.service;

import particulax.dto.SimulationRequest;
import particulax.dto.SimulationResultsResponse;
import particulax.dto.SimulationSnapshotResponse;
import particulax.dto.SimulationStatusResponse;
import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationEngine;
import particulax.simulation.SimulationMode;
import particulax.simulation.SimulationResult;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class SimulationService {

    private final JobExecutor jobExecutor;
    private final ValidationService validationService;
    private final Map<String, SimulationJob> jobs = new ConcurrentHashMap<>();

    public SimulationService(JobExecutor jobExecutor, ValidationService validationService) {
        this.jobExecutor = jobExecutor;
        this.validationService = validationService;
    }

    public SimulationStatusResponse submit(SimulationRequest request) {
        SimulationConfig config = request.toConfig();
        validateThreads(request.mode(), request.threads(), config);

        String id = UUID.randomUUID().toString();
        SimulationJob job = new SimulationJob(id, request.mode(), request.threads(), config);
        jobs.put(id, job);
        try {
            jobExecutor.submit(() -> run(job));
        } catch (RuntimeException exception) {
            jobs.remove(id);
            throw exception;
        }
        return job.statusResponse();
    }

    public Optional<SimulationStatusResponse> status(String id) {
        SimulationJob job = jobs.get(id);
        return job == null ? Optional.empty() : Optional.of(job.statusResponse());
    }

    public Optional<SimulationResultsResponse> results(String id) {
        SimulationJob job = jobs.get(id);
        if (job == null || job.status() != JobStatus.COMPLETED) {
            return Optional.empty();
        }
        return Optional.of(job.resultsResponse());
    }

    public Optional<SimulationSnapshotResponse> snapshot(String id) {
        SimulationJob job = jobs.get(id);
        return job == null ? Optional.empty() : job.snapshotResponse();
    }

    public Optional<JobStatus> state(String id) {
        SimulationJob job = jobs.get(id);
        return job == null ? Optional.empty() : Optional.of(job.status());
    }

    private void run(SimulationJob job) {
        job.markRunning();
        try {
            SimulationEngine engine = job.mode().create(job.config(), job.threads());
            engine.setProgressListener(job::setCompletedSteps);
            engine.setSnapshotListener(job::setSnapshot);
            SimulationResult result = engine.run();
            validationService.registerSimulation(job.id(), result);
            job.complete(result);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            job.cancel("Simulation interrupted");
        } catch (Throwable throwable) {
            job.fail(throwable);
        }
    }

    private static void validateThreads(SimulationMode mode, int threads, SimulationConfig config) {
        if (threads < 1 || threads > config.particleCount()) {
            throw new IllegalArgumentException(
                    "threads must be between 1 and particleCount (" + config.particleCount() + ")"
            );
        }
        if (mode == SimulationMode.SEQUENTIAL && threads != 1) {
            throw new IllegalArgumentException("threads must be 1 when mode is sequential");
        }
    }
}
