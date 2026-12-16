package ru.bakery.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.bakery.dto.ForecastItem;
import ru.bakery.service.ForecastService;

import java.util.List;

@RestController
@RequestMapping("/api/forecast")
public class ForecastController {

    private final ForecastService forecastService;

    public ForecastController(ForecastService forecastService) {
        this.forecastService = forecastService;
    }

    /** Прогноз: для каждого дефицитного продукта дата, к которой он исчезнет. */
    @GetMapping("/stoplist")
    public List<ForecastItem> forecast() {
        return forecastService.forecast();
    }
}
