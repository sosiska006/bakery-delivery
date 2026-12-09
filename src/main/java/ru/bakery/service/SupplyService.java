package ru.bakery.service;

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

@Service
public class SupplyService {

    private final SupplyRepository supplies;
    private final ProductRepository products;

    public SupplyService(SupplyRepository supplies, ProductRepository products) {
        this.supplies = supplies;
        this.products = products;
    }

    /** Принять поставку: для каждой позиции создаётся партия, срок годности = сегодня + срок хранения. */
    @Transactional
    public SupplyResponse receive(SupplyRequest request) {
        if (supplies.existsByNumber(request.number())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Поставка с номером " + request.number() + " уже зарегистрирована");
        }

        Supply supply = new Supply(request.number());
        LocalDate today = LocalDate.now();

        for (SupplyRequest.Item item : request.items()) {
            Product product = products.findById(item.productId()).orElseThrow(() ->
                    new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Продукт с id " + item.productId() + " не найден"));
            int days = item.shelfLifeDays() != null ? item.shelfLifeDays() : product.getShelfLifeDays();
            supply.addBatch(new Batch(product, item.quantity(), today.plusDays(days)));
        }

        Supply saved = supplies.save(supply);
        return new SupplyResponse(saved.getId(), saved.getNumber(), saved.getCreatedAt(),
                saved.getBatches().stream()
                        .map(b -> new SupplyResponse.BatchInfo(b.getId(), b.getProduct().getId(),
                                b.getProduct().getName(), b.getProduct().getUnit(),
                                b.getQuantity(), b.getExpiresAt()))
                        .toList());
    }
}
