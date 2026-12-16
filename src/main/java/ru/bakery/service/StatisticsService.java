package ru.bakery.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.WriteOffView;
import ru.bakery.model.Batch;
import ru.bakery.model.BakeryOrder;
import ru.bakery.dto.DeficitItem;
import ru.bakery.model.OrderItem;
import ru.bakery.model.OrderStatus;
import ru.bakery.model.Product;
import ru.bakery.model.Recipe;
import ru.bakery.model.StockMovement;
import ru.bakery.repository.OrderRepository;
import ru.bakery.repository.ProductRepository;
import ru.bakery.repository.RecipeRepository;
import ru.bakery.repository.StockMovementRepository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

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
    private final ProductRepository productRepository;
    private final InventoryService inventory;

    public StatisticsService(StockMovementRepository movementRepository,
                             OrderRepository orderRepository,
                             RecipeRepository recipeRepository,
                             ProductRepository productRepository,
                             InventoryService inventory) {
        this.movementRepository = movementRepository;
        this.orderRepository = orderRepository;
        this.recipeRepository = recipeRepository;
        this.productRepository = productRepository;
        this.inventory = inventory;
    }

    /** Списания за период [from, to). Если даты не заданы, берётся весь диапазон. */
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

    /** Дефицитные ингредиенты: нужно больше, чем есть, для открытых заказов. */
    @Transactional(readOnly = true)
    public List<DeficitItem> deficit() {
        List<BakeryOrder> open = orderRepository.findByStatusIn(
                List.of(OrderStatus.NEW, OrderStatus.CONFIRMED));
        Map<Long, BigDecimal> need = new LinkedHashMap<>();
        for (BakeryOrder order : open) {
            for (OrderItem item : order.getItems()) {
                for (Recipe line : recipeRepository.findByGoodId(item.getGood().getId())) {
                    need.merge(line.getProduct().getId(),
                            line.getQuantity().multiply(item.getQuantity()), BigDecimal::add);
                }
            }
        }
        List<DeficitItem> result = new ArrayList<>();
        for (Map.Entry<Long, BigDecimal> entry : need.entrySet()) {
            BigDecimal required = entry.getValue();
            BigDecimal available = inventory.usableQuantity(entry.getKey());
            if (available.compareTo(required) < 0) {
                Product product = productRepository.findById(entry.getKey()).orElse(null);
                result.add(new DeficitItem(
                        entry.getKey(),
                        product != null ? product.getName() : "?",
                        required,
                        available,
                        required.subtract(available)
                ));
            }
        }
        return result;
    }
}
