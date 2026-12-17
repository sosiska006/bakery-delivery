package ru.bakery.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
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
     * Списания (WRITE_OFF и AUTO) за период [from, to).
     * Параметры from и to опциональны и обрабатываются независимо:
     * без to берётся текущий момент, без from — год назад от to.
     */
    @GetMapping("/write-offs")
    public List<WriteOffView> writeOffs(
            @RequestParam(required = false) LocalDateTime from,
            @RequestParam(required = false) LocalDateTime to) {
        LocalDateTime effectiveTo = to != null ? to : LocalDateTime.now();
        LocalDateTime effectiveFrom = from != null ? from : effectiveTo.minusYears(1);
        if (effectiveFrom.isAfter(effectiveTo)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Дата начала периода (from) не может быть позже даты окончания (to)");
        }
        return statisticsService.writeOffs(effectiveFrom, effectiveTo);
    }

    /** Дефицитные ингредиенты по открытым заказам. */
    @GetMapping("/deficit")
    public List<DeficitItem> deficit() {
        return statisticsService.deficit();
    }
}
