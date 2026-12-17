package ru.bakery.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import ru.bakery.dto.StockItem;
import ru.bakery.service.StockChangedEvent;
import ru.bakery.service.StockService;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * SSE-стрим остатков: при подключении клиент сразу получает текущее состояние склада,
 * а затем автоматически получает обновления при поставках, списаниях и возвратах.
 */
@RestController
public class StockStreamController {

    private static final Logger log = LoggerFactory.getLogger(StockStreamController.class);
    private static final long STREAM_TIMEOUT_MS = 5 * 60_000L;

    private final StockService stockService;
    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public StockStreamController(StockService stockService) {
        this.stockService = stockService;
    }

    @GetMapping(value = "/api/stock/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT_MS);
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> {
            emitters.remove(emitter);
            emitter.complete();
        });
        emitter.onError(e -> emitters.remove(emitter));

        try {
            sendStock(emitter, stockService.stock());
        } catch (Exception e) {
            emitters.remove(emitter);
            emitter.completeWithError(e);
        }
        return emitter;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onStockChanged(StockChangedEvent event) {
        if (emitters.isEmpty()) return;
        List<StockItem> items = stockService.stock();
        for (SseEmitter emitter : emitters) {
            try {
                sendStock(emitter, items);
            } catch (Exception e) {
                log.debug("SSE-клиент отключился: {}", e.getMessage());
                emitters.remove(emitter);
            }
        }
    }

    private void sendStock(SseEmitter emitter, List<StockItem> items) throws IOException {
        emitter.send(SseEmitter.event()
                .name("stock")
                .data(items)
                .comment("текущие остатки"));
    }
}
