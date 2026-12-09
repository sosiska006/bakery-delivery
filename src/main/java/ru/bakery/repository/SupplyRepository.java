package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ru.bakery.model.Supply;

public interface SupplyRepository extends JpaRepository<Supply, Long> {
    boolean existsByNumber(String number);
}
