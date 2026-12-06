package particulax.simulation;

public final class SequentialSimulation extends SimulationEngine {

    public SequentialSimulation(SimulationConfig config) {
        super("sequential", config, 1);
    }

    @Override
    protected void executeSteps() {
        int particleCount = config.particleCount();
        for (int step = 0; step < config.steps(); step++) {
            simulation.computeAccelerations(0, particleCount);
            simulation.updatePositions(0, particleCount);
            reportStepCompleted(step + 1);
            reportSnapshot(step + 1);
        }
    }
}
