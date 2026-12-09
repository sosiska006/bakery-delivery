package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import ru.bakery.model.Batch;

import java.math.BigDecimal;
import java.util.List;

public interface BatchRepository extends JpaRepository<Batch, Long> {

    /** Партии с остатком, самые ранние по сроку годности первыми (основа для FEFO-списания). */
    @Query("select b from Batch b join fetch b.supply join fetch b.product "
            + "where b.remaining > :zero order by b.expiresAt asc, b.id asc")
    List<Batch> findAllWithRemaining(BigDecimal zero);
}
