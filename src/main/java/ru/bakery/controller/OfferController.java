package ru.bakery.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.bakery.dto.HotOffer;
import ru.bakery.service.HotOfferService;

import java.util.List;

@RestController
@RequestMapping("/api/offers")
public class OfferController {

    private final HotOfferService offers;

    public OfferController(HotOfferService offers) {
        this.offers = offers;
    }

    /** Горячие предложения: блюда с истекающими ингредиентами. */
    @GetMapping
    public List<HotOffer> list() {
        return offers.list();
    }
}
