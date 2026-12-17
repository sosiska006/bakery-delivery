package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.bakery.model.StockMovement;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    @Query("select m from StockMovement m join fetch m.batch b join fetch b.product where m.order.id = :orderId")
    List<StockMovement> findByOrderId(Long orderId);

    @Query("select m from StockMovement m left join fetch m.batch b left join fetch b.product left join fetch m.order o "
            + "where m.kind in :kinds and m.createdAt >= :from and m.createdAt < :to "
            + "order by m.createdAt desc, m.id desc")
    List<StockMovement> findByKindInAndCreatedAtBetween(@Param("kinds") Collection<String> kinds,
                                                        @Param("from") LocalDateTime from,
                                                        @Param("to") LocalDateTime to);
}
