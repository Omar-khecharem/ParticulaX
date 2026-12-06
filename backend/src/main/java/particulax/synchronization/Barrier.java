package particulax.synchronization;

public interface Barrier {

    void await() throws InterruptedException;

    default void abort() {
    }
}
