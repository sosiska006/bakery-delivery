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
import java.util.Locale;
import java.util.UUID;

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

        String suffix = UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);

        // поставка: все продукты с большим количеством
        List<SupplyRequest.Item> items = products.stream()
                .map(p -> new SupplyRequest.Item(p.getId(), new BigDecimal("1000"), null))
                .toList();
        supplyService.receive(new SupplyRequest("SUP-EVENT-" + suffix, items));

        // заказ: первое доступное блюдо, у которого есть рецепт
        Customer customer = customerRepository.findFirstByOrderByIdAsc().orElse(null);
        if (customer == null) return;

        var goodIdsWithRecipe = recipeRepository.findAllFetched().stream()
                .map(r -> r.getGood().getId())
                .collect(java.util.stream.Collectors.toSet());
        Good orderGood = goods.stream()
                .filter(g -> g.isAvailable() && goodIdsWithRecipe.contains(g.getId()))
                .findFirst()
                .orElse(null);
        if (orderGood == null) return;

        OrderRequest orderRequest = new OrderRequest(
                "ORD-EVENT-" + suffix,
                customer.getId(),
                null,
                List.of(new OrderRequest.Item(orderGood.getId(), new BigDecimal("1"))));
        orderService.create(orderRequest);
    }
}
