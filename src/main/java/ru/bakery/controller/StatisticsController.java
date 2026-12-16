package ru.bakery.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ru.bakery.dto.DeficitItem;
import ru.bakery.dto.WriteOffView;
import ru.bakery.service.StatisticsService;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/statistics")
public class StatisticsController {

    private final StatisticsService statisticsService;

    public StatisticsController(StatisticsService statisticsService) {
        this.statisticsService = statisticsService;
    }

    /**
     * Списания (WRITE_OFF и AUTO) за период.
     * Параметры from/to опциональны: без них берётся последние год.
     */
    @GetMapping("/write-offs")
    public List<WriteOffView> writeOffs(
            @RequestParam(required = false) LocalDateTime from,
            @RequestParam(required = false) LocalDateTime to) {
        if (from == null || to == null) {
            from = LocalDateTime.now().minusYears(1);
            to = LocalDateTime.now();
        }
        return statisticsService.writeOffs(from, to);
    }

    /** Дефицитные ингредиенты по открытым заказам. */
    @GetMapping("/deficit")
    public List<DeficitItem> deficit() {
        return statisticsService.deficit();
    }
}
