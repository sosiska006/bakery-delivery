package ru.bakery.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.OrderRequest;
import ru.bakery.dto.SupplyRequest;
import ru.bakery.model.Customer;
import ru.bakery.model.Good;
import ru.bakery.model.Product;
import ru.bakery.repository.CustomerRepository;
import ru.bakery.repository.GoodRepository;
import ru.bakery.repository.ProductRepository;
import ru.bakery.repository.RecipeRepository;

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
    private final CustomerRepository customerRepository;
    private final RecipeRepository recipeRepository;

    public EventGeneratorService(SupplyService supplyService,
                                 OrderService orderService,
                                 ProductRepository productRepository,
                                 GoodRepository goodRepository,
                                 CustomerRepository customerRepository,
                                 RecipeRepository recipeRepository) {
        this.supplyService = supplyService;
        this.orderService = orderService;
        this.productRepository = productRepository;
        this.goodRepository = goodRepository;
        this.customerRepository = customerRepository;
        this.recipeRepository = recipeRepository;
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

        // заказ: первый блюдо, у которого есть рецепт
        List<Customer> customers = customerRepository.findAll();
        if (customers.isEmpty()) return;
        Customer customer = customers.get(0);
        Good orderGood = null;
        for (Good g : goods) {
            if (!recipeRepository.findByGoodId(g.getId()).isEmpty()) {
                orderGood = g;
                break;
            }
        }
        if (orderGood == null) return;
        OrderRequest orderRequest = new OrderRequest(
                "ORD-EVENT-" + System.currentTimeMillis(),
                customer.getId(),
                null,
                List.of(new OrderRequest.Item(orderGood.getId(), new BigDecimal("1"))));
        orderService.create(orderRequest);
    }
}
