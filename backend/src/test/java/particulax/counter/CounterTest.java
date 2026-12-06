package particulax.counter;

import particulax.TestSupport;

import static particulax.TestSupport.check;
import static particulax.TestSupport.runThreads;

public final class CounterTest {

    private CounterTest() {
    }

    public static void main(String[] args) throws InterruptedException {
        TestSupport.reset();
        System.out.println("ParticulaX counter tests");

        testSecureCounterExact();
        testSecureCounterAddAndReset();
        testUnsafeCounterPossibleLostUpdates();

        System.out.printf("OK - %d counter assertions passed%n", TestSupport.checkCount());
    }

    private static void testSecureCounterExact() throws InterruptedException {
        Compteur compteur = new Compteur();
        int threads = 4;
        int incrementsPerThread = 250_000;
        runThreads(threads, () -> {
            for (int increment = 0; increment < incrementsPerThread; increment++) {
                compteur.incrementer();
            }
        });
        int expected = threads * incrementsPerThread;
        check(compteur.valeur() == expected, "safe counter must be exact");
        System.out.printf("  safe increments: expected=%d observed=%d%n", expected, compteur.valeur());
    }

    private static void testSecureCounterAddAndReset() throws InterruptedException {
        Compteur compteur = new Compteur();
        int threads = 8;
        int amount = 1_000;
        runThreads(threads, () -> compteur.ajouter(amount));
        int expected = threads * amount;
        int afterAdd = compteur.valeur();
        check(afterAdd == expected, "safe counter must add quantities exactly");
        compteur.reinitialiser();
        int afterReset = compteur.valeur();
        check(afterReset == 0, "safe counter must reset");
        compteur.ajouter(7);
        check(compteur.valeur() == 7, "safe counter must expose the current value");
        System.out.printf(
                "  safe add/reset: expected=%d afterAdd=%d afterReset=%d%n",
                expected,
                afterAdd,
                afterReset
        );
    }

    private static void testUnsafeCounterPossibleLostUpdates() throws InterruptedException {
        int threads = 4;
        int incrementsPerThread = 1_000_000;
        int rounds = 3;
        int expected = threads * incrementsPerThread;

        for (int round = 1; round <= rounds; round++) {
            UnsafeCounter counter = new UnsafeCounter();
            runThreads(threads, () -> {
                for (int increment = 0; increment < incrementsPerThread; increment++) {
                    counter.incrementer();
                }
            });
            int observed = counter.valeur();
            check(observed >= 0, "unsafe counter must not become negative");
            check(observed <= expected, "unsafe counter cannot exceed the number of increments");
            String status = observed == expected
                    ? "no lost update observed"
                    : "lost updates observed";
            System.out.printf(
                    "  unsafe round %d: expected=%d observed=%d delta=%d (%s)%n",
                    round,
                    expected,
                    observed,
                    expected - observed,
                    status
            );
        }
    }
}
