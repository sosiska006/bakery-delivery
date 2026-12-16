package ru.bakery.controller;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import ru.bakery.dto.StockItem;
import ru.bakery.service.StockService;

import java.util.List;

/**
 * SSE-стрим остатков: при подключении клиент получает текущее состояние склада.
 * Для обновления остатков достаточно перезаписать соединение.
 */
@RestController
public class StockStreamController {

    private final StockService stockService;

    public StockStreamController(StockService stockService) {
        this.stockService = stockService;
    }

    @GetMapping(value = "/api/stock/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        SseEmitter emitter = new SseEmitter(30_000L);
        try {
            List<StockItem> items = stockService.stock();
            emitter.send(SseEmitter.event()
                    .name("stock")
                    .data(items)
                    .comment("текущие остатки"));
        } catch (Exception e) {
            emitter.completeWithError(e);
        }
        return emitter;
    }
}
