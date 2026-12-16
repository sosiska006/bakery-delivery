package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.bakery.model.Batch;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface BatchRepository extends JpaRepository<Batch, Long> {

    /** Партии с остатком, самые ранние по сроку годности первыми (основа для FEFO-списания). */
    @Query("select b from Batch b join fetch b.supply join fetch b.product "
            + "where b.remaining > :zero order by b.expiresAt asc, b.id asc")
    List<Batch> findAllWithRemaining(BigDecimal zero);

    /**
     * Годные партии одного продукта: срок не истёк, остаток больше нуля,
     * сначала те, что заканчиваются раньше.
     */
    @Query("select b from Batch b join fetch b.product "
            + "where b.product.id = :productId and b.remaining > :zero and b.expiresAt >= :today "
            + "order by b.expiresAt asc, b.id asc")
    List<Batch> findUsable(Long productId, BigDecimal zero, LocalDate today);

    /** Партии, у которых срок годности уже истёк, но остаток ещё не списан (кандидаты на авто-списание). */
    @Query("select b from Batch b join fetch b.product "
            + "where b.expiresAt < :today and b.remaining > :zero order by b.expiresAt asc, b.id asc")
    List<Batch> findExpiredWithRemaining(@Param("today") LocalDate today, @Param("zero") BigDecimal zero);
}
