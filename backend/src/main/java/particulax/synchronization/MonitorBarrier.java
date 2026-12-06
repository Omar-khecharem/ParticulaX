package particulax.synchronization;

public final class MonitorBarrier implements Barrier {

    private final int parties;
    private int count;
    private int generation;
    private boolean broken;

    public MonitorBarrier(int parties) {
        if (parties < 1) {
            throw new IllegalArgumentException("parties must be greater than zero");
        }
        this.parties = parties;
    }

    @Override
    public synchronized void await() throws InterruptedException {
        if (broken) {
            throw new IllegalStateException("Barrier is broken");
        }
        int currentGeneration = generation;
        count++;
        if (count == parties) {
            count = 0;
            generation++;
            notifyAll();
            return;
        }
        try {
            while (generation == currentGeneration && !broken) {
                wait();
            }
        } catch (InterruptedException exception) {
            breakBarrier();
            throw exception;
        }
        if (broken) {
            throw new IllegalStateException("Barrier is broken");
        }
    }

    private void breakBarrier() {
        broken = true;
        count = 0;
        generation++;
        notifyAll();
    }

    @Override
    public synchronized void abort() {
        if (!broken) {
            breakBarrier();
        }
    }
}
