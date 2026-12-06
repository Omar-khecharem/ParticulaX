package particulax.simulation;

import particulax.TestSupport;
import particulax.synchronization.Barrier;
import particulax.synchronization.BarrierType;
import particulax.synchronization.LockBarrier;
import particulax.synchronization.MonitorBarrier;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static particulax.TestSupport.check;
import static particulax.TestSupport.expectThrows;

public final class SimulationEngineTest {

    private SimulationEngineTest() {
    }

    public static void main(String[] args) throws Exception {
        TestSupport.reset();
        System.out.println("ParticulaX simulation engine tests");

        testDefaults();
        testInitialization();
        testPhysicsFormulas();
        testPartitions();
        testBarriers();

        SimulationConfig small = new SimulationConfig(137, 12, 42L, 0.01, 0.01, 0.5);
        SimulationResult smallReference = new SequentialSimulation(small).run();
        verifyResult(smallReference, small, 1);
        verifyReferenceReproducibility(small, smallReference);
        testSimpleParallel(small, smallReference);
        testPersistentParallel(small, smallReference);
        testProgressReporting();
        testSnapshotReporting();

        testDefaultConfiguration();

        System.out.printf(Locale.ROOT, "OK - %d assertions passed%n", TestSupport.checkCount());
    }

    private static void testDefaults() {
        SimulationConfig defaults = SimulationConfig.defaults();
        check(defaults.particleCount() == 2000, "default particle count must be 2000");
        check(defaults.steps() == 100, "default steps must be 100");
        check(defaults.seed() == 42L, "default seed must be 42");
        check(defaults.dt() == 0.01, "default dt must be 0.01");
        check(defaults.softeningSquared() == 0.01, "default softening squared must be 0.01");
        check(defaults.neighborThreshold() == 0.5, "default neighbor threshold must be 0.5");

        expectThrows(
                IllegalArgumentException.class,
                () -> new SimulationConfig(0, 100, 42L, 0.01, 0.01, 0.5),
                "particle count must be validated"
        );
        expectThrows(
                IllegalArgumentException.class,
                () -> new SimulationConfig(2000, 0, 42L, 0.01, 0.01, 0.5),
                "steps must be validated"
        );
        expectThrows(
                IllegalArgumentException.class,
                () -> new SimulationConfig(2000, 100, 42L, 0.0, 0.01, 0.5),
                "dt must be validated"
        );
        expectThrows(
                IllegalArgumentException.class,
                () -> new SimulationConfig(2000, 100, 42L, 0.01, 0.0, 0.5),
                "softening must be validated"
        );
        expectThrows(
                IllegalArgumentException.class,
                () -> new SimulationConfig(2000, 100, 42L, 0.01, 0.01, 0.0),
                "neighbor threshold must be validated"
        );
    }

    private static void testInitialization() {
        SimulationConfig config = new SimulationConfig(64, 1, 42L, 0.01, 0.01, 0.5);
        Simulation simulation = new Simulation(config);
        Random random = new Random(42L);

        check(simulation.n == 64, "simulation size must match config");
        for (int index = 0; index < simulation.n; index++) {
            check(simulation.x[index] == random.nextDouble() * 100, "x initialization must be deterministic");
            check(simulation.y[index] == random.nextDouble() * 100, "y initialization must be deterministic");
            check(simulation.vx[index] == 0.0, "initial vx must be zero");
            check(simulation.vy[index] == 0.0, "initial vy must be zero");
            check(simulation.ax[index] == 0.0, "initial ax must be zero");
            check(simulation.ay[index] == 0.0, "initial ay must be zero");
        }
    }

    private static void testPhysicsFormulas() {
        SimulationConfig config = new SimulationConfig(8, 1, 42L, 0.02, 0.03, 0.7);
        Simulation simulation = new Simulation(config);
        double[] initialX = simulation.x.clone();
        double[] initialY = simulation.y.clone();

        simulation.computeAccelerations(0, simulation.n);

        for (int i = 0; i < simulation.n; i++) {
            double expectedAx = 0;
            double expectedAy = 0;
            for (int j = 0; j < simulation.n; j++) {
                if (i == j) {
                    continue;
                }
                double dx = initialX[j] - initialX[i];
                double dy = initialY[j] - initialY[i];
                double d2 = dx * dx + dy * dy + config.softeningSquared();
                double f = 1.0 / (d2 * Math.sqrt(d2));
                expectedAx += dx * f;
                expectedAy += dy * f;
            }
            check(simulation.ax[i] == expectedAx, "ax formula must match the subject");
            check(simulation.ay[i] == expectedAy, "ay formula must match the subject");
        }

        double[] accelerationsX = simulation.ax.clone();
        double[] accelerationsY = simulation.ay.clone();
        simulation.updatePositions(0, simulation.n);

        for (int i = 0; i < simulation.n; i++) {
            double expectedVx = accelerationsX[i] * config.dt();
            double expectedVy = accelerationsY[i] * config.dt();
            check(simulation.vx[i] == expectedVx, "vx update must match the subject");
            check(simulation.vy[i] == expectedVy, "vy update must match the subject");
            check(simulation.x[i] == initialX[i] + expectedVx * config.dt(), "x update must match the subject");
            check(simulation.y[i] == initialY[i] + expectedVy * config.dt(), "y update must match the subject");
        }
    }

    private static void testPartitions() {
        int particleCount = 137;
        for (int partitions = 1; partitions <= 8; partitions++) {
            boolean[] covered = new boolean[particleCount];
            for (int partition = 0; partition < partitions; partition++) {
                int start = SimulationEngine.partitionStart(particleCount, partitions, partition);
                int end = SimulationEngine.partitionEnd(particleCount, partitions, partition);
                check(start >= 0, "partition start must be non-negative");
                check(end <= particleCount, "partition end must stay in bounds");
                check(start < end, "partition must not be empty");
                for (int index = start; index < end; index++) {
                    check(!covered[index], "particle " + index + " must not be covered twice");
                    covered[index] = true;
                }
            }
            for (int index = 0; index < covered.length; index++) {
                check(covered[index], "particle " + index + " must be covered");
            }
        }
    }

    private static void testBarriers() throws InterruptedException {
        testBarrier("monitor", new MonitorBarrier(3), 3);
        testBarrier("lock", new LockBarrier(3), 3);
        testBarrierAbort("monitor", new MonitorBarrier(2));
        testBarrierAbort("lock", new LockBarrier(2));
    }

    private static void testBarrierAbort(String name, Barrier barrier) throws InterruptedException {
        AtomicReference<Throwable> failure = new AtomicReference<>();
        Thread waiter = new Thread(() -> {
            try {
                barrier.await();
            } catch (Throwable throwable) {
                failure.set(throwable);
            }
        }, "barrier-abort-test-" + name);
        waiter.setDaemon(true);
        waiter.start();
        barrier.abort();
        waiter.join(5_000);
        check(!waiter.isAlive(), name + " barrier abort must not deadlock");
        check(failure.get() != null, name + " barrier must reject await after abort");
    }

    private static void testBarrier(String name, Barrier barrier, int parties) throws InterruptedException {
        int rounds = 5;
        AtomicInteger phaseOne = new AtomicInteger();
        AtomicInteger phaseTwo = new AtomicInteger();
        AtomicReference<Throwable> failure = new AtomicReference<>();
        Thread[] threads = new Thread[parties];

        for (int index = 0; index < parties; index++) {
            Thread thread = new Thread(() -> {
                try {
                    for (int round = 0; round < rounds; round++) {
                        barrier.await();
                        phaseOne.incrementAndGet();
                        barrier.await();
                        phaseTwo.incrementAndGet();
                    }
                } catch (Throwable throwable) {
                    failure.compareAndSet(null, throwable);
                }
            }, "barrier-test-" + name + "-" + index);
            thread.setDaemon(true);
            threads[index] = thread;
            thread.start();
        }

        for (Thread thread : threads) {
            thread.join(10_000);
            check(!thread.isAlive(), name + " barrier must not deadlock");
        }

        Throwable error = failure.get();
        if (error != null) {
            throw new AssertionError(name + " barrier failed", error);
        }
        check(phaseOne.get() == parties * rounds, name + " barrier must release phase one");
        check(phaseTwo.get() == parties * rounds, name + " barrier must release phase two");
    }

    private static void verifyReferenceReproducibility(
            SimulationConfig config,
            SimulationResult reference
    ) throws InterruptedException {
        SimulationResult repeat = new SequentialSimulation(config).run();
        verifyResult(repeat, config, 1);
        check(reference.hasSamePositions(repeat), "sequential execution must be reproducible");
        check(reference.meetingCount() == repeat.meetingCount(), "meeting count must be reproducible");
    }

    private static void testSimpleParallel(
            SimulationConfig config,
            SimulationResult reference
    ) throws InterruptedException {
        for (int threads : new int[]{1, 2, 4, 8}) {
            SimulationResult result = new SimpleParallelSimulation(config, threads).run();
            verifyResult(result, config, threads);
            check(result.strategy().equals("simple-parallel"), "simple parallel strategy name must match");
            check(result.ecartMax(reference) == 0.0, "simple parallel T=" + threads + " must match reference");
            check(result.meetingCount() == reference.meetingCount(), "simple parallel meetings must match");
            System.out.printf(
                    Locale.ROOT,
                    "  simple-parallel T=%d : %.3f ms, meetings=%d, ecartMax=%.1f%n",
                    threads,
                    result.elapsedMillis(),
                    result.meetingCount(),
                    result.ecartMax(reference)
            );
        }
    }

    private static void testPersistentParallel(
            SimulationConfig config,
            SimulationResult reference
    ) throws InterruptedException {
        for (BarrierType type : BarrierType.values()) {
            for (int threads : new int[]{1, 2, 4, 8}) {
                SimulationResult result = new PersistentParallelSimulation(config, threads, type).run();
                verifyResult(result, config, threads);
                check(
                        result.strategy().equals("persistent-" + type.name().toLowerCase(Locale.ROOT)),
                        "persistent strategy name must match"
                );
                check(result.ecartMax(reference) == 0.0, "persistent " + type + " T=" + threads + " must match reference");
                check(result.meetingCount() == reference.meetingCount(), "persistent meetings must match");
                System.out.printf(
                        Locale.ROOT,
                        "  persistent-%s T=%d : %.3f ms, meetings=%d, ecartMax=%.1f%n",
                        type.name().toLowerCase(Locale.ROOT),
                        threads,
                        result.elapsedMillis(),
                        result.meetingCount(),
                        result.ecartMax(reference)
                );
            }
        }
    }

    private static void testProgressReporting() throws InterruptedException {
        SimulationConfig config = new SimulationConfig(16, 5, 7L, 0.01, 0.01, 0.5);

        List<Integer> sequential = new ArrayList<>();
        SequentialSimulation sequentialSimulation = new SequentialSimulation(config);
        sequentialSimulation.setProgressListener(sequential::add);
        sequentialSimulation.run();
        check(sequential.equals(List.of(1, 2, 3, 4, 5)), "sequential progress must report every step");

        List<Integer> simple = new ArrayList<>();
        SimpleParallelSimulation simpleSimulation = new SimpleParallelSimulation(config, 4);
        simpleSimulation.setProgressListener(simple::add);
        simpleSimulation.run();
        check(simple.equals(List.of(1, 2, 3, 4, 5)), "simple parallel progress must report every step");

        for (BarrierType type : BarrierType.values()) {
            List<Integer> persistent = new ArrayList<>();
            PersistentParallelSimulation persistentSimulation =
                    new PersistentParallelSimulation(config, 4, type);
            persistentSimulation.setProgressListener(persistent::add);
            persistentSimulation.run();
            check(!persistent.isEmpty(), "persistent progress must be reported");
            check(
                    persistent.get(persistent.size() - 1) == config.steps(),
                    "persistent progress must reach the final step"
            );
            int previous = 0;
            for (int value : persistent) {
                check(value >= previous, "persistent progress must not decrease");
                check(value >= 0 && value <= config.steps(), "persistent progress must stay in range");
                previous = value;
            }
        }
    }

    private static void testSnapshotReporting() throws InterruptedException {
        SimulationConfig config = new SimulationConfig(24, 5, 11L, 0.01, 0.01, 0.5);
        SimulationResult reference = new SequentialSimulation(config).run();
        List<Integer> expectedSteps = List.of(1, 2, 3, 4, 5);

        List<Integer> sequentialSteps = new ArrayList<>();
        List<double[]> sequentialFrame = new ArrayList<>();
        SequentialSimulation sequential = new SequentialSimulation(config);
        sequential.setSnapshotListener((step, x, y, vx, vy) -> {
            sequentialSteps.add(step);
            if (step == config.steps()) {
                storeFrame(sequentialFrame, x, y, vx, vy);
            }
        });
        sequential.run();
        check(sequentialSteps.equals(expectedSteps), "sequential snapshots must report every step");
        checkSnapshotMatches(sequentialFrame, reference);

        List<Integer> simpleSteps = new ArrayList<>();
        List<double[]> simpleFrame = new ArrayList<>();
        SimpleParallelSimulation simple = new SimpleParallelSimulation(config, 3);
        simple.setSnapshotListener((step, x, y, vx, vy) -> {
            simpleSteps.add(step);
            if (step == config.steps()) {
                storeFrame(simpleFrame, x, y, vx, vy);
            }
        });
        SimulationResult simpleResult = simple.run();
        check(simpleSteps.equals(expectedSteps), "simple parallel snapshots must report every step");
        checkSnapshotMatches(simpleFrame, simpleResult);
        check(simpleResult.ecartMax(reference) == 0.0, "simple parallel snapshot run must match reference");

        for (BarrierType type : BarrierType.values()) {
            List<Integer> persistentSteps = new ArrayList<>();
            List<double[]> persistentFrame = new ArrayList<>();
            PersistentParallelSimulation persistent = new PersistentParallelSimulation(config, 4, type);
            persistent.setSnapshotListener((step, x, y, vx, vy) -> {
                persistentSteps.add(step);
                if (step == config.steps()) {
                    storeFrame(persistentFrame, x, y, vx, vy);
                }
            });
            SimulationResult persistentResult = persistent.run();
            check(persistentSteps.equals(expectedSteps),
                    "persistent " + type + " snapshots must report every step");
            checkSnapshotMatches(persistentFrame, persistentResult);
            check(persistentResult.ecartMax(reference) == 0.0,
                    "persistent " + type + " snapshot run must match reference");
        }
    }

    private static void storeFrame(List<double[]> frame, double[] x, double[] y, double[] vx, double[] vy) {
        frame.add(x);
        frame.add(y);
        frame.add(vx);
        frame.add(vy);
    }

    private static void checkSnapshotMatches(List<double[]> frame, SimulationResult result) {
        check(frame.size() == 4, "snapshot frame must contain x, y, vx and vy");
        double[] x = frame.get(0);
        double[] y = frame.get(1);
        double[] vx = frame.get(2);
        double[] vy = frame.get(3);
        check(x.length == result.particles().size(), "snapshot must contain every particle");
        for (int index = 0; index < x.length; index++) {
            Particle particle = result.particles().get(index);
            check(x[index] == particle.x(), "snapshot x must match the final result");
            check(y[index] == particle.y(), "snapshot y must match the final result");
            check(vx[index] == particle.vx(), "snapshot vx must match the final result");
            check(vy[index] == particle.vy(), "snapshot vy must match the final result");
        }
    }

    private static void testDefaultConfiguration() throws InterruptedException {
        SimulationConfig config = SimulationConfig.defaults();
        System.out.println("  full sequential reference...");
        SimulationResult reference = new SequentialSimulation(config).run();
        verifyResult(reference, config, 1);

        System.out.println("  full sequential reproducibility...");
        SimulationResult repeat = new SequentialSimulation(config).run();
        verifyResult(repeat, config, 1);
        check(reference.ecartMax(repeat) == 0.0, "full sequential execution must be reproducible");
        check(reference.meetingCount() == repeat.meetingCount(), "full meeting count must be reproducible");
        System.out.printf(
                Locale.ROOT,
                "  sequential : %.3f ms, meetings=%d%n",
                reference.elapsedMillis(),
                reference.meetingCount()
        );

        for (int threads : new int[]{2, 4}) {
            SimulationResult simple = new SimpleParallelSimulation(config, threads).run();
            verifyResult(simple, config, threads);
            check(simple.ecartMax(reference) == 0.0, "full simple parallel T=" + threads + " must match reference");
            check(simple.meetingCount() == reference.meetingCount(), "full simple parallel meetings must match");
            System.out.printf(
                    Locale.ROOT,
                    "  simple-parallel T=%d : %.3f ms, meetings=%d, ecartMax=%.1f%n",
                    threads,
                    simple.elapsedMillis(),
                    simple.meetingCount(),
                    simple.ecartMax(reference)
            );
        }

        for (BarrierType type : BarrierType.values()) {
            for (int threads : new int[]{2, 4}) {
                SimulationResult persistent = new PersistentParallelSimulation(config, threads, type).run();
                verifyResult(persistent, config, threads);
                check(
                        persistent.ecartMax(reference) == 0.0,
                        "full persistent " + type + " T=" + threads + " must match reference"
                );
                check(persistent.meetingCount() == reference.meetingCount(), "full persistent meetings must match");
                System.out.printf(
                        Locale.ROOT,
                        "  persistent-%s T=%d : %.3f ms, meetings=%d, ecartMax=%.1f%n",
                        type.name().toLowerCase(Locale.ROOT),
                        threads,
                        persistent.elapsedMillis(),
                        persistent.meetingCount(),
                        persistent.ecartMax(reference)
                );
            }
        }
    }

    private static void verifyResult(SimulationResult result, SimulationConfig config, int threads) {
        check(result != null, "result must not be null");
        check(result.strategy() != null && !result.strategy().isBlank(), "strategy must not be blank");
        check(result.config().equals(config), "result config must match");
        check(result.threads() == threads, "result thread count must match");
        check(result.elapsedNanos() >= 0, "elapsed time must not be negative");
        check(result.meetingCount() >= 0, "meeting count must not be negative");
        check(result.meetingCount() <= config.particleCount(), "meeting count must stay in bounds");
        check(result.particles().size() == config.particleCount(), "all particles must be returned");

        for (int index = 0; index < result.particles().size(); index++) {
            Particle particle = result.particles().get(index);
            check(particle.index() == index, "particle indexes must be contiguous");
            check(Double.isFinite(particle.x()), "x must be finite");
            check(Double.isFinite(particle.y()), "y must be finite");
            check(Double.isFinite(particle.vx()), "vx must be finite");
            check(Double.isFinite(particle.vy()), "vy must be finite");
            check(Double.isFinite(particle.ax()), "ax must be finite");
            check(Double.isFinite(particle.ay()), "ay must be finite");
        }
    }
}
