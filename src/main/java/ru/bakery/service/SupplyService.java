package ru.bakery.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ru.bakery.dto.SupplyRequest;
import ru.bakery.dto.SupplyResponse;
import ru.bakery.model.Batch;
import ru.bakery.model.Product;
import ru.bakery.model.Supply;
import ru.bakery.repository.ProductRepository;
import ru.bakery.repository.SupplyRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class SupplyService {

    private static final Logger log = LoggerFactory.getLogger(SupplyService.class);

    private final SupplyRepository supplies;
    private final ProductRepository products;
    private final ApplicationEventPublisher events;

    public SupplyService(SupplyRepository supplies, ProductRepository products, ApplicationEventPublisher events) {
        this.supplies = supplies;
        this.products = products;
        this.events = events;
    }

    /** Принять поставку: для каждой позиции создаётся партия, срок годности = сегодня + срок хранения. */
    @Transactional
    public SupplyResponse receive(SupplyRequest request) {
        String number = request.number().trim();
        if (supplies.existsByNumber(number)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Поставка с номером " + number + " уже зарегистрирована");
        }

        List<Long> productIds = request.items().stream().map(SupplyRequest.Item::productId).distinct().toList();
        Map<Long, Product> productMap = products.findAllById(productIds).stream()
                .collect(Collectors.toMap(Product::getId, p -> p));

        Supply supply = new Supply(number);
        LocalDate today = LocalDate.now();

        for (SupplyRequest.Item item : request.items()) {
            Product product = productMap.get(item.productId());
            if (product == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Продукт с id " + item.productId() + " не найден");
            }
            int days = item.shelfLifeDays() != null ? item.shelfLifeDays() : product.getShelfLifeDays();
            supply.addBatch(new Batch(product, item.quantity(), today.plusDays(days)));
        }

        Supply saved = supplies.save(supply);
        log.info("Принята поставка {}, партий: {}", saved.getNumber(), saved.getBatches().size());
        events.publishEvent(new StockChangedEvent());
        return new SupplyResponse(saved.getId(), saved.getNumber(), saved.getCreatedAt(),
                saved.getBatches().stream()
                        .map(b -> new SupplyResponse.BatchInfo(b.getId(), b.getProduct().getId(),
                                b.getProduct().getName(), b.getProduct().getUnit(),
                                b.getQuantity(), b.getExpiresAt()))
                        .toList());
    }
}
