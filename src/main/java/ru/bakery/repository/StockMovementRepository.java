package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import ru.bakery.model.StockMovement;

import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    @Query("select m from StockMovement m join fetch m.batch b join fetch b.product where m.order.id = :orderId")
    List<StockMovement> findByOrderId(Long orderId);
}
