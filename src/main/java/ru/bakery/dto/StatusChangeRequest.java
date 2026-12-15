package ru.bakery.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import ru.bakery.model.OrderStatus;

public record StatusChangeRequest(
        @NotNull OrderStatus status,
        @Size(max = 255) String comment
) {}
