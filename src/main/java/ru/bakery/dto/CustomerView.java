package ru.bakery.dto;

/** Клиент без хеша пароля. */
public record CustomerView(Long id, String fullName, String phone, String email, String address) {}
