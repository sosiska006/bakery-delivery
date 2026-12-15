package ru.bakery.dto;

/** Ответ входа: роль USER (клиент) или ADMIN (менеджер пекарни). */
public record LoginResponse(String token, String role, String name, Long customerId) {}
