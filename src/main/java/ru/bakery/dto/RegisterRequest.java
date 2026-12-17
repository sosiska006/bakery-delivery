package ru.bakery.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Регистрация клиента. Пароль принимается открытым и сразу хешируется. */
public record RegisterRequest(
        @NotBlank @Size(max = 120) String fullName,
        @NotBlank @Size(max = 20) String phone,
        @Email @Size(max = 120) String email,
        @Size(max = 255) String address,
        @NotBlank @Size(min = 6, max = 72) String password,
        @NotBlank String captchaId,
        @NotBlank String captchaAnswer
) {}
