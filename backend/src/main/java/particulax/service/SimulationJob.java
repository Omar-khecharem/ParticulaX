package particulax.service;

import particulax.dto.JobProgress;
import particulax.dto.ParticleDto;
import particulax.dto.SimulationConfigDto;
import particulax.dto.SimulationResultsResponse;
import particulax.dto.SimulationSnapshotResponse;
import particulax.dto.SimulationStatistics;
import particulax.dto.SimulationStatusResponse;
import particulax.dto.SnapshotParticleDto;
import particulax.simulation.Particle;
import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationMode;
import particulax.simulation.SimulationResult;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

final class SimulationJob {

    private final String id;
    private final SimulationMode mode;
    private final int threads;
    private final SimulationConfig config;
    private final Instant createdAt;
    private final AtomicInteger completedSteps = new AtomicInteger();

    private volatile JobStatus status = JobStatus.QUEUED;
    private volatile Instant startedAt;
    private volatile Instant finishedAt;
    private volatile SimulationResult result;
    private volatile SnapshotFrame latestSnapshot;
    private volatile String error;

    SimulationJob(String id, SimulationMode mode, int threads, SimulationConfig config) {
        this.id = id;
        this.mode = mode;
        this.threads = threads;
        this.config = config;
        this.createdAt = Instant.now();
    }

    String id() {
        return id;
    }

    SimulationMode mode() {
        return mode;
    }

    int threads() {
        return threads;
    }

    SimulationConfig config() {
        return config;
    }

    JobStatus status() {
        return status;
    }

    void markRunning() {
        startedAt = Instant.now();
        status = JobStatus.RUNNING;
    }

    void setCompletedSteps(int completedSteps) {
        this.completedSteps.set(completedSteps);
    }

    void setSnapshot(int step, double[] x, double[] y, double[] vx, double[] vy) {
        this.latestSnapshot = new SnapshotFrame(step, x, y, vx, vy);
    }

    void complete(SimulationResult result) {
        this.completedSteps.set(config.steps());
        this.result = result;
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

    SimulationResult result() {
        return result;
    }

    SimulationStatusResponse statusResponse() {
        return new SimulationStatusResponse(
                id,
                status.apiName(),
                mode.apiName(),
                threads,
                SimulationConfigDto.from(config),
                JobProgress.of(completedSteps.get(), config.steps(), "steps"),
                createdAt.toString(),
                timestamp(startedAt),
                timestamp(finishedAt),
                error
        );
    }

    SimulationResultsResponse resultsResponse() {
        SimulationResult current = result;
        if (current == null) {
            throw new IllegalStateException("Simulation results are not available");
        }
        List<ParticleDto> particles = new ArrayList<>(current.particles().size());
        for (Particle particle : current.particles()) {
            particles.add(ParticleDto.from(particle));
        }
        return new SimulationResultsResponse(
                id,
                status.apiName(),
                mode.apiName(),
                current.strategy(),
                current.threads(),
                SimulationConfigDto.from(current.config()),
                current.elapsedNanos(),
                current.elapsedMillis(),
                current.config().particleCount(),
                current.meetingCount(),
                SimulationStatistics.from(current),
                particles
        );
    }

    Optional<SimulationSnapshotResponse> snapshotResponse() {
        SnapshotFrame frame = latestSnapshot;
        SimulationResult current = result;
        if (frame == null && current == null) {
            return Optional.empty();
        }

        List<SnapshotParticleDto> particles = new ArrayList<>(config.particleCount());
        int step;
        if (frame != null) {
            step = frame.step();
            for (int index = 0; index < config.particleCount(); index++) {
                particles.add(new SnapshotParticleDto(
                        index,
                        frame.x()[index],
                        frame.y()[index],
                        frame.vx()[index],
                        frame.vy()[index]
                ));
            }
        } else {
            step = config.steps();
            for (Particle particle : current.particles()) {
                particles.add(new SnapshotParticleDto(
                        particle.index(),
                        particle.x(),
                        particle.y(),
                        particle.vx(),
                        particle.vy()
                ));
            }
        }

        return Optional.of(new SimulationSnapshotResponse(
                id,
                status.apiName(),
                mode.apiName(),
                threads,
                step,
                config.steps(),
                config.particleCount(),
                particles
        ));
    }

    private static String timestamp(Instant instant) {
        return instant == null ? null : instant.toString();
    }

    private record SnapshotFrame(
            int step,
            double[] x,
            double[] y,
            double[] vx,
            double[] vy
    ) {
    }
}
