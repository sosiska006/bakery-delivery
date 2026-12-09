package ru.bakery.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Остатки по одной партии с оставшимся сроком хранения. */
public record BatchView(Long batchId, String supplyNumber, Long productId, String productName, String unit,
                        BigDecimal remaining, LocalDate expiresAt, long daysLeft, String status) {
}
