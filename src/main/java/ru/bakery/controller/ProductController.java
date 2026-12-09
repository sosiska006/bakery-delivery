package ru.bakery.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ru.bakery.model.Product;
import ru.bakery.repository.ProductRepository;

import java.util.List;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductRepository repository;

    public ProductController(ProductRepository repository) {
        this.repository = repository;
    }

    public record ProductDto(Long id, String name, String unit, int shelfLifeDays) {}

    /** Справочник продуктов (нужен фронту для формы поставки). */
    @GetMapping
    public List<ProductDto> list() {
        return repository.findAll().stream()
                .map(p -> new ProductDto(p.getId(), p.getName(), p.getUnit(), p.getShelfLifeDays()))
                .toList();
    }
}
