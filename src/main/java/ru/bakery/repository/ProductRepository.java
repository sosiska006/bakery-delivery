package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ru.bakery.model.Product;

public interface ProductRepository extends JpaRepository<Product, Long> {
}
