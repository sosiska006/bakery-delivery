package ru.bakery.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Позиция стоп-листа.
 * portions — сколько порций ещё можно приготовить из годных остатков.
 * stopped = true, если порций меньше одной.
 */
public record StopListItem(
        Long goodId,
        String goodName,
        String category,
        BigDecimal price,
        int portions,
        boolean stopped,
        List<Shortage> shortages
) {
    public record Shortage(String productName, String unit, BigDecimal needed, BigDecimal available) {}
}
