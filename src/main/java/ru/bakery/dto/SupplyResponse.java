package ru.bakery.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record SupplyResponse(Long id, String number, LocalDateTime createdAt, List<BatchInfo> batches) {

    public record BatchInfo(Long batchId, Long productId, String productName, String unit,
                            BigDecimal quantity, LocalDate expiresAt) {}
}
