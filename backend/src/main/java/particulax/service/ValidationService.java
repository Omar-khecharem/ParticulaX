package particulax.service;

import particulax.dto.SimulationConfigDto;
import particulax.dto.ValidationCheck;
import particulax.dto.ValidationResponse;
import particulax.simulation.Particle;
import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationResult;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

public final class ValidationService {

    private final Map<String, ValidationResponse> reports = new ConcurrentHashMap<>();

    public ValidationResponse registerSimulation(String id, SimulationResult result) {
        SimulationConfig config = result.config();
        int expectedCount = config.particleCount();
        boolean particleCount = result.particles().size() == expectedCount;
        boolean indexes = particleIndexesMatch(result);
        boolean finite = allFinite(result);
        boolean meetingRange = result.meetingCount() >= 0 && result.meetingCount() <= expectedCount;
        boolean elapsed = result.elapsedNanos() >= 0;

        List<ValidationCheck> checks = List.of(
                new ValidationCheck(
                        "particleCountMatchesConfig",
                        particleCount,
                        "expected " + expectedCount + " particles, got " + result.particles().size()
                ),
                new ValidationCheck(
                        "particleIndexesMatch",
                        indexes,
                        indexes ? "indexes are contiguous" : "particle indexes are not contiguous"
                ),
                new ValidationCheck(
                        "finiteValues",
                        finite,
                        finite ? "all coordinates and velocities are finite" : "non-finite values found"
                ),
                new ValidationCheck(
                        "meetingCountInRange",
                        meetingRange,
                        "meetings=" + result.meetingCount() + ", particles=" + expectedCount
                ),
                new ValidationCheck(
                        "elapsedNonNegative",
                        elapsed,
                        "elapsedNanos=" + result.elapsedNanos()
                )
        );
        boolean allPassed = checks.stream().allMatch(ValidationCheck::passed);
        ValidationResponse report = new ValidationResponse(
                id,
                "simulation",
                "completed",
                SimulationConfigDto.from(config),
                checks,
                null,
                allPassed,
                Instant.now().toString()
        );
        reports.put(id, report);
        return report;
    }

    public ValidationResponse registerBenchmark(
            String id,
            SimulationConfig config,
            List<SimulationResult> results,
            SimulationResult reference
    ) {
        boolean runsPresent = !results.isEmpty();
        boolean referencePresent = reference != null;
        boolean particleCount = results.stream()
                .allMatch(result -> result.particles().size() == config.particleCount());
        boolean indexes = results.stream().allMatch(ValidationService::particleIndexesMatch);
        boolean finite = results.stream().allMatch(ValidationService::allFinite);
        boolean meetings = referencePresent && results.stream()
                .allMatch(result -> result.meetingCount() == reference.meetingCount());
        boolean elapsed = results.stream().allMatch(result -> result.elapsedNanos() >= 0);

        Double maxEcart = null;
        boolean positions = false;
        if (referencePresent && particleCount) {
            double maximum = 0.0;
            boolean comparable = true;
            for (SimulationResult result : results) {
                if (result.particles().size() != reference.particles().size()) {
                    comparable = false;
                    break;
                }
                maximum = Math.max(maximum, result.ecartMax(reference));
            }
            if (comparable) {
                maxEcart = maximum;
                positions = maximum == 0.0;
            }
        }

        List<ValidationCheck> checks = new ArrayList<>();
        checks.add(new ValidationCheck(
                "runsPresent",
                runsPresent,
                results.size() + " runs recorded"
        ));
        checks.add(new ValidationCheck(
                "referencePresent",
                referencePresent,
                referencePresent ? "sequential reference is present" : "sequential reference is missing"
        ));
        checks.add(new ValidationCheck(
                "particleCountMatchesConfig",
                particleCount,
                "expected " + config.particleCount() + " particles per run"
        ));
        checks.add(new ValidationCheck(
                "particleIndexesMatch",
                indexes,
                indexes ? "indexes are contiguous for every run" : "invalid particle indexes found"
        ));
        checks.add(new ValidationCheck(
                "finiteValues",
                finite,
                finite ? "all values are finite" : "non-finite values found"
        ));
        checks.add(new ValidationCheck(
                "meetingCountsMatchReference",
                meetings,
                meetings ? "all meeting counts match the reference" : "meeting counts differ from the reference"
        ));
        checks.add(new ValidationCheck(
                "positionsMatchReference",
                positions,
                maxEcart == null ? "positions could not be compared" : "max ecart=" + maxEcart
        ));
        checks.add(new ValidationCheck(
                "elapsedNonNegative",
                elapsed,
                elapsed ? "all elapsed times are non-negative" : "negative elapsed time found"
        ));

        boolean allPassed = checks.stream().allMatch(ValidationCheck::passed);
        ValidationResponse report = new ValidationResponse(
                id,
                "benchmark",
                "completed",
                SimulationConfigDto.from(config),
                List.copyOf(checks),
                maxEcart,
                allPassed,
                Instant.now().toString()
        );
        reports.put(id, report);
        return report;
    }

    public Optional<ValidationResponse> get(String id) {
        return Optional.ofNullable(reports.get(id));
    }

    private static boolean particleIndexesMatch(SimulationResult result) {
        List<Particle> particles = result.particles();
        for (int index = 0; index < particles.size(); index++) {
            if (particles.get(index).index() != index) {
                return false;
            }
        }
        return true;
    }

    private static boolean allFinite(SimulationResult result) {
        for (Particle particle : result.particles()) {
            if (!Double.isFinite(particle.x())
                    || !Double.isFinite(particle.y())
                    || !Double.isFinite(particle.vx())
                    || !Double.isFinite(particle.vy())
                    || !Double.isFinite(particle.ax())
                    || !Double.isFinite(particle.ay())) {
                return false;
            }
        }
        return true;
    }
}
