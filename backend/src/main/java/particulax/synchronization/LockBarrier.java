package particulax.synchronization;

import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;

public final class LockBarrier implements Barrier {

    private final int parties;
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition condition = lock.newCondition();
    private int count;
    private int generation;
    private boolean broken;

    public LockBarrier(int parties) {
        if (parties < 1) {
            throw new IllegalArgumentException("parties must be greater than zero");
        }
        this.parties = parties;
    }

    @Override
    public void await() throws InterruptedException {
        lock.lockInterruptibly();
        try {
            if (broken) {
                throw new IllegalStateException("Barrier is broken");
            }
            int currentGeneration = generation;
            count++;
            if (count == parties) {
                count = 0;
                generation++;
                condition.signalAll();
                return;
            }
            try {
                while (generation == currentGeneration && !broken) {
                    condition.await();
                }
            } catch (InterruptedException exception) {
                breakBarrier();
                throw exception;
            }
            if (broken) {
                throw new IllegalStateException("Barrier is broken");
            }
        } finally {
            lock.unlock();
        }
    }

    private void breakBarrier() {
        broken = true;
        count = 0;
        generation++;
        condition.signalAll();
    }

    @Override
    public void abort() {
        lock.lock();
        try {
            if (!broken) {
                breakBarrier();
            }
        } finally {
            lock.unlock();
        }
    }
}
