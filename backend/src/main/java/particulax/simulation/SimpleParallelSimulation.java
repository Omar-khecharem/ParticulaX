package particulax.simulation;

public final class SimpleParallelSimulation extends SimulationEngine {

    public SimpleParallelSimulation(SimulationConfig config, int threads) {
        super("simple-parallel", config, threads);
    }

    @Override
    protected void executeSteps() throws InterruptedException {
        int particleCount = config.particleCount();
        for (int step = 0; step < config.steps(); step++) {
            Thread[] workers = new Thread[threads];
            for (int partition = 0; partition < threads; partition++) {
                int start = startFor(partition);
                int end = endFor(partition);
                int currentStep = step;
                int currentPartition = partition;
                workers[partition] = new Thread(
                        () -> simulation.computeAccelerations(start, end),
                        "particulax-simple-" + currentStep + "-" + currentPartition
                );
            }
            for (Thread worker : workers) {
                worker.start();
            }
            joinAll(workers);
            simulation.updatePositions(0, particleCount);
            reportStepCompleted(step + 1);
            reportSnapshot(step + 1);
        }
    }
}
