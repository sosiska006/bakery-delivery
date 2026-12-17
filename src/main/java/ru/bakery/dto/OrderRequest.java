package ru.bakery.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/** Тело запроса POST /api/orders. */
public record OrderRequest(
        @NotBlank @Size(max = 30) String number,
        @NotNull Long customerId,
        @Size(max = 255) String deliveryAddress,
        @NotEmpty @Valid List<Item> items
) {
    public record Item(
            @NotNull Long goodId,
            @NotNull @DecimalMin(value = "0.001") @Digits(integer = 9, fraction = 3) BigDecimal quantity
    ) {}
}
