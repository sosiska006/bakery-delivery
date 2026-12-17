package ru.bakery.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.HotOffer;
import ru.bakery.model.Good;
import ru.bakery.model.Recipe;
import ru.bakery.repository.BatchRepository;
import ru.bakery.repository.GoodRepository;
import ru.bakery.repository.RecipeRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Горячие предложения.
 * Приоритет тем выше, чем меньше дней осталось у ингредиента рецепта.
 * Блюдо попадает в список, только если оно доступно, его ещё можно приготовить (не в стоп-листе)
 * и хотя бы один ингредиент истекает в пределах порога.
 */
@Service
public class HotOfferService {

    private final GoodRepository goods;
    private final RecipeRepository recipes;
    private final InventoryService inventory;
    private final int expiringDays;

    public HotOfferService(GoodRepository goods, RecipeRepository recipes, InventoryService inventory,
                           @Value("${bakery.expiring-days:2}") int expiringDays) {
        this.goods = goods;
        this.recipes = recipes;
        this.inventory = inventory;
        this.expiringDays = expiringDays;
    }

    @Transactional(readOnly = true)
    public List<HotOffer> list() {
        LocalDate today = LocalDate.now();
        Map<Long, List<Recipe>> recipesByGood = recipes.findAllFetched().stream()
                .collect(Collectors.groupingBy(r -> r.getGood().getId()));
        Map<Long, BatchRepository.ProductUsableSummary> stockSummary = inventory.usableSummary();
        List<HotOffer> offers = new ArrayList<>();

        for (Good good : goods.findAll()) {
            if (!good.isAvailable()) continue;
            List<Recipe> recipe = recipesByGood.getOrDefault(good.getId(), List.of());
            if (recipe.isEmpty() || !inventory.shortages(recipe, BigDecimal.ONE, stockSummary).isEmpty()) {
                continue;
            }
            int priority = 0;
            List<String> reasons = new ArrayList<>();
            long closest = Long.MAX_VALUE;
            String closestName = null;

            for (Recipe line : recipe) {
                var row = stockSummary.get(line.getProduct().getId());
                LocalDate expiry = row != null ? row.getNearestExpiry() : null;
                if (expiry == null) continue;
                long days = ChronoUnit.DAYS.between(today, expiry);
                if (days < 0 || days > expiringDays) continue;
                // чем меньше дней до истечения и больше расход ингредиента на порцию, тем выше вклад
                int qtyBonus = Math.min(9, line.getQuantity().multiply(BigDecimal.TEN).intValue());
                int weight = (int) ((expiringDays - days + 1) * 10) + qtyBonus;
                priority += weight;
                reasons.add(line.getProduct().getName());
                if (days < closest) {
                    closest = days;
                    closestName = line.getProduct().getName();
                }
            }
            if (priority == 0 || closestName == null) continue;

            String reason = closest == 0
                    ? "Ингредиент «" + closestName + "» истекает сегодня"
                    : "Ингредиент «" + closestName + "» истекает через " + closest + " дн.";
            offers.add(new HotOffer(good.getId(), good.getName(), good.getCategory(), good.getPrice(),
                    priority, reason, reasons));
        }

        offers.sort(Comparator.comparingInt(HotOffer::priority).reversed()
                .thenComparing(HotOffer::goodName));
        return offers;
    }
}
