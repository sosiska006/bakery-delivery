package ru.bakery.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank String phone,
        @NotBlank String password,
        @NotBlank String captchaId,
        @NotBlank String captchaAnswer
) {}
