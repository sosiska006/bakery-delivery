package ru.bakery.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Прогноз: дефицит по продукту и дата, к которой он возникнет (момент, когда стоп-лист начнёт действовать). */
public record ForecastItem(
        Long productId,
        String productName,
        BigDecimal required,
        BigDecimal available,
        BigDecimal deficit,
        LocalDate forecastDate
) {}
