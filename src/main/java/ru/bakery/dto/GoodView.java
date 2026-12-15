package ru.bakery.dto;

import java.math.BigDecimal;
import java.util.List;

/** Готовая продукция вместе с рецептом. */
public record GoodView(Long id, String name, String category, BigDecimal price,
                       boolean available, List<Ingredient> recipe) {

    public record Ingredient(Long productId, String productName, String unit, BigDecimal quantity) {}
}
