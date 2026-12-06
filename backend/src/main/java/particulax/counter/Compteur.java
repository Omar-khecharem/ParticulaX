package particulax.counter;

import java.util.concurrent.locks.ReentrantLock;

public final class Compteur implements Counter {

    private final ReentrantLock lock = new ReentrantLock();
    private int valeur;

    @Override
    public void incrementer() {
        ajouter(1);
    }

    @Override
    public void ajouter(int quantite) {
        lock.lock();
        try {
            valeur += quantite;
        } finally {
            lock.unlock();
        }
    }

    @Override
    public int valeur() {
        lock.lock();
        try {
            return valeur;
        } finally {
            lock.unlock();
        }
    }

    @Override
    public void reinitialiser() {
        lock.lock();
        try {
            valeur = 0;
        } finally {
            lock.unlock();
        }
    }
}
