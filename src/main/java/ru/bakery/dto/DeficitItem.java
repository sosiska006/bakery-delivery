package ru.bakery.dto;

import java.math.BigDecimal;

/** Дефицит: продукт, которого не хватает для открытых заказов. */
public record DeficitItem(
        Long productId,
        String productName,
        BigDecimal required,
        BigDecimal available,
        BigDecimal deficit
) {}
