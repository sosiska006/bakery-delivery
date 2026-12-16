package ru.bakery.dto;

/** Капча для входа: id нужно вернуть вместе с ответом на вопрос. */
public record CaptchaResponse(String id, String question) {}
