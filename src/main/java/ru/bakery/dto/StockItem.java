package ru.bakery.dto;

import java.math.BigDecimal;

/** Сводка по продукту: сколько годного, сколько истекает скоро, сколько уже просрочено. */
public record StockItem(Long productId, String productName, String unit,
                        BigDecimal available, BigDecimal expiringSoon, BigDecimal expired) {
}
