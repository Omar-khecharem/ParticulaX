package particulax.synchronization;

import particulax.TestSupport;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.IntFunction;

import static particulax.TestSupport.check;

public final class SynchronizationTest {

    private static final int ROUNDS = 50;

    private SynchronizationTest() {
    }

    public static void main(String[] args) throws InterruptedException {
        TestSupport.reset();
        System.out.println("ParticulaX synchronization tests");

        for (int parties : new int[]{2, 3, 4, 8}) {
            testBarrier("monitor", MonitorBarrier::new, parties, ROUNDS);
            testBarrier("lock", LockBarrier::new, parties, ROUNDS);
        }

        testAbort("monitor", new MonitorBarrier(2));
        testAbort("lock", new LockBarrier(2));
        testInterruption("monitor", MonitorBarrier::new);
        testInterruption("lock", LockBarrier::new);

        System.out.printf("OK - %d synchronization assertions passed%n", TestSupport.checkCount());
    }

    private static void testBarrier(
            String name,
            IntFunction<Barrier> factory,
            int parties,
            int rounds
    ) throws InterruptedException {
        Barrier barrier = factory.apply(parties);
        AtomicInteger phaseOne = new AtomicInteger();
        AtomicInteger phaseTwo = new AtomicInteger();
        AtomicReference<Throwable> failure = new AtomicReference<>();
        Thread[] threads = new Thread[parties];

        for (int index = 0; index < parties; index++) {
            threads[index] = new Thread(() -> {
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
            }, "barrier-test-" + name + "-" + parties + "-" + index);
            threads[index].setDaemon(true);
            threads[index].start();
        }

        joinWithTimeout(threads, 10_000, name + " barrier with " + parties + " parties");
        Throwable error = failure.get();
        if (error != null) {
            throw new AssertionError(name + " barrier failed", error);
        }
        check(phaseOne.get() == parties * rounds, name + " barrier must release phase one each generation");
        check(phaseTwo.get() == parties * rounds, name + " barrier must release phase two each generation");
        System.out.printf(
                "  %s barrier: parties=%d generations=%d%n",
                name,
                parties,
                rounds
        );
    }

    private static void testAbort(String name, Barrier barrier) throws InterruptedException {
        AtomicReference<Throwable> failure = new AtomicReference<>();
        Thread waiter = new Thread(() -> {
            try {
                barrier.await();
            } catch (Throwable throwable) {
                failure.set(throwable);
            }
        }, "barrier-abort-" + name);
        waiter.setDaemon(true);
        waiter.start();
        barrier.abort();
        waiter.join(5_000);
        check(!waiter.isAlive(), name + " barrier abort must not deadlock");
        check(failure.get() != null, name + " barrier must reject await after abort");
    }

    private static void testInterruption(
            String name,
            IntFunction<Barrier> factory
    ) throws InterruptedException {
        int parties = 3;
        Barrier barrier = factory.apply(parties + 1);
        CountDownLatch ready = new CountDownLatch(parties);
        AtomicInteger failures = new AtomicInteger();
        AtomicReference<Throwable> firstFailure = new AtomicReference<>();
        Thread[] threads = new Thread[parties];

        for (int index = 0; index < parties; index++) {
            threads[index] = new Thread(() -> {
                ready.countDown();
                try {
                    barrier.await();
                } catch (Throwable throwable) {
                    failures.incrementAndGet();
                    firstFailure.compareAndSet(null, throwable);
                }
            }, "barrier-interruption-" + name + "-" + index);
            threads[index].setDaemon(true);
            threads[index].start();
        }

        check(ready.await(5, TimeUnit.SECONDS), name + " workers must reach the barrier");
        threads[0].interrupt();
        joinWithTimeout(threads, 5_000, name + " barrier interruption");
        check(failures.get() >= 1, name + " interruption must break the barrier");
        check(firstFailure.get() != null, name + " interruption must be reported");
        System.out.printf(
                "  %s barrier: interruption observed by %d/%d workers%n",
                name,
                failures.get(),
                parties
        );
    }

    private static void joinWithTimeout(
            Thread[] threads,
            long timeoutMillis,
            String context
    ) throws InterruptedException {
        for (Thread thread : threads) {
            thread.join(timeoutMillis);
            check(!thread.isAlive(), context + " must not deadlock");
        }
    }
}
