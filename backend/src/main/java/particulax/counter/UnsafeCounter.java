package particulax.counter;

public final class UnsafeCounter implements Counter {

    private int valeur;

    @Override
    public void incrementer() {
        valeur++;
    }

    @Override
    public void ajouter(int quantite) {
        valeur += quantite;
    }

    @Override
    public int valeur() {
        return valeur;
    }

    @Override
    public void reinitialiser() {
        valeur = 0;
    }
}
