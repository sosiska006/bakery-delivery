package ru.bakery.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.StopListItem;
import ru.bakery.model.Good;
import ru.bakery.model.Recipe;
import ru.bakery.repository.BatchRepository;
import ru.bakery.repository.GoodRepository;
import ru.bakery.repository.RecipeRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Стоп-лист: блюда, которые нельзя приготовить из текущих годных остатков. */
@Service
public class StopListService {

    private final GoodRepository goods;
    private final RecipeRepository recipes;
    private final InventoryService inventory;

    public StopListService(GoodRepository goods, RecipeRepository recipes, InventoryService inventory) {
        this.goods = goods;
        this.recipes = recipes;
        this.inventory = inventory;
    }

    @Transactional(readOnly = true)
    public List<StopListItem> list() {
        Map<Long, List<Recipe>> recipesByGood = recipes.findAllFetched().stream()
                .collect(Collectors.groupingBy(r -> r.getGood().getId()));
        Map<Long, BatchRepository.ProductUsableSummary> stockSummary = inventory.usableSummary();

        List<StopListItem> result = new ArrayList<>();
        for (Good good : goods.findAll()) {
            List<Recipe> recipe = recipesByGood.getOrDefault(good.getId(), List.of());
            result.add(evaluate(good, recipe, stockSummary));
        }
        result.sort(Comparator.comparing(StopListItem::stopped).reversed()
                .thenComparingInt(StopListItem::portions)
                .thenComparing(StopListItem::goodName));
        return result;
    }

    private StopListItem evaluate(Good good, List<Recipe> recipe,
                                  Map<Long, BatchRepository.ProductUsableSummary> stockSummary) {
        if (!good.isAvailable() || recipe.isEmpty()) {
            return new StopListItem(good.getId(), good.getName(), good.getCategory(), good.getPrice(),
                    0, true, List.of());
        }
        int portions = Integer.MAX_VALUE;
        List<StopListItem.Shortage> shortages = new ArrayList<>();
        for (Recipe line : recipe) {
            var row = stockSummary.get(line.getProduct().getId());
            BigDecimal have = row != null && row.getTotalRemaining() != null
                    ? row.getTotalRemaining()
                    : BigDecimal.ZERO;
            int can = have.divide(line.getQuantity(), 0, RoundingMode.DOWN).intValue();
            portions = Math.min(portions, can);
            if (have.compareTo(line.getQuantity()) < 0) {
                shortages.add(new StopListItem.Shortage(
                        line.getProduct().getName(),
                        line.getProduct().getUnit(),
                        line.getQuantity(),
                        have));
            }
        }
        if (portions == Integer.MAX_VALUE) portions = 0;
        return new StopListItem(good.getId(), good.getName(), good.getCategory(), good.getPrice(),
                portions, portions < 1, shortages);
    }
}
