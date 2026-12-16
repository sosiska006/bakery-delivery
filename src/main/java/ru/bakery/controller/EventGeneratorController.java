package ru.bakery.controller;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.bakery.service.EventGeneratorService;

@RestController
@RequestMapping("/api/events")
public class EventGeneratorController {

    private final EventGeneratorService eventGeneratorService;

    public EventGeneratorController(EventGeneratorService eventGeneratorService) {
        this.eventGeneratorService = eventGeneratorService;
    }

    /** Генерировать фиктивную поставку и заказ. */
    @PostMapping("/generate")
    public void generate() {
        eventGeneratorService.generate();
    }
}
