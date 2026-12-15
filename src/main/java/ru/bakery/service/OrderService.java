package ru.bakery.service;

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

@Service
public class OrderService {

    private final OrderRepository orders;
    private final OrderStatusHistoryRepository history;
    private final GoodRepository goods;
    private final RecipeRepository recipes;
    private final CustomerService customers;
    private final InventoryService inventory;

    public OrderService(OrderRepository orders, OrderStatusHistoryRepository history,
                        GoodRepository goods, RecipeRepository recipes,
                        CustomerService customers, InventoryService inventory) {
        this.orders = orders;
        this.history = history;
        this.goods = goods;
        this.recipes = recipes;
        this.customers = customers;
        this.inventory = inventory;
    }

    /**
     * Оформить заказ.
     * Ингредиенты проверяются сразу, но списываются только при переходе в COOKING:
     * до этого заказ ещё можно отменить без движения склада.
     */
    @Transactional
    public OrderView create(OrderRequest request) {
        if (orders.existsByNumber(request.number())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Заказ с номером " + request.number() + " уже существует");
        }
        Customer customer = customers.require(request.customerId());
        String address = request.deliveryAddress() == null || request.deliveryAddress().isBlank()
                ? customer.getAddress()
                : request.deliveryAddress();

        BakeryOrder order = new BakeryOrder(request.number(), customer, address);
        Set<Long> seenGoods = new HashSet<>();

        for (OrderRequest.Item item : request.items()) {
            if (!seenGoods.add(item.goodId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Продукция с id " + item.goodId() + " указана в заказе дважды");
            }
            Good good = goods.findById(item.goodId()).orElseThrow(() ->
                    new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Продукция с id " + item.goodId() + " не найдена"));
            if (recipes.findByGoodId(good.getId()).isEmpty()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "У «" + good.getName() + "» нет рецепта, заказ оформить нельзя");
            }
            order.addItem(new OrderItem(good, item.quantity(), good.getPrice()));
        }
        // Суммарная потребность по всем позициям: два блюда могут делить один ингредиент.
        ensureStock(order);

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
     * При входе в COOKING продукты списываются по FEFO.
     * При отмене после списания продукты возвращаются в те же партии.
     */
    @Transactional
    public OrderView changeStatus(Long id, OrderStatus next, String comment) {
        BakeryOrder order = require(id);
        OrderStatus current = order.getStatus();
        if (!current.canMoveTo(next)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Переход " + current + " → " + next + " запрещён");
        }

        if (next == OrderStatus.COOKING) {
            writeOff(order);
        }
        if (next == OrderStatus.CANCELLED && current.stockAlreadyWrittenOff()) {
            inventory.restore(order);
        }

        order.setStatus(next);
        String text = comment == null || comment.isBlank() ? "Статус изменён на " + next : comment;
        history.save(new OrderStatusHistory(order, next, text));
        return toView(order);
    }

    private void writeOff(BakeryOrder order) {
        ensureStock(order);
        for (OrderItem item : order.getItems()) {
            inventory.writeOff(order, recipes.findByGoodId(item.getGood().getId()), item.getQuantity());
        }
    }

    /** Хватает ли годных остатков на весь заказ сразу, а не на каждую позицию по отдельности. */
    private void ensureStock(BakeryOrder order) {
        Map<Long, BigDecimal> need = new LinkedHashMap<>();
        Map<Long, Recipe> sample = new LinkedHashMap<>();
        for (OrderItem item : order.getItems()) {
            for (Recipe line : recipes.findByGoodId(item.getGood().getId())) {
                need.merge(line.getProduct().getId(),
                        line.getQuantity().multiply(item.getQuantity()), BigDecimal::add);
                sample.putIfAbsent(line.getProduct().getId(), line);
            }
        }
        List<String> gaps = new ArrayList<>();
        for (Map.Entry<Long, BigDecimal> entry : need.entrySet()) {
            BigDecimal have = inventory.usableQuantity(entry.getKey());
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
