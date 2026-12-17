package ru.bakery.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.DeficitItem;
import ru.bakery.dto.WriteOffView;
import ru.bakery.model.BakeryOrder;
import ru.bakery.model.Batch;
import ru.bakery.model.OrderItem;
import ru.bakery.model.OrderStatus;
import ru.bakery.model.Product;
import ru.bakery.model.Recipe;
import ru.bakery.model.StockMovement;
import ru.bakery.repository.BatchRepository;
import ru.bakery.repository.OrderRepository;
import ru.bakery.repository.RecipeRepository;
import ru.bakery.repository.StockMovementRepository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Статистика:
 * - списания (WRITE_OFF и AUTO) за период;
 * - дефицитные ингредиенты по открытым заказам (NEW, CONFIRMED).
 */
@Service
public class StatisticsService {

    private final StockMovementRepository movementRepository;
    private final OrderRepository orderRepository;
    private final RecipeRepository recipeRepository;
    private final InventoryService inventory;

    public StatisticsService(StockMovementRepository movementRepository,
                             OrderRepository orderRepository,
                             RecipeRepository recipeRepository,
                             InventoryService inventory) {
        this.movementRepository = movementRepository;
        this.orderRepository = orderRepository;
        this.recipeRepository = recipeRepository;
        this.inventory = inventory;
    }

    /** Списания за период [from, to), отсортированные от свежих к старым. */
    @Transactional(readOnly = true)
    public List<WriteOffView> writeOffs(LocalDateTime from, LocalDateTime to) {
        List<StockMovement> movements = movementRepository.findByKindInAndCreatedAtBetween(
                List.of(StockMovement.WRITE_OFF, StockMovement.AUTO), from, to);
        List<WriteOffView> result = new ArrayList<>();
        for (StockMovement m : movements) {
            Batch batch = m.getBatch();
            result.add(new WriteOffView(
                    m.getId(),
                    m.getKind(),
                    m.getQuantity(),
                    m.getCreatedAt(),
                    batch != null ? batch.getId() : null,
                    batch != null && batch.getProduct() != null ? batch.getProduct().getId() : null,
                    batch != null && batch.getProduct() != null ? batch.getProduct().getName() : null,
                    m.getOrder() != null ? m.getOrder().getNumber() : null
            ));
        }
        return result;
    }

    /** Суммарная потребность по открытым заказам (NEW, CONFIRMED) без N+1 запросов. */
    @Transactional(readOnly = true)
    public Map<Product, BigDecimal> openOrderRequirements() {
        List<BakeryOrder> open = orderRepository.findByStatusIn(
                List.of(OrderStatus.NEW, OrderStatus.CONFIRMED));
        Set<Long> goodIds = open.stream()
                .flatMap(o -> o.getItems().stream())
                .map(i -> i.getGood().getId())
                .collect(Collectors.toSet());
        if (goodIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, List<Recipe>> recipesByGood = recipeRepository.findByGoodIdIn(goodIds).stream()
                .collect(Collectors.groupingBy(r -> r.getGood().getId()));

        Map<Long, BigDecimal> need = new LinkedHashMap<>();
        Map<Long, Product> productsById = new LinkedHashMap<>();
        for (BakeryOrder order : open) {
            for (OrderItem item : order.getItems()) {
                for (Recipe line : recipesByGood.getOrDefault(item.getGood().getId(), List.of())) {
                    Product product = line.getProduct();
                    need.merge(product.getId(),
                            line.getQuantity().multiply(item.getQuantity()), BigDecimal::add);
                    productsById.putIfAbsent(product.getId(), product);
                }
            }
        }
        Map<Product, BigDecimal> result = new LinkedHashMap<>();
        for (Map.Entry<Long, BigDecimal> entry : need.entrySet()) {
            result.put(productsById.get(entry.getKey()), entry.getValue());
        }
        return result;
    }

    /** Дефицитные ингредиенты: нужно больше, чем есть, для открытых заказов. */
    @Transactional(readOnly = true)
    public List<DeficitItem> deficit() {
        Map<Product, BigDecimal> requirements = openOrderRequirements();
        if (requirements.isEmpty()) {
            return List.of();
        }
        Map<Long, BatchRepository.ProductUsableSummary> stockSummary = inventory.usableSummary();
        List<DeficitItem> result = new ArrayList<>();
        for (Map.Entry<Product, BigDecimal> entry : requirements.entrySet()) {
            Product product = entry.getKey();
            BigDecimal required = entry.getValue();
            var row = stockSummary.get(product.getId());
            BigDecimal available = row != null && row.getTotalRemaining() != null
                    ? row.getTotalRemaining()
                    : BigDecimal.ZERO;
            if (available.compareTo(required) < 0) {
                result.add(new DeficitItem(
                        product.getId(),
                        product.getName(),
                        required,
                        available,
                        required.subtract(available)
                ));
            }
        }
        return result;
    }
}
