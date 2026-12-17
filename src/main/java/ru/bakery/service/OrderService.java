package ru.bakery.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ru.bakery.dto.OrderRequest;
import ru.bakery.dto.OrderView;
import ru.bakery.model.BakeryOrder;
import ru.bakery.model.Customer;
import ru.bakery.model.Good;
import ru.bakery.model.OrderItem;
import ru.bakery.model.OrderStatus;
import ru.bakery.model.OrderStatusHistory;
import ru.bakery.model.Recipe;
import ru.bakery.repository.GoodRepository;
import ru.bakery.repository.OrderRepository;
import ru.bakery.repository.OrderStatusHistoryRepository;
import ru.bakery.repository.RecipeRepository;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private final OrderRepository orders;
    private final OrderStatusHistoryRepository history;
    private final GoodRepository goods;
    private final RecipeRepository recipes;
    private final CustomerService customers;
    private final InventoryService inventory;
    private final ApplicationEventPublisher events;

    public OrderService(OrderRepository orders, OrderStatusHistoryRepository history,
                        GoodRepository goods, RecipeRepository recipes,
                        CustomerService customers, InventoryService inventory,
                        ApplicationEventPublisher events) {
        this.orders = orders;
        this.history = history;
        this.goods = goods;
        this.recipes = recipes;
        this.customers = customers;
        this.inventory = inventory;
        this.events = events;
    }

    /**
     * Оформить заказ.
     * Ингредиенты проверяются сразу, но списываются только при переходе в COOKING:
     * до этого заказ ещё можно отменить без движения склада.
     */
    @Transactional
    public OrderView create(OrderRequest request) {
        String number = request.number().trim();
        if (orders.existsByNumber(number)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Заказ с номером " + number + " уже существует");
        }
        Customer customer = customers.require(request.customerId());
        String address = request.deliveryAddress() == null || request.deliveryAddress().isBlank()
                ? customer.getAddress()
                : request.deliveryAddress().trim();

        BakeryOrder order = new BakeryOrder(number, customer, address);
        Set<Long> seenGoods = new HashSet<>();
        List<Long> goodIds = new ArrayList<>();

        for (OrderRequest.Item item : request.items()) {
            if (!seenGoods.add(item.goodId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Продукция с id " + item.goodId() + " указана в заказе дважды");
            }
            goodIds.add(item.goodId());
        }

        Map<Long, Good> goodMap = goods.findAllById(goodIds).stream()
                .collect(Collectors.toMap(Good::getId, g -> g));
        Map<Long, List<Recipe>> recipeByGood = recipes.findByGoodIdIn(goodIds).stream()
                .collect(Collectors.groupingBy(r -> r.getGood().getId()));

        for (OrderRequest.Item item : request.items()) {
            Good good = goodMap.get(item.goodId());
            if (good == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Продукция с id " + item.goodId() + " не найдена");
            }
            if (!good.isAvailable()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "«" + good.getName() + "» сейчас недоступно для заказа");
            }
            if (recipeByGood.getOrDefault(good.getId(), List.of()).isEmpty()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "У «" + good.getName() + "» нет рецепта, заказ оформить нельзя");
            }
            order.addItem(new OrderItem(good, item.quantity(), good.getPrice()));
        }

        // Суммарная потребность по всем позициям: два блюда могут делить один ингредиент.
        ensureStock(order, recipeByGood);

        BakeryOrder saved = orders.save(order);
        history.save(new OrderStatusHistory(saved, OrderStatus.NEW, "Заказ оформлен"));
        return toView(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderView> search(String query, OrderStatus status) {
        String q = query == null || query.isBlank() ? null : query.trim();
        return orders.search(q, status).stream().map(o -> toView(o, List.of())).toList();
    }

    @Transactional(readOnly = true)
    public OrderView get(Long id) {
        return toView(require(id));
    }

    /**
     * Сменить статус. Недопустимый переход отклоняется.
     * Заказ блокируется на время перехода (FOR UPDATE), чтобы исключить двойное списание.
     * При входе в COOKING продукты списываются по FEFO.
     * При отмене после списания продукты возвращаются в те же годные партии.
     */
    @Transactional
    public OrderView changeStatus(Long id, OrderStatus next, String comment) {
        orders.findByIdForUpdate(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Заказ с id " + id + " не найден"));
        BakeryOrder order = require(id);
        OrderStatus current = order.getStatus();
        if (!current.canMoveTo(next)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Переход " + current + " → " + next + " запрещён");
        }

        boolean stockChanged = false;
        if (next == OrderStatus.COOKING) {
            writeOff(order);
            stockChanged = true;
        }
        if (next == OrderStatus.CANCELLED && current.stockAlreadyWrittenOff()) {
            inventory.restore(order);
            stockChanged = true;
        }

        order.setStatus(next);
        String text = comment == null || comment.isBlank() ? "Статус изменён на " + next : comment.trim();
        history.save(new OrderStatusHistory(order, next, text));
        log.info("Заказ {}: статус {} → {}", order.getNumber(), current, next);
        if (stockChanged) {
            events.publishEvent(new StockChangedEvent());
        }
        return toView(order);
    }

    private void writeOff(BakeryOrder order) {
        List<Long> goodIds = order.getItems().stream()
                .map(i -> i.getGood().getId())
                .toList();
        Map<Long, List<Recipe>> recipeByGood = recipes.findByGoodIdIn(goodIds).stream()
                .collect(Collectors.groupingBy(r -> r.getGood().getId()));
        Map<Long, BigDecimal> need = ensureStock(order, recipeByGood);
        inventory.writeOffTotals(order, need);
    }

    /** Хватает ли годных остатков на весь заказ сразу, а не на каждую позицию по отдельности. */
    private Map<Long, BigDecimal> ensureStock(BakeryOrder order, Map<Long, List<Recipe>> recipeByGood) {
        Map<Long, BigDecimal> need = new LinkedHashMap<>();
        Map<Long, Recipe> sample = new LinkedHashMap<>();
        for (OrderItem item : order.getItems()) {
            for (Recipe line : recipeByGood.getOrDefault(item.getGood().getId(), List.of())) {
                need.merge(line.getProduct().getId(),
                        line.getQuantity().multiply(item.getQuantity()), BigDecimal::add);
                sample.putIfAbsent(line.getProduct().getId(), line);
            }
        }
        var summary = inventory.usableSummary();
        List<String> gaps = new ArrayList<>();
        for (Map.Entry<Long, BigDecimal> entry : need.entrySet()) {
            var row = summary.get(entry.getKey());
            BigDecimal have = row != null && row.getTotalRemaining() != null
                    ? row.getTotalRemaining()
                    : BigDecimal.ZERO;
            if (have.compareTo(entry.getValue()) < 0) {
                Recipe line = sample.get(entry.getKey());
                BigDecimal gap = entry.getValue().subtract(have);
                gaps.add(line.getProduct().getName() + " не хватает "
                        + gap.stripTrailingZeros().toPlainString() + " " + line.getProduct().getUnit());
            }
        }
        if (!gaps.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Не хватает ингредиентов: " + String.join("; ", gaps));
        }
        return need;
    }

    private BakeryOrder require(Long id) {
        return orders.findDetailedById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Заказ с id " + id + " не найден"));
    }

    private OrderView toView(BakeryOrder order) {
        return toView(order, history.findByOrderIdOrderByChangedAtAsc(order.getId()));
    }

    private OrderView toView(BakeryOrder order, List<OrderStatusHistory> entries) {
        return new OrderView(
                order.getId(),
                order.getNumber(),
                order.getCustomer().getId(),
                order.getCustomer().getFullName(),
                order.getStatus().name(),
                order.getCreatedAt(),
                order.getDeliveryAddress(),
                order.getTotal(),
                order.getItems().stream()
                        .map(i -> new OrderView.Item(i.getGood().getId(), i.getGood().getName(),
                                i.getQuantity(), i.getPrice()))
                        .toList(),
                entries.stream()
                        .map(h -> new OrderView.HistoryEntry(h.getStatus().name(), h.getChangedAt(), h.getComment()))
                        .toList()
        );
    }
}
