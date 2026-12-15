package ru.bakery.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderView(
        Long id,
        String number,
        Long customerId,
        String customerName,
        String status,
        LocalDateTime createdAt,
        String deliveryAddress,
        BigDecimal total,
        List<Item> items,
        List<HistoryEntry> history
) {
    public record Item(Long goodId, String goodName, BigDecimal quantity, BigDecimal price) {}

    public record HistoryEntry(String status, LocalDateTime changedAt, String comment) {}
}
