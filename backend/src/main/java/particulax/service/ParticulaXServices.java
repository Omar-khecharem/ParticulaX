package particulax.service;

public final class ParticulaXServices implements AutoCloseable {

    private final JobExecutor jobExecutor;
    private final ValidationService validationService;
    private final SimulationService simulationService;
    private final BenchmarkService benchmarkService;

    public ParticulaXServices() {
        this(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors())));
    }

    public ParticulaXServices(int jobThreads) {
        this.jobExecutor = new JobExecutor(jobThreads);
        this.validationService = new ValidationService();
        this.simulationService = new SimulationService(jobExecutor, validationService);
        this.benchmarkService = new BenchmarkService(jobExecutor, validationService);
    }

    public SimulationService simulationService() {
        return simulationService;
    }

    public BenchmarkService benchmarkService() {
        return benchmarkService;
    }

    public ValidationService validationService() {
        return validationService;
    }

    @Override
    public void close() {
        jobExecutor.close();
    }
}
