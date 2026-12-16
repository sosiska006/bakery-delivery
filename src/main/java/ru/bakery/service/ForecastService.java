package ru.bakery.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.DeficitItem;
import ru.bakery.dto.ForecastItem;
import ru.bakery.model.Batch;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Прогноз дефицитов: для каждого дефицитного продукта определяется дата,
 * к которой у него исчезнет достаток (момент, когда стоп-лист начнёт действовать).
 */
@Service
public class ForecastService {

    private final StatisticsService statistics;
    private final InventoryService inventory;

    public ForecastService(StatisticsService statistics, InventoryService inventory) {
        this.statistics = statistics;
        this.inventory = inventory;
    }

    @Transactional(readOnly = true)
    public List<ForecastItem> forecast() {
        List<DeficitItem> deficits = statistics.deficit();
        List<ForecastItem> result = new ArrayList<>();
        for (DeficitItem deficit : deficits) {
            List<Batch> usable = inventory.usableBatches(deficit.productId());
            LocalDate forecastDate = null;
            for (Batch b : usable) {
                if (forecastDate == null || b.getExpiresAt().isBefore(forecastDate)) {
                    forecastDate = b.getExpiresAt();
                }
            }
            result.add(new ForecastItem(
                    deficit.productId(),
                    deficit.productName(),
                    deficit.required(),
                    deficit.available(),
                    deficit.deficit(),
                    forecastDate
            ));
        }
        return result;
    }
}
