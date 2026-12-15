package ru.bakery.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.bakery.dto.GoodView;
import ru.bakery.service.CatalogService;

import java.util.List;

@RestController
@RequestMapping("/api/goods")
public class GoodController {

    private final CatalogService catalog;

    public GoodController(CatalogService catalog) {
        this.catalog = catalog;
    }

    /** Справочник готовой продукции с рецептами. */
    @GetMapping
    public List<GoodView> list() {
        return catalog.list();
    }

    @GetMapping("/{id}")
    public GoodView one(@PathVariable Long id) {
        return catalog.get(id);
    }
}
