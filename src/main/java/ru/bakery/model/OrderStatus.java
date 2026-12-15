package ru.bakery.model;

import java.util.EnumSet;
import java.util.Set;

/**
 * Статусы заказа и допустимые переходы.
 * NEW → CONFIRMED → COOKING → DELIVERING → DONE.
 * Отмена возможна до передачи курьеру, из DONE и CANCELLED выйти нельзя.
 */
public enum OrderStatus {
    NEW,
    CONFIRMED,
    COOKING,
    DELIVERING,
    DONE,
    CANCELLED;

    public Set<OrderStatus> allowedNext() {
        return switch (this) {
            case NEW -> EnumSet.of(CONFIRMED, CANCELLED);
            case CONFIRMED -> EnumSet.of(COOKING, CANCELLED);
            case COOKING -> EnumSet.of(DELIVERING, CANCELLED);
            case DELIVERING -> EnumSet.of(DONE);
            case DONE, CANCELLED -> EnumSet.noneOf(OrderStatus.class);
        };
    }

    public boolean canMoveTo(OrderStatus next) {
        return allowedNext().contains(next);
    }

    /** Продукты списываются при переходе в COOKING и возвращаются при отмене после этого. */
    public boolean stockAlreadyWrittenOff() {
        return this == COOKING || this == DELIVERING || this == DONE;
    }
}
