package ru.bakery.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.OrderRequest;
import ru.bakery.dto.SupplyRequest;
import ru.bakery.model.Good;
import ru.bakery.model.Product;
import ru.bakery.repository.GoodRepository;
import ru.bakery.repository.ProductRepository;

import java.math.BigDecimal;
import java.util.List;

/**
 * Генератор событий: создаёт фиктивную поставку и фиктивный заказ.
 * Используется для демонстрации и наполнения базы данными.
 */
@Service
public class EventGeneratorService {

    private final SupplyService supplyService;
    private final OrderService orderService;
    private final ProductRepository productRepository;
    private final GoodRepository goodRepository;

    public EventGeneratorService(SupplyService supplyService,
                                 OrderService orderService,
                                 ProductRepository productRepository,
                                 GoodRepository goodRepository) {
        this.supplyService = supplyService;
        this.orderService = orderService;
        this.productRepository = productRepository;
        this.goodRepository = goodRepository;
    }

    @Transactional
    public void generate() {
        List<Product> products = productRepository.findAll();
        List<Good> goods = goodRepository.findAll();
        if (products.isEmpty() || goods.isEmpty()) return;

        // поставка: все продукты с большим количеством
        List<SupplyRequest.Item> items = products.stream()
                .map(p -> new SupplyRequest.Item(p.getId(), new BigDecimal("1000"), null))
                .toList();
        supplyService.receive(new SupplyRequest("SUP-EVENT-" + System.currentTimeMillis(), items));

        // заказ: первый блюдо
        OrderRequest orderRequest = new OrderRequest(
                "ORD-EVENT-" + System.currentTimeMillis(),
                1L,
                null,
                List.of(new OrderRequest.Item(goods.get(0).getId(), new BigDecimal("1"))));
        orderService.create(orderRequest);
    }
}
