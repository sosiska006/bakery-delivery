package ru.bakery.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Горячее предложение: блюдо, в котором есть ингредиент с коротким остатком срока.
 * Чем меньше дней до истечения и чем больше этого продукта в рецепте, тем выше приоритет.
 */
public record HotOffer(
        Long goodId,
        String goodName,
        String category,
        BigDecimal price,
        int priority,
        String reason,
        List<String> expiringIngredients
) {}
