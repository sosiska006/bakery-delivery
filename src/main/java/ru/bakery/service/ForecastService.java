package ru.bakery.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.ForecastItem;
import ru.bakery.model.Batch;
import ru.bakery.model.Product;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Прогноз дефицитов по открытым заказам:
 * - если ингредиента не хватает уже сейчас — forecastDate = сегодня;
 * - если сейчас хватает, но в пределах горизонта (expiringDays) истекают партии и остаток
 *   опустится ниже потребности открытых заказов — forecastDate = первый день дефицита.
 */
@Service
public class ForecastService {

    private final StatisticsService statistics;
    private final InventoryService inventory;
    private final int horizonDays;

    public ForecastService(StatisticsService statistics,
                           InventoryService inventory,
                           @Value("${bakery.expiring-days:2}") int expiringDays) {
        this.statistics = statistics;
        this.inventory = inventory;
        this.horizonDays = Math.max(expiringDays, 7);
    }

    @Transactional(readOnly = true)
    public List<ForecastItem> forecast() {
        Map<Product, BigDecimal> requirements = statistics.openOrderRequirements();
        if (requirements.isEmpty()) {
            return List.of();
        }
        List<Long> productIds = requirements.keySet().stream().map(Product::getId).toList();
        Map<Long, List<Batch>> batchesByProduct = inventory.usableBatchesByProducts(productIds).stream()
                .collect(Collectors.groupingBy(b -> b.getProduct().getId()));

        LocalDate today = LocalDate.now();
        LocalDate horizonEnd = today.plusDays(horizonDays);
        List<ForecastItem> result = new ArrayList<>();

        for (Map.Entry<Product, BigDecimal> entry : requirements.entrySet()) {
            Product product = entry.getKey();
            BigDecimal required = entry.getValue();
            List<Batch> usable = batchesByProduct.getOrDefault(product.getId(), List.of());
            BigDecimal available = usable.stream()
                    .map(Batch::getRemaining)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            if (available.compareTo(required) < 0) {
                result.add(new ForecastItem(
                        product.getId(),
                        product.getName(),
                        required,
                        available,
                        required.subtract(available),
                        today
                ));
                continue;
            }

            // Моделируем сгорание партий в пределах горизонта прогноза
            BigDecimal projected = available;
            for (Batch batch : usable) {
                if (batch.getExpiresAt().isAfter(horizonEnd)) {
                    break;
                }
                projected = projected.subtract(batch.getRemaining());
                if (projected.compareTo(required) < 0) {
                    result.add(new ForecastItem(
                            product.getId(),
                            product.getName(),
                            required,
                            available,
                            required.subtract(projected),
                            batch.getExpiresAt().plusDays(1)
                    ));
                    break;
                }
            }
        }
        return result;
    }
}
