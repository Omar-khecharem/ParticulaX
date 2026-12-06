package particulax.benchmark;

import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationMode;
import particulax.simulation.SimulationResult;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.function.IntConsumer;

/**
 * Exécute le protocole de mesure officiel : chaque configuration est mesurée
 * plusieurs fois et seule la meilleure durée est conservée pour les métriques.
 */
public final class BenchmarkRunner {

    public record RunSpec(SimulationMode mode, int threads, boolean reference) {
        public RunSpec {
            Objects.requireNonNull(mode, "mode");
            if (threads < 1) {
                throw new IllegalArgumentException("threads must be greater than zero");
            }
        }
    }

    public record Measurement(
            RunSpec spec,
            SimulationResult best,
            List<SimulationResult> samples,
            double ecartMax
    ) {
        public Measurement {
            Objects.requireNonNull(spec, "spec");
            Objects.requireNonNull(best, "best");
            samples = List.copyOf(samples);
            if (samples.isEmpty()) {
                throw new IllegalArgumentException("samples must not be empty");
            }
        }
    }

    public record Outcome(
            List<Measurement> measurements,
            SimulationResult reference,
            List<SimulationResult> allSamples
    ) {
        public Outcome {
            measurements = List.copyOf(measurements);
            Objects.requireNonNull(reference, "reference");
            allSamples = List.copyOf(allSamples);
        }
    }

    private final SimulationConfig config;
    private final int repetitions;
    private final IntConsumer progress;

    public BenchmarkRunner(SimulationConfig config, int repetitions, IntConsumer progress) {
        this.config = Objects.requireNonNull(config, "config");
        if (repetitions < 1) {
            throw new IllegalArgumentException("repetitions must be greater than zero");
        }
        this.repetitions = repetitions;
        this.progress = progress == null ? completed -> {
        } : progress;
    }

    public Outcome run(List<RunSpec> specs) throws InterruptedException {
        Objects.requireNonNull(specs, "specs");
        if (specs.isEmpty()) {
            throw new IllegalArgumentException("specs must not be empty");
        }

        List<Measurement> measurements = new ArrayList<>(specs.size());
        List<SimulationResult> allSamples = new ArrayList<>(specs.size() * repetitions);
        SimulationResult reference = null;
        int completed = 0;

        for (RunSpec spec : specs) {
            List<SimulationResult> samples = new ArrayList<>(repetitions);
            for (int repetition = 0; repetition < repetitions; repetition++) {
                if (Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("Benchmark interrupted");
                }
                SimulationResult result = spec.mode().create(config, spec.threads()).run();
                samples.add(result);
                allSamples.add(result);
                completed++;
                progress.accept(completed);
            }

            SimulationResult best = fastest(samples);
            if (spec.reference()) {
                reference = best;
            }

            double ecartMax = 0.0;
            if (reference != null) {
                for (SimulationResult sample : samples) {
                    ecartMax = Math.max(ecartMax, sample.ecartMax(reference));
                }
            }
            measurements.add(new Measurement(spec, best, samples, ecartMax));
        }

        if (reference == null) {
            throw new IllegalStateException("Sequential reference was not executed");
        }
        return new Outcome(measurements, reference, allSamples);
    }

    public static List<RunSpec> specifications(List<Integer> threads, List<SimulationMode> modes) {
        Objects.requireNonNull(threads, "threads");
        Objects.requireNonNull(modes, "modes");
        if (threads.isEmpty()) {
            throw new IllegalArgumentException("threads must not be empty");
        }
        if (modes.isEmpty()) {
            throw new IllegalArgumentException("modes must not be empty");
        }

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

    private static SimulationResult fastest(List<SimulationResult> samples) {
        return samples.stream()
                .min(Comparator.comparingLong(SimulationResult::elapsedNanos))
                .orElseThrow();
    }
}
