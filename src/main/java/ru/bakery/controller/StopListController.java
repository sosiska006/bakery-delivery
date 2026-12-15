package ru.bakery.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.bakery.dto.StopListItem;
import ru.bakery.service.StopListService;

import java.util.List;

@RestController
@RequestMapping("/api/stoplist")
public class StopListController {

    private final StopListService stopList;

    public StopListController(StopListService stopList) {
        this.stopList = stopList;
    }

    /** Сколько порций каждого блюда можно приготовить и какие блюда в стопе. */
    @GetMapping
    public List<StopListItem> list() {
        return stopList.list();
    }
}
