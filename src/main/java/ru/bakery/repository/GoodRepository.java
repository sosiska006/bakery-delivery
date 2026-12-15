package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ru.bakery.model.Good;

public interface GoodRepository extends JpaRepository<Good, Long> {
}
