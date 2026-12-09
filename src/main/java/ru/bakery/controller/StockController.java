package ru.bakery.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.bakery.dto.BatchView;
import ru.bakery.dto.StockItem;
import ru.bakery.service.StockService;

import java.util.List;

@RestController
@RequestMapping("/api/stock")
public class StockController {

    private final StockService service;

    public StockController(StockService service) {
        this.service = service;
    }

    /** Текущие складские остатки по продуктам. */
    @GetMapping
    public List<StockItem> stock() {
        return service.stock();
    }

    /** Остатки по партиям с оставшимся сроком хранения. */
    @GetMapping("/batches")
    public List<BatchView> batches() {
        return service.batchStock();
    }
}
