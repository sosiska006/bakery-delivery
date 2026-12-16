package ru.bakery.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Один списанный продукт (WRITE_OFF или AUTO) по партии. */
public record WriteOffView(
        Long id,
        String kind,
        BigDecimal quantity,
        LocalDateTime createdAt,
        Long batchId,
        Long productId,
        String productName,
        String orderNumber
) {}
