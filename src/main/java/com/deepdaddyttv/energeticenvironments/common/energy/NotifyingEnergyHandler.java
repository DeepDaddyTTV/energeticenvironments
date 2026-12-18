package com.deepdaddyttv.energeticenvironments.common.energy;

import net.neoforged.neoforge.transfer.energy.SimpleEnergyHandler;
import net.neoforged.neoforge.transfer.transaction.Transaction;

public final class NotifyingEnergyHandler extends SimpleEnergyHandler {
    private final Runnable onChanged;

    public NotifyingEnergyHandler(final int capacity, final int maxInsert, final int maxExtract, final Runnable onChanged) {
        super(capacity, maxInsert, maxExtract);
        this.onChanged = onChanged;
    }

    public void configure(final int capacity, final int maxInsert, final int maxExtract) {
        final int previous = this.energy;
        this.capacity = Math.max(0, capacity);
        this.maxInsert = Math.max(0, maxInsert);
        this.maxExtract = Math.max(0, maxExtract);
        this.energy = Math.min(this.energy, this.capacity);
        if (previous != this.energy) {
            onEnergyChanged(previous);
        }
    }

    public int insertImmediate(final int amount) {
        try (Transaction tx = Transaction.openRoot()) {
            final int inserted = insert(Math.max(0, amount), tx);
            tx.commit();
            return inserted;
        }
    }

    public int extractImmediate(final int amount) {
        try (Transaction tx = Transaction.openRoot()) {
            final int extracted = extract(Math.max(0, amount), tx);
            tx.commit();
            return extracted;
        }
    }

    public void loadStoredEnergy(final int amount) {
        set(Math.min(Math.max(0, amount), this.capacity));
    }

    public int getStoredEnergy() {
        return this.energy;
    }

    public int getCapacity() {
        return this.capacity;
    }

    public boolean canInsert() {
        return this.maxInsert > 0;
    }

    public boolean canExtract() {
        return this.maxExtract > 0;
    }

    @Override
    protected void onEnergyChanged(final int previousAmount) {
        this.onChanged.run();
    }
}
