package ru.bakery.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.bakery.model.Batch;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface BatchRepository extends JpaRepository<Batch, Long> {

    interface ProductUsableSummary {
        Long getProductId();
        BigDecimal getTotalRemaining();
        LocalDate getNearestExpiry();
    }

    /** Партии с остатком, самые ранние по сроку годности первыми (основа для FEFO-списания). */
    @Query("select b from Batch b join fetch b.supply join fetch b.product "
            + "where b.remaining > :zero order by b.expiresAt asc, b.id asc")
    List<Batch> findAllWithRemaining(@Param("zero") BigDecimal zero);

    /**
     * Годные партии одного продукта: срок не истёк, остаток больше нуля,
     * сначала те, что заканчиваются раньше.
     */
    @Query("select b from Batch b join fetch b.product "
            + "where b.product.id = :productId and b.remaining > :zero and b.expiresAt >= :today "
            + "order by b.expiresAt asc, b.id asc")
    List<Batch> findUsable(@Param("productId") Long productId,
                           @Param("zero") BigDecimal zero,
                           @Param("today") LocalDate today);

    /** Годные партии одного продукта с блокировкой строк на время списания (защита от гонок). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Batch b "
            + "where b.product.id = :productId and b.remaining > :zero and b.expiresAt >= :today "
            + "order by b.expiresAt asc, b.id asc")
    List<Batch> findUsableForUpdate(@Param("productId") Long productId,
                                    @Param("zero") BigDecimal zero,
                                    @Param("today") LocalDate today);

    /** Годные партии сразу по набору продуктов (для прогноза без N+1). */
    @Query("select b from Batch b join fetch b.product "
            + "where b.product.id in :productIds and b.remaining > :zero and b.expiresAt >= :today "
            + "order by b.expiresAt asc, b.id asc")
    List<Batch> findUsableByProductIds(@Param("productIds") Collection<Long> productIds,
                                       @Param("zero") BigDecimal zero,
                                       @Param("today") LocalDate today);

    /** Сводка годных остатков и ближайшего срока по всем продуктам одним SQL-запросом. */
    @Query("select b.product.id as productId, sum(b.remaining) as totalRemaining, min(b.expiresAt) as nearestExpiry "
            + "from Batch b where b.remaining > :zero and b.expiresAt >= :today group by b.product.id")
    List<ProductUsableSummary> summarizeUsable(@Param("zero") BigDecimal zero, @Param("today") LocalDate today);

    /** Партии, у которых срок годности уже истёк, но остаток ещё не списан (кандидаты на авто-списание). */
    @Query("select b from Batch b join fetch b.product "
            + "where b.expiresAt < :today and b.remaining > :zero order by b.expiresAt asc, b.id asc")
    List<Batch> findExpiredWithRemaining(@Param("today") LocalDate today, @Param("zero") BigDecimal zero);
}
